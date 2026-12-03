/**
 * How Pixi feels in the hand: haptics and the shutter sound. One place, so every tap, the
 * shutter and the develop all speak the same language, and the Settings switches really
 * turn them off.
 *
 * Haptics go through Capacitor on the phone (real taptic patterns on iOS, the vibrator on
 * Android) and fall back to navigator.vibrate in a browser. The sound is a synthesised vintage film-camera shutter with
 * Web Audio, so there is no audio file to ship and nothing loads from the network.
 */
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Capacitor } from "@capacitor/core";

let hapticsOn = true;
let soundOn = true;
export function setFeel(o: { haptics?: boolean; sound?: boolean }) {
  if (o.haptics !== undefined) hapticsOn = o.haptics;
  if (o.sound !== undefined) soundOn = o.sound;
}

const native = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };
const vib = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* unsupported */ } };

/** A control answered a finger. */
export function tap(ms = 8) {
  if (!hapticsOn) return;
  if (native()) void Haptics.impact({ style: ms > 10 ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => vib(ms));
  else vib(ms);
}

/** The shutter: a firm press then a lighter release, like a leaf shutter opening and closing. */
export function shutterFeel() {
  if (hapticsOn) {
    if (native()) { void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {}); setTimeout(() => void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}), 70); }
    else vib([14, 50, 6]);
  }
  if (soundOn) shutterSound();
}

/** The picture finished coming up. */
export function developedFeel() {
  if (!hapticsOn) return;
  if (native()) void Haptics.notification({ type: NotificationType.Success }).catch(() => vib(12));
  else vib(12);
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch { return null; }
}

/** A short burst of decaying noise, the raw material of every mechanical click below. */
function noise(a: AudioContext, secs: number, curve = 3): AudioBuffer {
  const len = Math.max(1, Math.floor(a.sampleRate * secs));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, curve);
  return buf;
}

/**
 * A vintage film SLR, all synthesised: the mirror slapping up (a low thump), the shutter curtains
 * running (a bright click, then a softer one as the second curtain closes), and the film wind-on
 * ratchet a beat later. Roughly 0.5 s end to end, quiet enough to sit under the haptic.
 */
function shutterSound() {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + 0.005;
  const out = a.createGain();
  out.gain.value = 0.9;
  const comp = a.createDynamicsCompressor();
  out.connect(comp).connect(a.destination);

  const burst = (t: number, secs: number, freq: number, q: number, gain: number, type: BiquadFilterType = "bandpass") => {
    const src = a.createBufferSource(); src.buffer = noise(a, secs);
    const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    src.connect(f).connect(g).connect(out);
    src.start(t);
  };
  const thump = (t: number, from: number, to: number, gain: number, secs: number) => {
    const o = a.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + secs);
    const g = a.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    o.connect(g).connect(out); o.start(t); o.stop(t + secs + 0.02);
  };

  // Mirror slap: a low body plus a dull knock.
  thump(t0, 170, 55, 0.55, 0.11);
  burst(t0, 0.06, 520, 0.8, 0.35);
  // First curtain: sharp, metallic.
  burst(t0 + 0.028, 0.035, 4600, 2.2, 0.34);
  burst(t0 + 0.03, 0.02, 1800, 1.2, 0.2);
  // Second curtain closes: a little lower and softer.
  burst(t0 + 0.082, 0.04, 3100, 1.6, 0.26);
  thump(t0 + 0.082, 240, 110, 0.18, 0.05);
  // Film wind-on: a brief ratchet of seven small clicks that slows as the spring winds down.
  let t = t0 + 0.2;
  for (let i = 0; i < 7; i++) {
    burst(t, 0.022, 2300 + i * 90, 3, 0.11 - i * 0.008);
    t += 0.034 + i * 0.006;
  }
  // The motor-ish whirr underneath the ratchet.
  burst(t0 + 0.2, 0.28, 900, 4, 0.05, "bandpass");
}

/** Play the shutter once, for the Settings switch. */
export function previewShutter() { shutterSound(); }
