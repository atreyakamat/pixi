import { RetroRenderer } from "@/engine/renderer";
import type { Preset } from "@/engine/types";

let r: RetroRenderer | null = null;
let canvas: HTMLCanvasElement | null = null;
let stage: HTMLCanvasElement | null = null;
let chain: Promise<unknown> = Promise.resolve();

/**
 * Puts a look through the same engine the camera uses, on a photo that already exists.
 * Work is queued so filling a whole strip never blocks the interface.
 */
export function applyLook(blob: Blob, preset: Preset | null, maxSide = 1000): Promise<ImageBitmap> {
  return queue(async () => {
    const src = await createImageBitmap(blob);
    if (!preset) return src;
    try {
      // WebGL ignores UNPACK_FLIP_Y for ImageBitmaps, so a bitmap would come out upside down.
      // A canvas copy uploads the same way as the camera's video frames.
      if (!stage) stage = document.createElement("canvas");
      stage.width = src.width; stage.height = src.height;
      stage.getContext("2d")!.drawImage(src, 0, 0);
      const out = await renderOn(stage, preset, maxSide);
      src.close();
      return out;
    } catch {
      return src; // a GL failure must still give the strip a photo to show
    }
  });
}

/**
 * The same, for a picture already on a canvas (the editor's cropped and straightened photo), so it is
 * not encoded and decoded again on every slider move. Resolves null if the GPU fails, so the caller
 * can show the canvas as it is.
 */
export function applyLookToCanvas(src: HTMLCanvasElement, preset: Preset, maxSide: number): Promise<ImageBitmap | null> {
  return queue(async () => {
    try { return await renderOn(src, preset, maxSide); } catch { return null; }
  });
}

function queue<T>(fn: () => Promise<T>): Promise<T> {
  const job = chain.then(fn);
  chain = job.catch(() => null);
  return job;
}

async function renderOn(src: HTMLCanvasElement, preset: Preset, maxSide: number): Promise<ImageBitmap> {
  if (!canvas) { canvas = document.createElement("canvas"); r = new RetroRenderer(canvas); r.warmUp(); }
  r!.setSource(src, src.width, src.height);
  r!.render({ preset: { ...preset, overlays: preset.overlays ?? [] }, intensity: 1, mirror: false, lcd: "off", maxSide, aspect: src.width / src.height, date: new Date() }, 1);
  return createImageBitmap(canvas);
}
