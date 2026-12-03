import { PHOTOS, photoCanvas } from "@/landing/photos";
import { sampleScene } from "./sampleScene";

/**
 * The photograph the app shows before the camera starts and uses for every look thumbnail.
 * Nine Unsplash photographs ship with the app (credits in src/landing/photos.ts); the person picks
 * which one previews their looks. Falls back to the drawn scene if a file cannot be read.
 */
const KEY = "pixi:sample:v1";
const DEFAULT = 7; // golden hour convertible: skin tones, bright sky, deep shadow, warm light
const cache = new Map<string, Promise<HTMLCanvasElement>>();
const subs = new Set<(i: number) => void>();

function load(): number {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return DEFAULT; // Number(null) is 0, which would silently pick the first photo
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < PHOTOS.length ? n : DEFAULT;
  } catch { return DEFAULT; }
}
let current = -1;

export function getSample(): number {
  if (current < 0) current = load();
  return current;
}

export function setSample(i: number) {
  const n = ((i % PHOTOS.length) + PHOTOS.length) % PHOTOS.length;
  if (n === getSample()) return;
  current = n;
  try { localStorage.setItem(KEY, String(n)); } catch { /* private mode: the choice just lasts this session */ }
  subs.forEach((f) => f(n));
}

export function onSample(f: (i: number) => void): () => void {
  subs.add(f);
  return () => { subs.delete(f); };
}

export function samplePhoto(w = 1200, h = 1600, index = getSample()): Promise<HTMLCanvasElement> {
  const k = `${index}:${w}x${h}`;
  let p = cache.get(k);
  if (!p) {
    p = photoCanvas(index, w, h).catch(() => sampleScene(w, h));
    cache.set(k, p);
  }
  return p;
}
