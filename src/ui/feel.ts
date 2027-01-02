/**
 * How Pixi feels in the hand and in the ear. One place, so every control, the shutter and the develop
 * speak the same language, and the Settings switches really turn them off.
 *
 * Touch: on Android the app's own small plugin asks for the crisp effects the phone maker tuned for
 * keys, dials and confirmations. Without it (iPhone, or an older build) Capacitor's plugin is used, and
 * a browser gets navigator.vibrate.
 *
 * Sound: everything in sounds.ts, drawn once when the phone is idle and then only played. Nothing sounds
 * while the phone is on silent or vibrate, and nothing sounds into a video being recorded.
 */
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { Body } from "./cameras";
import { SOUND_NAMES, renderSound, type ShutterVoice, type SoundName } from "./sounds";

/** all: the shutter and the small sounds of the controls. shutter: only the camera itself. */
export type SoundMode = "all" | "shutter" | "off";
type Touch = "tick" | "tap" | "press" | "heavy" | "confirm" | "reject";

interface FeelPlugin {
  touch(o: { kind: Touch }): Promise<void>;
  ringer(): Promise<{ mode: "normal" | "vibrate" | "silent" }>;
  addListener(event: "ringer", cb: (e: { mode: "normal" | "vibrate" | "silent" }) => void): Promise<PluginListenerHandle>;
}
const Feel = registerPlugin<FeelPlugin>("Feel");

let hapticsOn = true;
let sounds: SoundMode = "all";
let ringer: "normal" | "vibrate" | "silent" = "normal";
let recording = false;

export function setFeel(o: { haptics?: boolean; sound?: SoundMode }) {
  if (o.haptics !== undefined) hapticsOn = o.haptics;
  if (o.sound !== undefined) sounds = o.sound;
}
/** While a video records, no sound of Pixi's own goes into it. */
export const setRecording = (on: boolean) => { recording = on; };

const native = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };
const android = () => { try { return Capacitor.getPlatform() === "android"; } catch { return false; } };

// ---- touch ----

const VIBRATE: Record<Touch, number | number[]> = { tick: 4, tap: 8, press: 12, heavy: [14, 50, 6], confirm: [8, 60, 10], reject: [18, 60, 18] };
let ownPlugin = true;

function viaCapacitor(kind: Touch): Promise<void> {
  if (kind === "tick") return Haptics.impact({ style: ImpactStyle.Light });
  if (kind === "confirm") return Haptics.notification({ type: NotificationType.Success });
  if (kind === "reject") return Haptics.notification({ type: NotificationType.Error });
  return Haptics.impact({ style: kind === "heavy" ? ImpactStyle.Heavy : kind === "press" ? ImpactStyle.Medium : ImpactStyle.Light });
}

function touch(kind: Touch) {
  if (!hapticsOn) return;
  const buzz = () => { try { navigator.vibrate?.(VIBRATE[kind]); } catch { /* unsupported */ } };
  if (!native()) { buzz(); return; }
  const other = () => void viaCapacitor(kind).catch(buzz);
  if (!android() || !ownPlugin) { other(); return; }
  Feel.touch({ kind }).catch(() => { ownPlugin = false; other(); });
}

// ---- sound ----

let ctx: AudioContext | null = null;
const ready = new Map<SoundName, AudioBuffer>();
let sleepTimer: ReturnType<typeof setTimeout> | null = null;

/** iPhone: play under the ring switch and alongside music, except while the microphone is needed. */
export function setAudioKind(mic: boolean) {
  try {
    const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (s) s.type = mic ? "auto" : "ambient";
  } catch { /* not an iPhone, or an old one */ }
}

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC({ latencyHint: "interactive" });
    }
    return ctx;
  } catch { return null; }
}

function buffer(a: AudioContext, name: SoundName): AudioBuffer {
  let b = ready.get(name);
  if (!b) {
    const d = renderSound(name, a.sampleRate);
    b = a.createBuffer(1, d.length, a.sampleRate);
    b.getChannelData(0).set(d);
    ready.set(name, b);
  }
  return b;
}

/** Draws every sound ahead of time, one per idle moment, so the first press is as quick as the hundredth. */
export function warmSounds() {
  const a = audio();
  if (!a) return;
  const rest = SOUND_NAMES.filter((n) => !ready.has(n));
  const idle = (run: () => void) => (typeof requestIdleCallback === "function" ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 60));
  const next = () => { const n = rest.shift(); if (!n) return; try { buffer(a, n); } catch { return; } idle(next); };
  idle(next);
}

function play(name: SoundName, o: { rate?: number; gain?: number; anyway?: boolean } = {}) {
  const shutter = name.startsWith("shutter-");
  if (!o.anyway && (sounds === "off" || (sounds === "shutter" && !shutter))) return;
  if (ringer !== "normal" || recording) return;
  const a = audio();
  if (!a) return;
  const go = () => {
    try {
      const src = a.createBufferSource();
      src.buffer = buffer(a, name);
      src.playbackRate.value = o.rate ?? 1;
      const g = a.createGain();
      g.gain.value = o.gain ?? 1;
      src.connect(g).connect(a.destination);
      src.start();
    } catch { /* a sound is a courtesy */ }
  };
  if (a.state === "running") go(); else void a.resume().then(go).catch(() => {});
  // An open audio channel costs battery, so let it sleep once things have gone quiet.
  if (sleepTimer) clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => { if (a.state === "running") void a.suspend().catch(() => {}); }, 20_000);
}

/** Starts listening to the phone's silent switch. Call once, when the app opens. */
export function watchRinger(): () => void {
  setAudioKind(false);
  if (!android()) return () => {};
  const ask = () => { if (!document.hidden) Feel.ringer().then((r) => { ringer = r.mode; }).catch(() => { ringer = "normal"; }); };
  ask();
  document.addEventListener("visibilitychange", ask);
  let sub: PluginListenerHandle | undefined, gone = false;
  Feel.addListener("ringer", (e) => { ringer = e.mode; }).then((h) => { if (gone) void h.remove(); else sub = h; }).catch(() => {});
  return () => { gone = true; document.removeEventListener("visibilitychange", ask); void sub?.remove(); };
}

// ---- the vocabulary: what happened, not how it buzzes ----

/** A control answered a finger. */
export function tap(ms = 8) { touch(ms > 10 ? "press" : "tap"); }

let tock = false, lastDetent = 0;
/** One notch of a dial or a shelf passing under the marker. Fast flicks are thinned so it never rattles. */
export function detent() {
  const now = performance.now();
  if (now - lastDetent < 34) return;
  lastDetent = now;
  tock = !tock;
  touch("tick");
  play(tock ? "tick" : "tock");
}

/** The camera changed mode, or a sheet of controls clicked into place. */
export function modeFeel() { touch("press"); play("mode"); }

const VOICE: Partial<Record<Body, ShutterVoice>> = {
  slab: "digi", compact: "digi", toy: "toy", disposable: "toy", fisheye: "toy", phone: "phone", flip: "phone", slider: "phone",
  instant: "instant", tv: "tape", cctv: "tape", webcam: "digi", super8: "tape", camcorder: "tape",
};
/** Which shutter a camera has: a compact doesn't sound like a film SLR. */
export const voiceFor = (body: Body): ShutterVoice => VOICE[body] ?? "film";

/** The shutter: a firm press in the hand and the sound of the camera being used. */
export function shutterFeel(voice: ShutterVoice = "film") { touch("heavy"); play(`shutter-${voice}`); }

/** The picture finished coming up and was set down in the roll. */
export function developedFeel() { touch("tick"); play("land"); }

/** Three, two, one. The last one is higher, so you know without looking. */
export function countFeel(left: number) { touch("tick"); play(left === 1 ? "count-last" : "count"); }

/** Something was kept or saved. */
export function savedFeel() { touch("confirm"); play("save"); }
/** Something went to the bin. */
export function removedFeel() { touch("press"); play("remove"); }
/** That didn't work. */
export function nopeFeel() { touch("reject"); play("nope"); }
/** The booth's strip is coming out of the slot. */
export function printFeel() { touch("press"); play("print"); }

/** Resolves once the start sound is over, so it isn't the first thing heard in the video. */
export async function recordOnFeel(): Promise<void> {
  touch("heavy");
  const heard = sounds === "all" && ringer === "normal";
  play("rec-on");
  if (heard) await new Promise((r) => setTimeout(r, 190));
}
export function recordOffFeel() { touch("heavy"); play("rec-off"); }

/** Play the shutter once, for the Settings switch. */
export function previewShutter(voice: ShutterVoice = "film") { play(`shutter-${voice}`, { anyway: true }); }
