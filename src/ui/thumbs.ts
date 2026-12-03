import { RetroRenderer } from "@/engine/renderer";
import type { Preset } from "@/engine/types";
import { getSample, samplePhoto } from "./samplePhoto";

let r: RetroRenderer | null = null;
let canvas: HTMLCanvasElement | null = null;
let chain: Promise<unknown> = Promise.resolve();
const cache = new Map<string, string>();

const keyOf = (p: Preset, i: number, tag: string) => i + "|" + tag + "|" + p.id + ":" + (p.id.startsWith("my-") ? JSON.stringify([p.layers, p.overlays]).length + ":" + JSON.stringify(p.layers).slice(0, 400) : "");

/** Renders a small preview of a look on the shared sample scene. Queued so the UI stays responsive. */
// Changing the sample photo repoints the shared renderer; cached thumbnails are keyed by photo, so old ones stay valid.
let loaded = -1;

/** `tag` tells apart variants of one preset that share an id, such as the same camera with different films. */
export function thumbFor(p: Preset, tag = ""): Promise<string> {
  const idx = getSample();
  const k = keyOf(p, idx, tag);
  const hit = cache.get(k);
  if (hit) return Promise.resolve(hit);
  const job = chain.then(async () => {
    await new Promise((res) => requestAnimationFrame(() => res(null)));
    const want = idx;
    if (!r) {
      canvas = document.createElement("canvas");
      r = new RetroRenderer(canvas);
    }
    if (loaded !== want) {
      const s = await samplePhoto(600, 800, want);
      r.setSource(s, s.width, s.height);
      r.warmUp();
      loaded = want;
    }
    r.render({ preset: { ...p, overlays: p.overlays ?? [] }, intensity: 1, mirror: false, lcd: "off", maxSide: 240, date: new Date(2026, 10, 11, 17, 6), aspect: 3 / 4 }, 1);
    const url = canvas!.toDataURL("image/jpeg", 0.72);
    cache.set(k, url);
    return url;
  });
  chain = job.catch(() => null);
  return job;
}
