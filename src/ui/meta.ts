import type { RollShot } from "./Roll";

/**
 * "Pixi meta": what the phone already knows about each shot and about the roll as a whole.
 * Everything here is computed on the device from the shot records. Nothing is sent anywhere.
 */

export const bytesLabel = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

export interface ShotMeta {
  taken: string; kind: string; look: string; film: string; camera: string;
  file: string; bytes: number; width?: number; height?: number; near?: { lat: number; lon: number };
}

export function shotMeta(s: RollShot, dims?: { w: number; h: number }): ShotMeta {
  return {
    taken: new Date(s.created).toISOString(), kind: s.kind, look: s.look ?? "Default", film: s.film ?? "None", camera: s.camera ?? "Unknown",
    file: s.ext.toUpperCase(), bytes: s.blob.size, width: dims?.w, height: dims?.h, near: s.geo,
  };
}

export interface RollStats {
  total: number; photos: number; videos: number; liked: number; bytes: number;
  topLook?: [string, number]; topFilm?: [string, number]; topCamera?: [string, number]; first?: number; last?: number;
}

const top = (m: Map<string, number>): [string, number] | undefined => [...m.entries()].sort((a, b) => b[1] - a[1])[0];

export function rollStats(shots: RollShot[]): RollStats {
  const looks = new Map<string, number>(), films = new Map<string, number>(), cams = new Map<string, number>();
  const bump = (m: Map<string, number>, k?: string) => { if (k) m.set(k, (m.get(k) ?? 0) + 1); };
  let bytes = 0, liked = 0, photos = 0, first: number | undefined, last: number | undefined;
  for (const s of shots) {
    bytes += s.blob.size;
    if (s.liked) liked++;
    if (s.kind === "photo") photos++;
    bump(looks, s.look); bump(films, s.film); bump(cams, s.camera);
    first = first === undefined ? s.created : Math.min(first, s.created);
    last = last === undefined ? s.created : Math.max(last, s.created);
  }
  return { total: shots.length, photos, videos: shots.length - photos, liked, bytes, topLook: top(looks), topFilm: top(films), topCamera: top(cams), first, last };
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
