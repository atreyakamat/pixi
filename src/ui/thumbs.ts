import type { Preset } from "@/engine/types";
import { openDB, type IDBPDatabase } from "idb";
import { lookTile } from "./applyLook";
import { getSample, samplePhoto } from "./samplePhoto";

/** Bump when the engine draws looks differently, so old previews are not shown for new looks. */
const ENGINE = 1;
const KEEP = 900;

const urls = new Map<string, string>();
const asked = new Map<string, Promise<string>>();

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
};
const keys = new WeakMap<Preset, string>();
/** Named after what the look does, not what it is called, so an edited look gets a new preview. */
const keyOf = (p: Preset, i: number, tag: string) => {
  let k = keys.get(p);
  if (!k) { k = `${p.id}:${hash(JSON.stringify([p.layers, p.overlays]))}`; keys.set(p, k); }
  return `${ENGINE}|${i}|${tag}|${k}`;
};

// Previews are kept between launches: a shelf of 150 looks then opens with its pictures already there.
let dbp: Promise<IDBPDatabase> | null = null;
const db = () => (dbp ??= openDB("pixi-tiles", 1, { upgrade(d) { d.createObjectStore("tiles"); } }));
async function kept(k: string): Promise<Blob | undefined> {
  try { return (await (await db()).get("tiles", k)) as Blob | undefined; } catch { return undefined; }
}
async function keep(k: string, b: Blob) {
  try {
    const d = await db();
    if ((await d.count("tiles")) > KEEP) await d.clear("tiles");
    await d.put("tiles", b, k);
  } catch { /* they are only previews */ }
}

/** The preview if it is already in memory, so a tile can show it in its first frame instead of fading it in. */
export const thumbNow = (p: Preset, tag = ""): string | null => urls.get(keyOf(p, getSample(), tag)) ?? null;

/**
 * A small preview of a look on the chosen sample photo. `tag` tells apart variants of one preset that
 * share an id, such as the same camera with different films.
 */
export function thumbFor(p: Preset, tag = ""): Promise<string> {
  const idx = getSample(), k = keyOf(p, idx, tag);
  const hit = urls.get(k);
  if (hit) return Promise.resolve(hit);
  let job = asked.get(k);
  if (!job) {
    job = (async () => {
      let b = await kept(k);
      if (!b) { b = await lookTile(() => samplePhoto(600, 800, idx), p, 240, new Date(2026, 10, 11, 17, 6)); void keep(k, b); }
      const u = URL.createObjectURL(b);
      urls.set(k, u);
      return u;
    })();
    asked.set(k, job);
    job.catch(() => {}).finally(() => asked.delete(k));
  }
  return job;
}
