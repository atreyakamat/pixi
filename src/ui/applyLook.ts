import { RetroRenderer } from "@/engine/renderer";
import type { Preset } from "@/engine/types";

let r: RetroRenderer | null = null;
let canvas: HTMLCanvasElement | null = null;
let stage: HTMLCanvasElement | null = null;

/** Small previews of one photo (a whole row of looks) share a single decoded, shrunken copy of it. */
const SMALL = 400;
let small: { blob: Blob; canvas: Promise<HTMLCanvasElement> } | null = null;

function shrunk(blob: Blob): Promise<HTMLCanvasElement> {
  if (small?.blob !== blob) {
    const canvas = createImageBitmap(blob).then((bmp) => {
      const k = Math.min(1, SMALL / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      return c;
    });
    canvas.catch(() => { small = null; });
    small = { blob, canvas };
  }
  return small.canvas;
}

/**
 * Puts a look through the same engine the camera uses, on a photo that already exists.
 * Work is queued so filling a whole strip never blocks the interface. Large renders (the preview
 * being looked at, a save) go ahead of small tiles, and `wanted` drops work nobody is waiting for.
 */
export function applyLook(blob: Blob, preset: Preset | null, maxSide = 1000, wanted?: () => boolean): Promise<ImageBitmap> {
  const tile = maxSide <= SMALL;
  return queue(async () => {
    if (wanted && !wanted()) throw new Error("No longer needed");
    if (!preset) return createImageBitmap(blob);
    let src: ImageBitmap | null = null;
    try {
      let from: HTMLCanvasElement;
      if (tile) from = await shrunk(blob);
      else {
        // WebGL ignores UNPACK_FLIP_Y for ImageBitmaps, so a bitmap would come out upside down.
        // A canvas copy uploads the same way as the camera's video frames.
        src = await createImageBitmap(blob);
        if (!stage) stage = document.createElement("canvas");
        stage.width = src.width; stage.height = src.height;
        stage.getContext("2d")!.drawImage(src, 0, 0);
        from = stage;
      }
      const out = await renderOn(from, preset, maxSide);
      src?.close();
      return out;
    } catch {
      return src ?? createImageBitmap(blob); // a GL failure must still give the strip a photo to show
    }
  }, tile);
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

type Job = () => Promise<void>;
const first: Job[] = [], later: Job[] = [];
let running = false;

async function drain() {
  if (running) return;
  running = true;
  let job: Job | undefined;
  while ((job = first.shift() ?? later.shift())) await job();
  running = false;
}

function queue<T>(fn: () => Promise<T>, low = false): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    (low ? later : first).push(() => fn().then(resolve, reject));
    void drain();
  });
}

async function renderOn(src: HTMLCanvasElement, preset: Preset, maxSide: number): Promise<ImageBitmap> {
  if (!canvas) { canvas = document.createElement("canvas"); r = new RetroRenderer(canvas); r.warmUpLater(); }
  r!.setSource(src, src.width, src.height);
  r!.render({ preset: { ...preset, overlays: preset.overlays ?? [] }, intensity: 1, mirror: false, lcd: "off", maxSide, aspect: src.width / src.height, date: new Date() }, 1);
  return createImageBitmap(canvas);
}
