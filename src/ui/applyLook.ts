import { RetroRenderer, type RenderOptions } from "@/engine/renderer";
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
 * The same, for a picture already on a canvas (the editor's cropped and straightened photo), drawn
 * straight onto `target`. Nothing is encoded, and a source whose `version` hasn't changed isn't sent
 * to the graphics chip again, so a slider costs one render and no more. Resolves false if the GPU
 * fails, so the caller can show the picture as it is.
 */
export function applyLookOnto(target: HTMLCanvasElement, src: HTMLCanvasElement, version: number, preset: Preset, maxSide: number, wanted?: () => boolean): Promise<boolean> {
  return queue(async () => {
    try {
      const look = optsFor(preset, maxSide, src.width / src.height);
      const e = engine();
      e.fuse = true;
      await e.prepared(look);
      if (wanted && !wanted()) return false;
      if (loaded?.src !== src || loaded.version !== version) { e.setSource(src, src.width, src.height); loaded = { src, version }; }
      e.render(look, 1);
      if (target.width !== canvas!.width || target.height !== canvas!.height) { target.width = canvas!.width; target.height = canvas!.height; }
      target.getContext("2d")!.drawImage(canvas!, 0, 0);
      return true;
    } catch { return false; }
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

/** What the engine's source texture holds now, so the editor doesn't send the same picture twice. */
let loaded: { src: HTMLCanvasElement; version: number } | null = null;

function engine(): RetroRenderer {
  if (!canvas) { canvas = document.createElement("canvas"); r = new RetroRenderer(canvas); }
  return r!;
}

const optsFor = (preset: Preset, maxSide: number, aspect: number, date = new Date()): RenderOptions =>
  ({ preset: { ...preset, overlays: preset.overlays ?? [] }, intensity: 1, mirror: false, lcd: "off", maxSide, aspect, date });

async function renderOn(src: HTMLCanvasElement, preset: Preset, maxSide: number): Promise<ImageBitmap> {
  const e = engine(), look = optsFor(preset, maxSide, src.width / src.height);
  // Small tiles skip merging layers: every look then shares the same thirty-odd shaders, instead of
  // each one needing its own compiled before its picture can appear.
  e.fuse = maxSide > SMALL;
  await e.prepared(look);
  loaded = null;
  e.setSource(src, src.width, src.height);
  e.render(look, 1);
  return createImageBitmap(canvas!);
}

/** A small JPEG of a sample picture through a look, for the shelves. Same engine and same queue as everything else. */
export function lookTile(src: () => Promise<HTMLCanvasElement>, preset: Preset, side: number, date: Date): Promise<Blob> {
  return queue(async () => {
    const pic = await src(), e = engine(), look = optsFor(preset, side, 3 / 4, date);
    e.fuse = false;
    await e.prepared(look);
    if (loaded?.src !== pic || loaded.version !== -1) { e.setSource(pic, pic.width, pic.height); loaded = { src: pic, version: -1 }; }
    e.render(look, 1);
    return new Promise<Blob>((res, rej) => canvas!.toBlob((b) => (b ? res(b) : rej(new Error("Tile failed"))), "image/jpeg", 0.74));
  }, true);
}
