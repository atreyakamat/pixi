// Device tier: how hard this phone can be pushed. Used to pick the preview size, the frame-rate cap and
// whether the film engine uses lighter (8-bit) buffers. Auto starts from what the browser can tell us,
// then the render loop learns the rest: a phone that can't hold the frame budget even at the smallest
// size is remembered as "low" so the next launch starts smooth instead of stuttering first.

export type PerfMode = "auto" | "smooth" | "quality";
export type Tier = "low" | "mid" | "high";

export interface PerfProfile {
  tier: Tier;
  /** Largest preview side, in pixels. The loop trades down from here when frames run long. */
  maxSide: number;
  /** Smallest preview side the loop may drop to. */
  minSide: number;
  /** 0 = follow the screen's refresh rate; otherwise a frame-rate cap. */
  fps: 0 | 30;
  /** 8-bit render buffers instead of half-float: half the memory, a little more banding in smooth skies. */
  lite: boolean;
  /** Largest saved photo side. */
  capture: number;
}

// v2: the first version judged frames against the screen's refresh rate, so phones with a 120 or 144 Hz
// screen could be written down as slow and stay on the small, 30 fps picture for good. Start again.
const LEARNED = "pixi:tier:v2";

export function detectTier(): Tier {
  if (typeof navigator === "undefined") return "mid";
  try { if (localStorage.getItem(LEARNED) === "low") return "low"; } catch { /* private mode */ }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 4; // Chrome caps this at 8, so 8 only means "8 or more"
  const cores = navigator.hardwareConcurrency || 4;
  if (mem <= 3 || cores <= 4) return "low";
  if (mem >= 8 && cores >= 8) return "high";
  return "mid";
}

export function rememberLow() {
  try { localStorage.setItem(LEARNED, "low"); } catch { /* private mode */ }
}

export function forgetLearned() {
  try { localStorage.removeItem(LEARNED); } catch { /* private mode */ }
}

export function profileFor(mode: PerfMode, detected: Tier = detectTier()): PerfProfile {
  const tier: Tier = mode === "smooth" ? "low" : mode === "quality" ? "high" : detected;
  if (tier === "low") return { tier, maxSide: 640, minSide: 360, fps: 30, lite: true, capture: 1600 };
  if (tier === "mid") return { tier, maxSide: 960, minSide: 440, fps: 0, lite: false, capture: 2048 };
  return { tier, maxSide: 1200, minSide: 520, fps: 0, lite: false, capture: 2048 };
}
