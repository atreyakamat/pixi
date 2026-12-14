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

/** Earlier years' photos taken on today's date, newest year first. Nothing is sent anywhere; it is just the roll, sorted by calendar. */
export function onThisDay(shots: RollShot[], now = new Date()): { year: number; shots: RollShot[] }[] {
  const by = new Map<number, RollShot[]>();
  for (const s of shots) {
    if (s.kind !== "photo") continue;
    const d = new Date(s.created);
    if (d.getFullYear() >= now.getFullYear() || d.getMonth() !== now.getMonth() || d.getDate() !== now.getDate()) continue;
    by.set(d.getFullYear(), [...(by.get(d.getFullYear()) ?? []), s]);
  }
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([year, list]) => ({ year, shots: list }));
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export interface Recap {
  total: number; photos: number; videos: number; liked: number;
  topLook?: [string, number]; topFilm?: [string, number]; topCamera?: [string, number];
  busiestMonth?: [string, number]; busiestDay?: [string, number]; streak: number; first?: number; last?: number;
}

const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/** A summary of a stretch of the roll, worked out on the phone from the shot records: favourites, busiest month, longest run of days. */
export function recapStats(shots: RollShot[]): Recap {
  const base = rollStats(shots);
  const months = new Map<string, number>(), days = new Map<string, number>();
  for (const s of shots) {
    const d = new Date(s.created);
    const m = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    months.set(m, (months.get(m) ?? 0) + 1);
    const k = dayKey(s.created); days.set(k, (days.get(k) ?? 0) + 1);
  }
  const busiestDay = top(new Map([...days].map(([k, n]) => [k, n])));
  // Longest run of consecutive days with at least one shot.
  const stamps = [...new Set(shots.map((s) => { const d = new Date(s.created); return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() / 86_400_000); }))].sort((a, b) => a - b);
  let streak = stamps.length ? 1 : 0, run = 1;
  for (let i = 1; i < stamps.length; i++) { run = stamps[i] - stamps[i - 1] === 1 ? run + 1 : 1; streak = Math.max(streak, run); }
  return {
    total: base.total, photos: base.photos, videos: base.videos, liked: base.liked, topLook: base.topLook, topFilm: base.topFilm, topCamera: base.topCamera,
    busiestMonth: top(months), busiestDay: busiestDay && [new Date(shots.find((s) => dayKey(s.created) === busiestDay[0])!.created).toLocaleDateString(undefined, { day: "numeric", month: "long" }), busiestDay[1]],
    streak, first: base.first, last: base.last,
  };
}
