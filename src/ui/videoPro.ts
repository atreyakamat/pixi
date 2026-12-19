// Video pro mode: manual camera controls and recording settings. Everything here is optional.
// A control only shows when the phone's camera reports it can do it, so nothing is a dead switch.

export type VideoRes = "720" | "1080" | "4k";

export interface VideoPro {
  res: VideoRes;
  fps: 24 | 30 | 60;
  mbps: number;
  /** Shutter angle in degrees. 180 is the cinema standard (1/48 s at 24 fps). */
  shutterAuto: boolean;
  angle: number;
  isoAuto: boolean;
  /** 0..1 across the camera's ISO range. */
  iso: number;
  wbAuto: boolean;
  kelvin: number;
  focusAuto: boolean;
  /** 0 = near, 1 = far. */
  focus: number;
  histo: boolean;
  zebra: boolean;
}

export const VIDEO_PRO_DEFAULT: VideoPro = {
  res: "1080", fps: 30, mbps: 12, shutterAuto: true, angle: 180, isoAuto: true, iso: 0.3, wbAuto: true, kelvin: 5200, focusAuto: true, focus: 0.5, histo: false, zebra: false,
};

export const RES_SIDE: Record<VideoRes, number> = { "720": 1280, "1080": 1920, "4k": 3840 };
export const RES_LABEL: Record<VideoRes, string> = { "720": "720p", "1080": "1080p", "4k": "4K" };
export const FPS_CHOICES: VideoPro["fps"][] = [24, 30, 60];
export const ANGLES = [90, 144, 172, 180, 270, 360];

const KEY = "pixi:vpro:v1";
export function loadVideoPro(): VideoPro {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<VideoPro>;
    const d = VIDEO_PRO_DEFAULT;
    const num = (v: unknown, lo: number, hi: number, f: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : f);
    const bool = (v: unknown, f: boolean) => (typeof v === "boolean" ? v : f);
    return {
      res: raw.res === "720" || raw.res === "1080" || raw.res === "4k" ? raw.res : d.res,
      fps: FPS_CHOICES.includes(raw.fps as 24) ? (raw.fps as VideoPro["fps"]) : (raw.fps as number) === 25 ? 30 : d.fps,
      mbps: num(raw.mbps, 2, 60, d.mbps),
      shutterAuto: bool(raw.shutterAuto, d.shutterAuto), angle: num(raw.angle, 45, 360, d.angle),
      isoAuto: bool(raw.isoAuto, d.isoAuto), iso: num(raw.iso, 0, 1, d.iso),
      wbAuto: bool(raw.wbAuto, d.wbAuto), kelvin: num(raw.kelvin, 2000, 10000, d.kelvin),
      focusAuto: bool(raw.focusAuto, d.focusAuto), focus: num(raw.focus, 0, 1, d.focus),
      histo: bool(raw.histo, d.histo), zebra: bool(raw.zebra, d.zebra),
    };
  } catch { return VIDEO_PRO_DEFAULT; }
}
export function saveVideoPro(p: VideoPro) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage full */ } }

interface Range { min: number; max: number; step?: number }
/** What this camera says it can do. Missing means "not supported", and the control is hidden. */
export interface ProCaps {
  exposureTime?: Range;
  iso?: Range;
  colorTemperature?: Range;
  focusDistance?: Range;
  maxFps?: number;
  maxWidth?: number;
}

const rng = (v: unknown): Range | undefined => {
  const r = v as Partial<Range> | undefined;
  return r && typeof r.min === "number" && typeof r.max === "number" && r.max > r.min ? { min: r.min, max: r.max, step: r.step } : undefined;
};

export function readCaps(track: MediaStreamTrack | undefined): ProCaps {
  const c = (track?.getCapabilities?.() ?? {}) as Record<string, unknown>;
  const modes = (k: string) => (Array.isArray(c[k]) ? (c[k] as string[]) : []);
  return {
    exposureTime: modes("exposureMode").includes("manual") ? rng(c.exposureTime) : undefined,
    iso: modes("exposureMode").includes("manual") ? rng(c.iso) : undefined,
    colorTemperature: modes("whiteBalanceMode").includes("manual") ? rng(c.colorTemperature) : undefined,
    focusDistance: modes("focusMode").includes("manual") ? rng(c.focusDistance) : undefined,
    maxFps: rng(c.frameRate)?.max,
    maxWidth: rng(c.width)?.max,
  };
}

/** Shutter time in seconds for an angle and frame rate. */
export const shutterSeconds = (angle: number, fps: number) => angle / 360 / fps;
export const shutterLabel = (angle: number, fps: number) => `1/${Math.round(1 / shutterSeconds(angle, fps))}`;

const lerp = (r: Range, t: number) => r.min + (r.max - r.min) * t;

/** Constraints for the live track. Only touches what the camera supports; Auto puts a control back to continuous. */
export function proConstraints(p: VideoPro, caps: ProCaps): MediaTrackConstraintSet[] {
  const out: Record<string, unknown>[] = [];
  const exp: Record<string, unknown> = {};
  if (caps.exposureTime && !p.shutterAuto) {
    // Chrome reports exposure time in 100 microsecond units.
    exp.exposureTime = Math.min(caps.exposureTime.max, Math.max(caps.exposureTime.min, shutterSeconds(p.angle, p.fps) * 10000));
  }
  if (caps.iso && !p.isoAuto) exp.iso = lerp(caps.iso, p.iso);
  if (Object.keys(exp).length) out.push({ exposureMode: "manual", ...exp });
  else if (caps.exposureTime || caps.iso) out.push({ exposureMode: "continuous" });
  if (caps.colorTemperature) out.push(p.wbAuto ? { whiteBalanceMode: "continuous" } : { whiteBalanceMode: "manual", colorTemperature: Math.min(caps.colorTemperature.max, Math.max(caps.colorTemperature.min, p.kelvin)) });
  if (caps.focusDistance) out.push(p.focusAuto ? { focusMode: "continuous" } : { focusMode: "manual", focusDistance: lerp(caps.focusDistance, p.focus) });
  return out as MediaTrackConstraintSet[];
}

/** Luma histogram (64 bins, normalised to its tallest bar) plus the share of near-clipped pixels. */
export function analyse(data: Uint8ClampedArray): { bins: number[]; clip: number; dark: number } {
  const bins = new Array<number>(64).fill(0);
  let clip = 0, dark = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    bins[Math.min(63, Math.floor(l * 64))]++;
    if (l > 0.96) clip++;
    if (l < 0.04) dark++;
  }
  const mx = Math.max(1, ...bins.slice(1, 63), 1);
  return { bins: bins.map((b) => Math.min(1, b / mx)), clip: clip / n, dark: dark / n };
}
