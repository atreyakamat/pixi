import type { LayerSpec, Preset } from "@/engine/types";

/**
 * Everything the editor changes, as plain numbers. The photo itself is never touched: an edit is this
 * record plus the original, and saving renders a new photo from both.
 */
export interface Edit {
  /** Quarter turns clockwise, 0 to 3. */
  rot: number;
  flip: boolean;
  /** Straighten, in degrees, -15 to 15. */
  angle: number;
  /** Crop shape: an id from RATIOS. */
  ratio: string;
  /** 1 shows the largest crop that fits; higher zooms in. */
  zoom: number;
  /** Where the crop sits, -1 to 1 on each axis, as a share of the room it has to move. */
  panX: number;
  panY: number;
  adj: Record<AdjKey, number>;
  /** A look from the camera shelf laid on top, or null. */
  look: string | null;
  /** Tone curve: lift or lower four parts of the tone range, -1 to 1. */
  curve: Record<CurveKey, number>;
  /** Colour mix: hue, saturation and brightness per colour band, each -1 to 1. */
  mix: Record<Band, { h: number; s: number; l: number }>;
}

export type CurveKey = "shadows" | "darks" | "lights" | "highlights";
export const CURVE: { key: CurveKey; label: string }[] = [
  { key: "shadows", label: "Shadows" }, { key: "darks", label: "Darks" }, { key: "lights", label: "Lights" }, { key: "highlights", label: "Highlights" },
];

export type Band = "Red" | "Orange" | "Yellow" | "Green" | "Aqua" | "Blue" | "Purple" | "Magenta";
/** The colour bands of the colour mix, with a swatch for each. Order matches the hsl layers. */
export const BANDS: { key: Band; swatch: string }[] = [
  { key: "Red", swatch: "#e5484d" }, { key: "Orange", swatch: "#f7861c" }, { key: "Yellow", swatch: "#f5d90a" }, { key: "Green", swatch: "#46a758" },
  { key: "Aqua", swatch: "#12a594" }, { key: "Blue", swatch: "#3e63dd" }, { key: "Purple", swatch: "#8e4ec6" }, { key: "Magenta", swatch: "#d6409f" },
];

export type AdjKey = "brightness" | "contrast" | "highlights" | "shadows" | "saturation" | "warmth" | "tint" | "fade" | "sharpen" | "vignette" | "grain";

export const ADJUSTMENTS: { key: AdjKey; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: -1, max: 1 },
  { key: "contrast", label: "Contrast", min: -1, max: 1 },
  { key: "highlights", label: "Highlights", min: -1, max: 1 },
  { key: "shadows", label: "Shadows", min: -1, max: 1 },
  { key: "saturation", label: "Saturation", min: -1, max: 1 },
  { key: "warmth", label: "Warmth", min: -1, max: 1 },
  { key: "tint", label: "Tint", min: -1, max: 1 },
  { key: "fade", label: "Fade", min: 0, max: 1 },
  { key: "sharpen", label: "Sharpen", min: 0, max: 1 },
  { key: "vignette", label: "Vignette", min: 0, max: 1 },
  { key: "grain", label: "Grain", min: 0, max: 1 },
];

/** Crop shapes. null means the photo's own shape after any turn. */
export const RATIOS: { id: string; label: string; r: number | null }[] = [
  { id: "orig", label: "Original", r: null },
  { id: "1:1", label: "Square", r: 1 },
  { id: "4:5", label: "4:5", r: 4 / 5 },
  { id: "3:4", label: "3:4", r: 3 / 4 },
  { id: "9:16", label: "9:16", r: 9 / 16 },
  { id: "3:2", label: "3:2", r: 3 / 2 },
  { id: "16:9", label: "16:9", r: 16 / 9 },
];

const ZERO_ADJ = Object.fromEntries(ADJUSTMENTS.map((a) => [a.key, 0])) as Record<AdjKey, number>;
const ZERO_CURVE: Record<CurveKey, number> = { shadows: 0, darks: 0, lights: 0, highlights: 0 };
const ZERO_MIX = Object.fromEntries(BANDS.map((b) => [b.key, { h: 0, s: 0, l: 0 }])) as Record<Band, { h: number; s: number; l: number }>;
export const NEW_EDIT: Edit = { rot: 0, flip: false, angle: 0, ratio: "orig", zoom: 1, panX: 0, panY: 0, adj: ZERO_ADJ, look: null, curve: ZERO_CURVE, mix: ZERO_MIX };

const curveUsed = (e: Edit) => CURVE.some((c) => e.curve[c.key] !== 0);
const mixUsed = (e: Edit, k: "h" | "s" | "l") => BANDS.some((b) => e.mix[b.key][k] !== 0);

export const isUntouched = (e: Edit) =>
  e.rot === 0 && !e.flip && e.angle === 0 && e.ratio === "orig" && e.zoom === 1 && e.panX === 0 && e.panY === 0 && !e.look &&
  ADJUSTMENTS.every((a) => e.adj[a.key] === 0) && !curveUsed(e) && !mixUsed(e, "h") && !mixUsed(e, "s") && !mixUsed(e, "l");

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Size of the photo after quarter turns. */
export function orientedSize(w: number, h: number, rot: number) {
  return rot % 2 ? { w: h, h: w } : { w, h };
}

export interface Crop { cx: number; cy: number; w: number; h: number; angle: number; roomX: number; roomY: number }

/**
 * The crop rectangle in the turned photo's pixels. It is the largest rectangle of the chosen shape that
 * still fits inside the photo once tilted by the straighten angle, so no blank corner ever shows; zoom
 * shrinks it and pan slides it within what's left.
 */
export function cropFor(e: Edit, W: number, H: number): Crop {
  const a = (clamp(e.angle, -15, 15) * Math.PI) / 180;
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const r = RATIOS.find((x) => x.id === e.ratio)?.r ?? W / H;
  const w0 = Math.min(W / (c + s / r), H / (s + c / r));
  const w = w0 / clamp(e.zoom, 1, 4), h = w / r;
  const ex = (w * c + h * s) / 2, ey = (w * s + h * c) / 2;
  const roomX = Math.max(0, W / 2 - ex), roomY = Math.max(0, H / 2 - ey);
  return { cx: W / 2 + clamp(e.panX, -1, 1) * roomX, cy: H / 2 + clamp(e.panY, -1, 1) * roomY, w, h, angle: a, roomX, roomY };
}

/** Draws a source photo turned and flipped onto a new canvas, at most `maxSide` on its long edge. */
export function orient(src: CanvasImageSource & { width: number; height: number }, rot: number, flip: boolean, maxSide: number): HTMLCanvasElement {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  const sw = Math.round(src.width * k), sh = Math.round(src.height * k);
  const o = orientedSize(sw, sh, rot);
  const cv = document.createElement("canvas");
  cv.width = o.w; cv.height = o.h;
  const g = cv.getContext("2d")!;
  g.translate(o.w / 2, o.h / 2);
  g.rotate((rot * Math.PI) / 2);
  if (flip) g.scale(-1, 1);
  g.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  return cv;
}

/** Cuts the crop out of an oriented canvas onto `out`, sized to at most `maxSide`. */
export function cut(oriented: HTMLCanvasElement, crop: Crop, maxSide: number, out: HTMLCanvasElement = document.createElement("canvas")) {
  const k = Math.min(maxSide / Math.max(crop.w, crop.h), 4);
  out.width = Math.max(1, Math.round(crop.w * k)); out.height = Math.max(1, Math.round(crop.h * k));
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.translate(out.width / 2, out.height / 2);
  g.scale(k, k);
  g.rotate(-crop.angle);
  g.translate(-crop.cx, -crop.cy);
  g.drawImage(oriented, 0, 0);
  return out;
}

/** The tone sliders as engine layers, with the chosen look in between: tone first, texture last. */
export function editPreset(e: Edit, look: Preset | null): Preset | null {
  const a = e.adj;
  const tone: LayerSpec[] = [];
  if (a.brightness || a.contrast || a.highlights || a.shadows || a.saturation || a.warmth || a.tint || a.fade) {
    tone.push({ kind: "grade", params: { exposure: a.brightness * 0.6, contrast: a.contrast * 0.6, highlights: a.highlights, shadows: a.shadows, saturation: a.saturation, temperature: a.warmth * 0.6, tint: a.tint * 0.6, fade: a.fade * 0.8 } });
  }
  if (mixUsed(e, "h") || mixUsed(e, "s")) {
    tone.push({ kind: "hsl", params: Object.fromEntries(BANDS.flatMap((b) => [["h" + b.key, e.mix[b.key].h], ["s" + b.key, e.mix[b.key].s]])) });
  }
  if (mixUsed(e, "l")) tone.push({ kind: "hslLum", params: Object.fromEntries(BANDS.map((b) => ["l" + b.key, e.mix[b.key].l])) });
  if (curveUsed(e)) tone.push({ kind: "toneCurve", params: { ...e.curve } });
  const texture: LayerSpec[] = [];
  if (a.sharpen) texture.push({ kind: "lofi", params: { sharpen: a.sharpen * 0.6 } });
  if (a.vignette) texture.push({ kind: "vignette", params: { amount: a.vignette * 0.7, softness: 0.7 } });
  if (a.grain) texture.push({ kind: "grain", params: { amount: a.grain * 0.6, size: 1.1, chroma: 0.2, animate: 0 } });
  if (!look && !tone.length && !texture.length) return null;
  const base: Preset = look ?? { id: "edit", name: "Edit", family: "Edit", blurb: "", layers: [] };
  return { ...base, layers: [...tone, ...base.layers, ...texture] };
}

/** Fills in anything an older saved edit didn't have yet. */
export function withDefaults(e: Partial<Edit>): Edit {
  const mix = { ...ZERO_MIX };
  for (const b of BANDS) mix[b.key] = { ...ZERO_MIX[b.key], ...(e.mix?.[b.key] ?? {}) };
  return { ...NEW_EDIT, ...e, adj: { ...ZERO_ADJ, ...(e.adj ?? {}) }, curve: { ...ZERO_CURVE, ...(e.curve ?? {}) }, mix };
}

/** The colour settings of an edit (sliders, curve, colour mix, look), without crop or turn, to paste onto other photos. */
export type EditRecipe = Pick<Edit, "adj" | "curve" | "mix" | "look">;
const RECIPE = "pixi:edit-recipe:v1";
export function copyRecipe(e: Edit) {
  try { localStorage.setItem(RECIPE, JSON.stringify({ adj: e.adj, curve: e.curve, mix: e.mix, look: e.look })); } catch { /* storage blocked */ }
}
export function loadRecipe(): EditRecipe | null {
  try {
    const r = JSON.parse(localStorage.getItem(RECIPE) ?? "null") as Partial<EditRecipe> | null;
    if (!r) return null;
    const e = withDefaults(r);
    return { adj: e.adj, curve: e.curve, mix: e.mix, look: e.look };
  } catch { return null; }
}

const KEY = "pixi:edit-draft:v1";

/** The edit in progress, kept per photo so leaving the editor (or the app closing) loses nothing. */
export function loadEditDraft(shotId: string): Edit | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { id?: string; edit?: Partial<Edit> } | null;
    if (!v || v.id !== shotId || !v.edit) return null;
    return withDefaults(v.edit);
  } catch { return null; }
}
export function saveEditDraft(shotId: string, e: Edit) {
  try {
    if (isUntouched(e)) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ id: shotId, edit: e }));
  } catch { /* storage full or blocked: the draft is a convenience */ }
}
export function clearEditDraft() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
/** The photo with an unfinished edit, if any, so home can offer to go back to it. */
export function editDraftShot(): string | null {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "null") as { id?: string } | null)?.id ?? null; } catch { return null; }
}
