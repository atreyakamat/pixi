/**
 * Every sound Pixi makes, worked out from maths: no recordings, no files, nothing to license.
 *
 * Each one is drawn once into a buffer of samples when the phone is idle, so pressing the shutter only
 * has to press play. A phone speaker has almost nothing below 300 Hz and turns harsh around 4 kHz, so
 * the weight of each sound sits between the two.
 */

export type ShutterVoice = "film" | "digi" | "toy" | "instant" | "tape" | "phone";
export type SoundName = `shutter-${ShutterVoice}` | "tick" | "tock" | "mode" | "count" | "count-last" | "save" | "land" | "rec-on" | "rec-off" | "remove" | "nope" | "print";

/** How loud each sound peaks, 0 to 1. Controls whisper; the shutter speaks. */
const PEAK: Record<SoundName, number> = {
  "shutter-film": 0.62, "shutter-digi": 0.5, "shutter-toy": 0.55, "shutter-instant": 0.58, "shutter-tape": 0.5, "shutter-phone": 0.42,
  tick: 0.11, tock: 0.1, mode: 0.2, count: 0.3, "count-last": 0.34, save: 0.24, land: 0.18,
  "rec-on": 0.26, "rec-off": 0.26, remove: 0.2, nope: 0.24, print: 0.26,
};

class Take {
  readonly d: Float32Array;
  private seed: number;
  constructor(readonly sr: number, secs: number, seed = 7) { this.d = new Float32Array(Math.ceil(sr * secs)); this.seed = seed; }

  /** The same "random" every time, so a sound never comes out differently on another phone. */
  private rnd() {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 2147483648) - 1;
  }

  /** Something solid being struck: a few pitches that ring and die, higher ones sooner. */
  hit(at: number, freqs: number[], gain: number, ring: number, attack = 0.0006) {
    const { sr, d } = this, n0 = Math.floor(at * sr);
    freqs.forEach((f, i) => {
      const tau = ring / (1 + i * 0.7), g = gain / (1 + i * 0.55), w = (2 * Math.PI * f) / sr, ph = i * 1.3;
      const n = Math.min(d.length - n0, Math.ceil(tau * 7 * sr));
      for (let k = 0; k < n; k++) { const t = k / sr; d[n0 + k] += Math.sin(w * k + ph) * g * Math.min(1, t / attack) * Math.exp(-t / tau); }
    });
  }

  /** A breath of filtered noise: blades, curtains, paper. */
  air(at: number, secs: number, freq: number, q: number, gain: number, attack = 0.0008) {
    const { sr, d } = this, n0 = Math.floor(at * sr), n = Math.min(d.length - n0, Math.ceil(secs * sr));
    const w = (2 * Math.PI * Math.min(freq, sr * 0.45)) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b0 = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let k = 0; k < n; k++) {
      const x = this.rnd(), y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      const t = k / sr;
      d[n0 + k] += y * gain * Math.min(1, t / attack) * Math.pow(1 - k / n, 2.6) * Math.sqrt(q) * 2.2;
    }
  }

  /** A soft struck note, like a wooden bar. */
  note(at: number, freq: number, gain: number, ring: number) {
    this.hit(at, [freq], gain, ring, 0.003);
    this.hit(at, [freq * 2.01], gain * 0.22, ring * 0.45, 0.002);
    this.hit(at, [freq * 3.98], gain * 0.1, ring * 0.16, 0.001);
  }

  /** A small motor pulling something through rollers. */
  motor(at: number, secs: number, hz: number, gain: number) {
    const { sr, d } = this, n0 = Math.floor(at * sr), n = Math.min(d.length - n0, Math.ceil(secs * sr));
    let lp = 0, hp = 0, ph = 0;
    for (let k = 0; k < n; k++) {
      const t = k / n, spin = Math.min(1, t * 9) * Math.min(1, (1 - t) * 7);
      ph += (hz * (0.72 + 0.28 * spin) * (1 + 0.012 * Math.sin(k / sr * 46))) / sr;
      const saw = (ph % 1) * 2 - 1, gear = ((ph * 3.5) % 1) * 2 - 1;
      const raw = saw * 0.5 + gear * 0.32 + this.rnd() * 0.34;
      lp += (raw - lp) * 0.26; hp += (lp - hp) * 0.045;
      d[n0 + k] += (lp - hp) * gain * spin * (0.82 + 0.18 * Math.sin(ph * 2 * Math.PI * 0.5));
    }
  }

  /** A few early echoes off a small room, so the sound has somewhere to be. */
  room(amount: number) {
    const { sr, d } = this, dry = d.slice();
    for (const [ms, g, soft] of [[6.1, 0.5, 0.5], [10.7, 0.38, 0.4], [17.3, 0.3, 0.32], [26.9, 0.2, 0.26], [38.3, 0.13, 0.2]] as const) {
      const off = Math.floor((ms / 1000) * sr);
      let y = 0;
      for (let k = off; k < d.length; k++) { y += (dry[k - off] - y) * soft; d[k] += y * g * amount; }
    }
  }

  /** What an early-2000s phone speaker did to it: fewer samples, fewer steps. */
  crush(hz: number, steps: number) {
    const hop = Math.max(1, Math.round(this.sr / hz));
    for (let k = 0; k < this.d.length; k += hop) {
      const v = Math.round(this.d[k] * steps) / steps;
      for (let j = k; j < Math.min(this.d.length, k + hop); j++) this.d[j] = v;
    }
    let y = 0;
    for (let k = 0; k < this.d.length; k++) { y += (this.d[k] - y) * 0.55; this.d[k] = y; }
  }

  finish(peak: number) {
    const { d, sr } = this;
    let m = 0;
    for (let k = 0; k < d.length; k++) { d[k] = Math.tanh(d[k] * 1.15); m = Math.max(m, Math.abs(d[k])); }
    const g = m ? peak / m : 0, out = Math.min(d.length, Math.floor(sr * 0.012));
    for (let k = 0; k < d.length; k++) d[k] *= g;
    for (let k = 0; k < out; k++) d[d.length - 1 - k] *= k / out; // never end on a step, which would click
    return d;
  }
}

const RECIPES: Record<SoundName, (sr: number) => Take> = {
  // A film SLR: the mirror slaps up, two curtains cross, the mirror falls, and the film winds on.
  "shutter-film": (sr) => {
    const s = new Take(sr, 0.56);
    s.hit(0, [365, 690, 1240], 0.75, 0.019); s.hit(0, [210], 0.35, 0.026); s.air(0, 0.03, 1300, 0.7, 0.75);
    s.air(0.026, 0.022, 3300, 1.2, 0.95); s.hit(0.026, [1750, 2900], 0.34, 0.008);
    s.air(0.079, 0.028, 2500, 1.1, 0.75); s.hit(0.083, [330, 610, 1180], 0.5, 0.017);
    let t = 0.205;
    for (let i = 0; i < 6; i++) { s.air(t, 0.011, 2300 + i * 70, 2, 0.24 - i * 0.022); s.hit(t, [1150, 1900], 0.1 - i * 0.01, 0.006); t += 0.036 + i * 0.007; }
    s.room(0.55);
    return s;
  },
  // A compact: a leaf shutter the size of a coin. Open, shut.
  "shutter-digi": (sr) => {
    const s = new Take(sr, 0.17, 19);
    s.air(0, 0.014, 3100, 1.3, 0.7); s.hit(0, [1280, 2350, 3500], 0.4, 0.008); s.hit(0, [480], 0.3, 0.012);
    s.air(0.052, 0.018, 2500, 1.2, 0.55); s.hit(0.052, [1020, 1900, 2900], 0.34, 0.01); s.hit(0.052, [400], 0.3, 0.014);
    s.room(0.4);
    return s;
  },
  // Toy and throwaway cameras: a plastic snap in a hollow box, then the thumbwheel.
  "shutter-toy": (sr) => {
    const s = new Take(sr, 0.5, 31);
    s.hit(0, [620, 1180, 1870, 2650], 0.8, 0.013); s.air(0, 0.016, 2100, 0.9, 0.5); s.hit(0.002, [340], 0.5, 0.03);
    let t = 0.17;
    for (let i = 0; i < 8; i++) { s.hit(t, [980 + (i % 2) * 90, 1700], 0.15, 0.006); s.air(t, 0.008, 2600, 1.5, 0.12); t += 0.041 - i * 0.0012; }
    s.room(0.6);
    return s;
  },
  // Instant: a heavy clack, then the rollers push the print out.
  "shutter-instant": (sr) => {
    const s = new Take(sr, 0.98, 43);
    s.hit(0, [350, 640, 1120], 0.85, 0.02); s.air(0, 0.03, 1900, 0.9, 0.85);
    s.air(0.06, 0.02, 2400, 1.2, 0.32); s.hit(0.06, [410, 860], 0.35, 0.02);
    s.motor(0.13, 0.72, 148, 0.5);
    s.hit(0.86, [300, 640, 1250], 0.3, 0.018); s.air(0.86, 0.016, 1900, 1, 0.16);
    s.room(0.45);
    return s;
  },
  // Camcorders and old screens: a relay closing and a tape head settling.
  "shutter-tape": (sr) => {
    const s = new Take(sr, 0.36, 57);
    s.hit(0, [410, 860, 1620], 0.7, 0.012); s.air(0, 0.018, 2200, 1, 0.75);
    s.motor(0.05, 0.19, 240, 0.2);
    s.hit(0.25, [380, 820], 0.42, 0.014); s.air(0.25, 0.012, 1600, 1, 0.2);
    s.room(0.4);
    return s;
  },
  // A flip phone pretending to be a camera.
  "shutter-phone": (sr) => {
    const s = new Take(sr, 0.2, 61);
    s.air(0, 0.03, 2300, 0.8, 0.8); s.hit(0, [760, 1500], 0.4, 0.012);
    s.air(0.075, 0.045, 1700, 0.8, 0.6); s.hit(0.075, [600, 1230], 0.35, 0.016);
    s.crush(8000, 26);
    return s;
  },
  // One notch of a machined dial, and its twin a shade lower, so a long turn doesn't sound like a typewriter.
  tick: (sr) => { const s = new Take(sr, 0.03, 3); s.hit(0, [1720, 2860], 0.6, 0.0035); s.air(0, 0.005, 3000, 1.2, 0.3); return s; },
  tock: (sr) => { const s = new Take(sr, 0.03, 5); s.hit(0, [1560, 2620], 0.6, 0.0035); s.air(0, 0.005, 2700, 1.2, 0.3); return s; },
  mode: (sr) => { const s = new Take(sr, 0.09, 11); s.hit(0, [560, 1090, 1980], 0.7, 0.011); s.air(0, 0.009, 2100, 1, 0.28); s.hit(0.02, [820], 0.16, 0.009); s.room(0.3); return s; },
  count: (sr) => { const s = new Take(sr, 0.26); s.note(0, 784, 0.8, 0.05); s.room(0.35); return s; },
  "count-last": (sr) => { const s = new Take(sr, 0.34); s.note(0, 1174.7, 0.8, 0.065); s.room(0.35); return s; },
  save: (sr) => { const s = new Take(sr, 0.46); s.note(0, 659.3, 0.7, 0.07); s.note(0.085, 987.8, 0.75, 0.09); s.room(0.4); return s; },
  // A print set down on a table.
  land: (sr) => { const s = new Take(sr, 0.17, 23); s.air(0, 0.07, 1400, 0.6, 0.4, 0.012); s.hit(0.05, [330, 610], 0.55, 0.014, 0.002); s.room(0.3); return s; },
  "rec-on": (sr) => { const s = new Take(sr, 0.2); s.note(0, 587.3, 0.7, 0.028); s.note(0.06, 880, 0.7, 0.036); return s; },
  "rec-off": (sr) => { const s = new Take(sr, 0.24); s.note(0, 880, 0.7, 0.03); s.note(0.07, 587.3, 0.7, 0.045); return s; },
  remove: (sr) => { const s = new Take(sr, 0.18, 29); s.hit(0, [420, 690], 0.6, 0.02, 0.003); s.air(0.01, 0.09, 900, 0.6, 0.35, 0.01); s.hit(0.075, [310], 0.4, 0.02, 0.003); return s; },
  nope: (sr) => { const s = new Take(sr, 0.24, 37); s.hit(0, [370, 560], 0.7, 0.022, 0.002); s.hit(0.11, [330, 500], 0.7, 0.026, 0.002); return s; },
  // The booth's strip sliding out of its slot. Matches the 1.8 s it takes on screen.
  print: (sr) => { const s = new Take(sr, 1.85, 71); s.motor(0, 1.68, 124, 0.6); s.air(0.1, 1.5, 2600, 0.5, 0.05, 0.3); s.hit(1.7, [320, 640, 1180], 0.5, 0.018); s.room(0.4); return s; },
};

export const SOUND_NAMES = Object.keys(RECIPES) as SoundName[];

/** The finished samples of one sound at a given sample rate. */
export const renderSound = (name: SoundName, sampleRate: number): Float32Array => RECIPES[name](sampleRate).finish(PEAK[name]);
