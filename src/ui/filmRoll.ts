// Film-roll mode: a roll holds 24 exposures. While a roll is in the camera its shots stay sealed (no peeking),
// and "developing" the roll reveals them all at once. State lives in localStorage; nothing leaves the phone.
import { useSyncExternalStore } from "react";

export const ROLL_SIZE = 24;
export interface ActiveRoll { id: string; n: number }

const KEY = "pixi:filmroll:v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null; val: ActiveRoll | null } = { raw: "\0", val: null };

function read(): ActiveRoll | null {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (raw === cache.raw) return cache.val;
  let val: ActiveRoll | null = null;
  try {
    const j = raw ? (JSON.parse(raw) as Partial<ActiveRoll>) : null;
    if (j && typeof j.id === "string" && typeof j.n === "number") val = { id: j.id, n: Math.max(0, Math.min(ROLL_SIZE, Math.floor(j.n))) };
  } catch { /* corrupt: start fresh */ }
  cache = { raw, val };
  return val;
}
function write(v: ActiveRoll | null) {
  try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

export const activeRoll = read;
export const rollFull = (r: ActiveRoll | null) => !!r && r.n >= ROLL_SIZE;
/** Loads a fresh roll if none is in the camera, and returns the one the next shot belongs to. */
export function currentRollId(): string {
  const r = read();
  if (r) return r.id;
  const id = "roll-" + Date.now().toString(36);
  write({ id, n: 0 });
  return id;
}
/** Counts one exposure on the roll in the camera. */
export function exposeFrame(): ActiveRoll | null {
  const r = read();
  if (!r) return null;
  const next = { ...r, n: Math.min(ROLL_SIZE, r.n + 1) };
  write(next);
  return next;
}
/** Takes the roll out and reveals its shots. The next shot loads a new roll. */
export function developRoll() { write(null); }

export function useActiveRoll(): ActiveRoll | null {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, read, () => null);
}
