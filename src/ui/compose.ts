// Pictures made from other pictures: double exposures and printable sticker sheets. All on-device canvas work.

async function bitmap(b: Blob): Promise<ImageBitmap> { return createImageBitmap(b); }

/** Draws `img` to fill the box (cover), centred. */
function cover(g: CanvasRenderingContext2D, img: ImageBitmap, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / img.width, h / img.height);
  const dw = img.width * k, dh = img.height * k;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), type, q));

/** Two exposures on one frame. Light adds, so bright areas of one picture show through the dark areas of the other. */
export async function doubleExposure(a: Blob, b: Blob, quality = 0.92): Promise<Blob> {
  const [A, B] = await Promise.all([bitmap(a), bitmap(b)]);
  const k = Math.min(1, 2048 / Math.max(A.width, A.height));
  const c = document.createElement("canvas");
  c.width = Math.round(A.width * k); c.height = Math.round(A.height * k);
  const g = c.getContext("2d")!;
  g.drawImage(A, 0, 0, c.width, c.height);
  g.globalCompositeOperation = "screen";
  cover(g, B, 0, 0, c.width, c.height);
  // Screen alone washes out. A gentle multiply back by the first frame keeps its shadows deep, like real film.
  g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.28;
  g.drawImage(A, 0, 0, c.width, c.height);
  A.close?.(); B.close?.();
  return toBlob(c, "image/jpeg", quality);
}

export type Paper = "a4" | "4x6";
export type StickerShape = "rounded" | "circle";
export const PAPER: Record<Paper, { w: number; h: number; label: string; cols: number; rows: number }> = {
  a4: { w: 2480, h: 3508, label: "A4", cols: 3, rows: 4 },
  "4x6": { w: 1200, h: 1800, label: "4 × 6 in", cols: 2, rows: 3 },
};

/** Cut-ready sticker pages at 300 dpi: each photo die-cut as a rounded square or circle, with a thin cut line. */
export async function stickerSheets(blobs: Blob[], opts: { paper: Paper; shape: StickerShape; cutLine: boolean }): Promise<Blob[]> {
  const P = PAPER[opts.paper];
  const margin = Math.round(P.w * 0.06), gap = Math.round(P.w * 0.035);
  const cell = Math.floor(Math.min((P.w - margin * 2 - gap * (P.cols - 1)) / P.cols, (P.h - margin * 2 - gap * (P.rows - 1)) / P.rows));
  const gridW = cell * P.cols + gap * (P.cols - 1);
  const x0 = Math.round((P.w - gridW) / 2), y0 = margin;
  const per = P.cols * P.rows;
  const pages: Blob[] = [];
  for (let start = 0; start < blobs.length; start += per) {
    const c = document.createElement("canvas"); c.width = P.w; c.height = P.h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, P.w, P.h);
    for (let i = 0; i < per && start + i < blobs.length; i++) {
      const img = await bitmap(blobs[start + i]);
      const x = x0 + (i % P.cols) * (cell + gap), y = y0 + Math.floor(i / P.cols) * (cell + gap);
      const r = opts.shape === "circle" ? cell / 2 : cell * 0.14;
      g.save(); g.beginPath(); g.roundRect(x, y, cell, cell, r); g.clip();
      cover(g, img, x, y, cell, cell);
      g.restore(); img.close?.();
      if (opts.cutLine) {
        g.save(); g.strokeStyle = "#8a8a8a"; g.lineWidth = Math.max(2, P.w / 1200); g.setLineDash([cell * 0.03, cell * 0.025]);
        const o = gap * 0.28;
        g.beginPath(); g.roundRect(x - o, y - o, cell + o * 2, cell + o * 2, r + o); g.stroke(); g.restore();
      }
    }
    pages.push(await toBlob(c, "image/png"));
  }
  return pages;
}
