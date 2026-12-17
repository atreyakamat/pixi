/**
 * Scroll canvas: one long, seamless canvas that is cut into carousel pages.
 *
 * Everything is placed in canvas units (a page is 1080 wide), so a photo, a line of text or a
 * film burn can sit across the seam between two pages and still line up when the pages are swiped.
 * The same document renders to the editor, to each exported page, and to a vertical reel.
 */

export type RatioId = "45" | "11" | "916";
export const RATIOS: Record<RatioId, { w: number; h: number; label: string }> = {
  "45": { w: 1080, h: 1350, label: "4:5" },
  "11": { w: 1080, h: 1080, label: "1:1" },
  "916": { w: 1080, h: 1920, label: "9:16" },
};
export const MIN_PAGES = 2;
export const MAX_PAGES = 10;

export type FontId = "sans" | "serif" | "mono" | "hand";
export const FONTS: Record<FontId, string> = {
  sans: "600 {s}px -apple-system, 'Inter', 'Segoe UI', Roboto, sans-serif",
  serif: "italic 600 {s}px Georgia, 'Times New Roman', serif",
  mono: "500 {s}px ui-monospace, 'SF Mono', Menlo, monospace",
  hand: "600 {s}px 'Bradley Hand', 'Segoe Script', 'Comic Sans MS', cursive",
};

export type ShapeId = "circle" | "rect" | "ring" | "line" | "sparkle";

interface Base { id: string; x: number; y: number; rot: number }
export interface PhotoItem extends Base { k: "photo"; pic: string; w: number; radius: number; border: number; polaroid: boolean; shadow: boolean }
export interface TextItem extends Base { k: "text"; t: string; size: number; color: string; font: FontId }
export interface ShapeItem extends Base { k: "shape"; shape: ShapeId; w: number; h: number; color: string; opacity: number }
export type Item = PhotoItem | TextItem | ShapeItem;

export type SeamKind = "none" | "burn" | "leak";

export interface ScrollDoc {
  ratio: RatioId;
  pages: number;
  /** Colours blended left to right across the whole canvas. */
  bg: string[];
  seam: SeamKind;
  /** 0–1 strength of the effect at every seam. */
  seamAmt: number;
  grain: number;
  items: Item[];
}

export const BACKGROUNDS: { name: string; bg: string[] }[] = [
  { name: "Ink", bg: ["#0B0B0C"] },
  { name: "Paper", bg: ["#F2EDE3"] },
  { name: "Film", bg: ["#17150F"] },
  { name: "Dusk", bg: ["#1B1033", "#7A2E5C", "#E8845A"] },
  { name: "Sea", bg: ["#06222E", "#0E5A6B", "#7CC6C0"] },
  { name: "Sand", bg: ["#E9D8B8", "#F4E9D2", "#E4B98C"] },
  { name: "Rose", bg: ["#F7D6D8", "#F2A9B6", "#C9647C"] },
  { name: "Mono", bg: ["#111111", "#555555", "#111111"] },
];

export const docSize = (d: ScrollDoc) => ({ w: d.pages * RATIOS[d.ratio].w, h: RATIOS[d.ratio].h, pw: RATIOS[d.ratio].w });

export interface PicInfo { src: CanvasImageSource; w: number; h: number }
export type PicMap = Map<string, PicInfo>;

export const newId = () => Math.random().toString(36).slice(2, 9);

export function blankDoc(ratio: RatioId = "45"): ScrollDoc {
  return { ratio, pages: 3, bg: BACKGROUNDS[0].bg, seam: "burn", seamAmt: 0.4, grain: 0.06, items: [] };
}

// ---------------------------------------------------------------- random, so a seam looks the same on both pages

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- film burn and light leaks

/** Radial blobs drawn with "screen", so overlapping ones brighten like light getting into a roll. */
function blobs(g: CanvasRenderingContext2D, list: { x: number; y: number; r: number; stops: [number, string][] }[], amt: number) {
  g.save();
  g.globalCompositeOperation = "screen";
  g.globalAlpha = Math.max(0, Math.min(1, amt));
  for (const b of list) {
    const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    for (const [o, c] of b.stops) gr.addColorStop(o, c);
    g.fillStyle = gr;
    g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  g.restore();
}

const BURN: [number, string][] = [[0, "rgba(255,246,214,1)"], [0.22, "rgba(255,190,70,.95)"], [0.5, "rgba(240,90,20,.7)"], [0.78, "rgba(150,20,10,.3)"], [1, "rgba(80,0,0,0)"]];
const LEAK: [number, string][] = [[0, "rgba(255,200,230,.9)"], [0.35, "rgba(255,110,170,.55)"], [0.7, "rgba(110,160,255,.25)"], [1, "rgba(80,120,255,0)"]];

/** A burn or leak centred on x, running the full height. Deterministic from the seam number. */
export function drawSeam(g: CanvasRenderingContext2D, kind: SeamKind, x: number, h: number, amt: number, seed: number) {
  if (kind === "none" || amt <= 0) return;
  const r = rng(seed * 7919 + 13);
  const n = Math.max(7, Math.round(h / 130));
  const list: { x: number; y: number; r: number; stops: [number, string][] }[] = [];
  for (let j = 0; j < n; j++) {
    const y = ((j + r()) / n) * h;
    // A strong core hugging the seam, with a few larger soft ones that bleed further onto each page.
    list.push({ x: x + (r() - 0.5) * 120, y, r: 110 + r() * 150, stops: kind === "burn" ? BURN : LEAK });
  }
  list.push({ x: x + (r() - 0.5) * 80, y: r() * h, r: 330 + r() * 160, stops: kind === "burn" ? BURN : LEAK });
  blobs(g, list, amt);
  if (kind === "burn") {
    // The white-hot edge a real burn has right on the seam.
    g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = Math.min(1, amt * 0.9);
    const gr = g.createLinearGradient(x - 70, 0, x + 70, 0);
    gr.addColorStop(0, "rgba(255,230,170,0)"); gr.addColorStop(0.5, "rgba(255,240,200,.55)"); gr.addColorStop(1, "rgba(255,230,170,0)");
    g.fillStyle = gr; g.fillRect(x - 70, 0, 140, h);
    g.restore();
  }
}

/** A full-frame burn that sweeps through a vertical reel between two photos. m runs 0 → 1. */
export function drawBurnTransition(g: CanvasRenderingContext2D, w: number, h: number, m: number, seed: number) {
  const peak = Math.sin(Math.PI * Math.min(1, Math.max(0, m)));
  if (peak <= 0.01) return;
  const r = rng(seed * 104729 + 5);
  const list: { x: number; y: number; r: number; stops: [number, string][] }[] = [];
  const sweep = m * 1.5 - 0.25; // the burn moves across as it grows
  for (let j = 0; j < 12; j++) {
    list.push({ x: (sweep + (r() - 0.5) * 0.6) * w, y: r() * h, r: (0.28 + r() * 0.4) * Math.max(w, h) * (0.5 + peak), stops: BURN });
  }
  blobs(g, list, Math.min(1, peak * 1.25));
  g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = Math.pow(peak, 3) * 0.8; g.fillStyle = "rgba(255,226,170,1)"; g.fillRect(0, 0, w, h); g.restore();
}

// ---------------------------------------------------------------- drawing

let noise: HTMLCanvasElement | null = null;
function noiseTile() {
  if (noise || typeof document === "undefined") return noise;
  const c = document.createElement("canvas"); c.width = c.height = 192;
  const g = c.getContext("2d")!; const d = g.createImageData(192, 192); const r = rng(77);
  for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); noise = c; return c;
}

const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + k, y); g.arcTo(x + w, y, x + w, y + h, k); g.arcTo(x + w, y + h, x, y + h, k); g.arcTo(x, y + h, x, y, k); g.arcTo(x, y, x + w, y, k); g.closePath();
};

/** Height of a photo item, from its own shape. */
export function photoSize(it: PhotoItem, pics: PicMap) {
  const p = pics.get(it.pic);
  const h = p ? it.w * (p.h / p.w) : it.w;
  return { w: it.w, h };
}

/** The box an item covers before rotation, for hit tests and selection outlines. */
export function itemBox(it: Item, pics: PicMap, g?: CanvasRenderingContext2D): { w: number; h: number } {
  if (it.k === "photo") {
    const s = photoSize(it, pics);
    const pad = it.polaroid ? it.w * 0.05 : it.border;
    return { w: s.w + pad * 2, h: s.h + pad * 2 + (it.polaroid ? it.w * 0.16 : 0) };
  }
  if (it.k === "shape") return { w: it.w, h: it.h };
  const lines = it.t.split("\n");
  let w = it.size * 2;
  if (g) { g.save(); g.font = FONTS[it.font].replace("{s}", String(it.size)); w = Math.max(...lines.map((l) => g.measureText(l).width), it.size); g.restore(); }
  else w = Math.max(...lines.map((l) => l.length), 2) * it.size * 0.58;
  return { w, h: lines.length * it.size * 1.18 };
}

function drawItem(g: CanvasRenderingContext2D, it: Item, pics: PicMap) {
  g.save();
  g.translate(it.x, it.y);
  g.rotate((it.rot * Math.PI) / 180);
  if (it.k === "photo") {
    const p = pics.get(it.pic);
    if (p) {
      const { w, h } = photoSize(it, pics);
      const pad = it.polaroid ? it.w * 0.05 : it.border;
      const bw = w + pad * 2, bh = h + pad * 2 + (it.polaroid ? it.w * 0.16 : 0);
      if (it.shadow) { g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 38; g.shadowOffsetY = 14; }
      if (pad > 0) { g.fillStyle = "#F7F3EA"; roundRect(g, -bw / 2, -bh / 2, bw, bh, it.polaroid ? 6 : it.radius + pad * 0.6); g.fill(); g.shadowColor = "transparent"; }
      g.save();
      roundRect(g, -w / 2, -bh / 2 + pad, w, h, it.radius);
      if (pad === 0 && it.shadow) g.fill();
      g.clip();
      g.shadowColor = "transparent";
      g.drawImage(p.src, -w / 2, -bh / 2 + pad, w, h);
      g.restore();
    }
  } else if (it.k === "shape") {
    g.globalAlpha = it.opacity; g.fillStyle = g.strokeStyle = it.color;
    if (it.shape === "rect") g.fillRect(-it.w / 2, -it.h / 2, it.w, it.h);
    else if (it.shape === "circle") { g.beginPath(); g.ellipse(0, 0, it.w / 2, it.h / 2, 0, 0, Math.PI * 2); g.fill(); }
    else if (it.shape === "ring") { g.lineWidth = Math.max(3, Math.min(it.w, it.h) * 0.06); g.beginPath(); g.ellipse(0, 0, it.w / 2, it.h / 2, 0, 0, Math.PI * 2); g.stroke(); }
    else if (it.shape === "line") { g.lineWidth = Math.max(3, it.h); g.lineCap = "round"; g.beginPath(); g.moveTo(-it.w / 2, 0); g.lineTo(it.w / 2, 0); g.stroke(); }
    else { // a four-point sparkle
      const a = it.w / 2, b = it.h / 2;
      g.beginPath(); g.moveTo(0, -b); g.quadraticCurveTo(0, 0, a, 0); g.quadraticCurveTo(0, 0, 0, b); g.quadraticCurveTo(0, 0, -a, 0); g.quadraticCurveTo(0, 0, 0, -b); g.fill();
    }
  } else {
    g.font = FONTS[it.font].replace("{s}", String(it.size));
    g.fillStyle = it.color; g.textAlign = "center"; g.textBaseline = "middle";
    const lines = it.t.split("\n");
    lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * it.size * 1.18));
  }
  g.restore();
}

function drawBackground(g: CanvasRenderingContext2D, d: ScrollDoc) {
  const { w, h } = docSize(d);
  if (d.bg.length === 1) g.fillStyle = d.bg[0];
  else { const gr = g.createLinearGradient(0, 0, w, 0); d.bg.forEach((c, i) => gr.addColorStop(i / (d.bg.length - 1), c)); g.fillStyle = gr; }
  g.fillRect(0, 0, w, h);
}

export interface View { x: number; y: number; w: number; h: number }

/**
 * Draws the part of the canvas inside `view` onto g, at `scale` pixels per canvas unit.
 * Used for the editor (whole canvas), for each exported page, and for each reel frame.
 */
export function drawScroll(g: CanvasRenderingContext2D, d: ScrollDoc, pics: PicMap, view: View, scale: number, opts: { guides?: boolean; selected?: string | null } = {}) {
  const full = docSize(d);
  g.save();
  g.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
  g.beginPath(); g.rect(view.x, view.y, view.w, view.h); g.clip();
  drawBackground(g, d);
  for (const it of d.items) {
    const b = itemBox(it, pics);
    const reach = Math.hypot(b.w, b.h) / 2 + 60;
    if (it.x + reach < view.x || it.x - reach > view.x + view.w) continue;
    drawItem(g, it, pics);
  }
  if (d.seam !== "none") for (let s = 1; s < d.pages; s++) {
    const x = s * full.pw;
    if (x > view.x - 420 && x < view.x + view.w + 420) drawSeam(g, d.seam, x, full.h, d.seamAmt, s);
  }
  if (d.grain > 0) {
    const t = noiseTile();
    if (t) {
      g.save(); g.globalCompositeOperation = "overlay"; g.globalAlpha = Math.min(0.5, d.grain * 2.2);
      const pat = g.createPattern(t, "repeat"); if (pat) { g.fillStyle = pat; g.fillRect(view.x, view.y, view.w, view.h); }
      g.restore();
    }
  }
  if (opts.selected) {
    const it = d.items.find((i) => i.id === opts.selected);
    if (it) {
      const b = itemBox(it, pics, g);
      g.save(); g.translate(it.x, it.y); g.rotate((it.rot * Math.PI) / 180);
      g.strokeStyle = "#FFC447"; g.lineWidth = 3 / scale; g.setLineDash([10 / scale, 6 / scale]); g.strokeRect(-b.w / 2 - 6, -b.h / 2 - 6, b.w + 12, b.h + 12);
      g.restore();
    }
  }
  if (opts.guides) {
    g.save(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2 / scale; g.setLineDash([14 / scale, 10 / scale]);
    for (let s = 1; s < d.pages; s++) { g.beginPath(); g.moveTo(s * full.pw, 0); g.lineTo(s * full.pw, full.h); g.stroke(); }
    g.restore();
  }
  g.restore();
}

export function renderPage(c: HTMLCanvasElement, d: ScrollDoc, pics: PicMap, page: number, scale = 1) {
  const { pw, h } = docSize(d);
  c.width = Math.round(pw * scale); c.height = Math.round(h * scale);
  drawScroll(c.getContext("2d")!, d, pics, { x: page * pw, y: 0, w: pw, h }, scale);
}

// ---------------------------------------------------------------- arrangements

export type ArrangeId = "straddle" | "stagger" | "polaroids" | "filmstrip" | "grid" | "pages";
export const ARRANGEMENTS: { id: ArrangeId; name: string; blurb: string }[] = [
  { id: "straddle", name: "Straddle", blurb: "Every photo sits across a seam, so each swipe reveals the next half." },
  { id: "stagger", name: "Stagger", blurb: "Photos step up and down along the canvas." },
  { id: "polaroids", name: "Polaroids", blurb: "Tilted instant prints, overlapping across pages." },
  { id: "filmstrip", name: "Film strip", blurb: "A strip of film that runs on from page to page." },
  { id: "grid", name: "Two rows", blurb: "Photos in two rows that flow across the pages." },
  { id: "pages", name: "One per page", blurb: "A photo on each page, with the burn between them." },
];

export interface PicRef { id: string; w: number; h: number }

/** Lays photos out as items, and works out how many pages that needs. Existing text and shapes are kept. */
export function arrange(d: ScrollDoc, kind: ArrangeId, pics: PicRef[]): ScrollDoc {
  const { pw, h } = docSize(d);
  const R = rng(pics.length * 31 + kind.length);
  const keep = d.items.filter((i) => i.k !== "photo" && !(i.k === "shape" && i.id.startsWith("fs-")));
  const items: Item[] = [];
  let bg = d.bg;
  const photo = (p: PicRef, cx: number, cy: number, wTarget: number, extra: Partial<PhotoItem> = {}): PhotoItem => {
    const ar = p.h / p.w;
    const w = Math.min(wTarget, (h * 0.78) / ar);
    return { id: newId(), k: "photo", pic: p.id, x: cx, y: cy, w, rot: 0, radius: 18, border: 0, polaroid: false, shadow: true, ...extra };
  };
  let pages = d.pages;
  const n = pics.length;
  if (n) {
    if (kind === "straddle") {
      pages = n + 1;
      pics.forEach((p, i) => items.push(photo(p, (i + 1) * pw, h / 2 + (i % 2 ? 40 : -40), pw * 0.74)));
    } else if (kind === "stagger") {
      pages = Math.max(MIN_PAGES, Math.ceil(n * 0.72 + 0.35));
      pics.forEach((p, i) => items.push(photo(p, pw * (0.5 + i * 0.72), h * (i % 2 ? 0.62 : 0.4), pw * 0.58)));
    } else if (kind === "polaroids") {
      pages = Math.max(MIN_PAGES, Math.ceil(n * 0.6 + 0.4));
      bg = BACKGROUNDS[1].bg;
      pics.forEach((p, i) => items.push(photo(p, pw * (0.5 + i * 0.6), h * (0.5 + (R() - 0.5) * 0.2), pw * 0.5, { polaroid: true, rot: (R() - 0.5) * 14, radius: 4 })));
    } else if (kind === "filmstrip") {
      pages = Math.max(MIN_PAGES, Math.ceil(n * 0.62 + 0.3));
      bg = BACKGROUNDS[2].bg;
      const total = pages * pw;
      pics.forEach((p, i) => items.push(photo(p, pw * (0.5 + i * 0.62), h / 2, pw * 0.54, { radius: 6, shadow: false })));
      for (let x = 30; x < total; x += 74) for (const y of [h * 0.12, h * 0.88]) items.push({ id: `fs-${x}-${y}`, k: "shape", shape: "rect", x, y, rot: 0, w: 34, h: 48, color: "#E8E2D0", opacity: 0.9 });
      items.push({ id: "fs-band-a", k: "shape", shape: "line", x: total / 2, y: h * 0.19, rot: 0, w: total, h: 3, color: "#E8E2D0", opacity: 0.25 });
      items.push({ id: "fs-band-b", k: "shape", shape: "line", x: total / 2, y: h * 0.81, rot: 0, w: total, h: 3, color: "#E8E2D0", opacity: 0.25 });
    } else if (kind === "grid") {
      const cols = Math.ceil(n / 2);
      pages = Math.max(MIN_PAGES, Math.ceil(cols * 0.5 + 0.2));
      pics.forEach((p, i) => items.push(photo(p, pw * (0.28 + Math.floor(i / 2) * 0.5), h * (i % 2 ? 0.72 : 0.28), pw * 0.46, { radius: 12 })));
    } else {
      pages = Math.max(MIN_PAGES, n);
      pics.forEach((p, i) => items.push(photo(p, pw * (i + 0.5), h / 2, pw * 0.86)));
    }
  }
  pages = Math.min(MAX_PAGES, Math.max(MIN_PAGES, pages));
  return { ...d, pages, bg, items: [...items, ...keep.filter((k) => !(k.k === "shape" && k.x > pages * pw))] };
}

// ---------------------------------------------------------------- vertical reel

export interface ReelOpts { fps: 24 | 30 | 60; hold: number; onProgress?: (p: number) => void }

/**
 * Records a 9:16 video that pans across the canvas, resting on each page and crossing to the next
 * through a film burn. Returned as a Blob; the browser's recorder picks mp4 or webm.
 */
export async function recordReel(d: ScrollDoc, pics: PicMap, o: ReelOpts): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  if (typeof MediaRecorder === "undefined") throw new Error("no recorder");
  const { w: totalW, h } = docSize(d);
  const vw = Math.round((h * 9) / 16); // the window we look through is 9:16 whatever the pages are
  const OUT_H = 1280, OUT_W = 720, scale = OUT_H / h;
  const stops = Array.from({ length: d.pages }, (_, i) => (d.pages === 1 ? 0 : (i / (d.pages - 1)) * Math.max(0, totalW - vw)));
  const out = document.createElement("canvas"); out.width = OUT_W; out.height = OUT_H;
  const g = out.getContext("2d")!;
  // Draw the canvas once at output scale and scroll that, instead of re-drawing every item every frame.
  const strip = document.createElement("canvas"); strip.width = Math.max(1, Math.round(totalW * scale)); strip.height = OUT_H;
  drawScroll(strip.getContext("2d")!, d, pics, { x: 0, y: 0, w: totalW, h }, scale);
  const type = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
  const rec = new MediaRecorder(out.captureStream(o.fps), type ? { mimeType: type, videoBitsPerSecond: 8_000_000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((r) => { rec.onstop = () => r(); });
  const HOLD = o.hold, MOVE = 0.7, slot = HOLD + MOVE;
  const total = d.pages * HOLD + (d.pages - 1) * MOVE;
  rec.start();
  const t0 = performance.now();
  await new Promise<void>((res) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) { res(); return; }
      const k = Math.min(d.pages - 1, Math.floor(t / slot));
      const into = t - k * slot;
      const m = k < d.pages - 1 && into > HOLD ? Math.min(1, (into - HOLD) / MOVE) : 0;
      const e = m < 0.5 ? 4 * m * m * m : 1 - Math.pow(-2 * m + 2, 3) / 2;
      const x = stops[k] + (k < d.pages - 1 ? (stops[k + 1] - stops[k]) * e : 0);
      g.fillStyle = "#000"; g.fillRect(0, 0, OUT_W, OUT_H);
      g.drawImage(strip, x * scale, 0, vw * scale, OUT_H, 0, 0, OUT_W, OUT_H);
      if (m > 0) drawBurnTransition(g, OUT_W, OUT_H, m, k + 1);
      o.onProgress?.(t / total);
      requestAnimationFrame(tick);
    };
    tick();
  });
  rec.stop(); await stopped;
  const mp4 = type.startsWith("video/mp4");
  return { blob: new Blob(chunks, { type: mp4 ? "video/mp4" : "video/webm" }), ext: mp4 ? "mp4" : "webm" };
}
