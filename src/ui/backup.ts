import { Zip, ZipPassThrough } from "fflate";
import { rollAll, rollImportMany, type RollItem } from "./rollStore";
import { sniffBytes } from "./media";
import { loadFavs, loadLooks, persistFavs, persistLooks, sanitizeLook, type SavedLook } from "./store";
import { readZip, type ZipEntry } from "./zipRead";

/**
 * Asks the browser to treat Pixi's storage as persistent so the roll is not evicted under
 * storage pressure. Returns true when the request was granted (or was already in force).
 * Capacitor's WebView usually grants this without a prompt; mobile Safari may not.
 */
export async function keepStorage(): Promise<boolean> {
  try {
    const st = navigator.storage;
    if (!st?.persist) return false;
    if (await st.persisted?.()) return true;
    return await st.persist();
  } catch { return false; }
}

export async function storageEstimate(): Promise<{ used: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e ? { used: e.usage ?? 0, quota: e.quota ?? 0 } : null;
  } catch { return null; }
}

interface Manifest {
  app: "pixi"; version: 1; made: number;
  items: { id: string; file: string; orig?: string; kind: RollItem["kind"]; ext: string; created: number; camera?: string; look?: string; film?: string; roll?: string; geo?: { lat: number; lon: number }; liked?: boolean }[];
  looks?: SavedLook[];
  favs?: string[];
}

const MAX_ITEMS = 20_000;
const MAX_FILE = 1024 * 1024 * 1024; // one shot, bytes
/** A zip without the 64-bit extension ends at 4 GB; stop safely short of it. */
const MAX_ZIP = 3.9 * 1024 * 1024 * 1024;
const SAFE_EXT = /^(jpg|jpeg|png|webp|mp4|webm)$/;
const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };

export class BackupTooBig extends Error {
  constructor() { super("Your roll is over 4 GB, too big for one backup. Save some shots to your phone and delete them from Pixi, then try again."); }
}

/**
 * The whole roll as one zip: every shot, its untouched original, your looks and favourites, and a
 * small manifest. Already-compressed media is stored, not deflated. Only one shot is held in memory
 * at a time; finished pieces are handed to Blobs, which the browser can keep on disk.
 */
export async function backupRoll(onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const items = await rollAll();
  const size = items.reduce((n, i) => n + i.blob.size + (i.orig?.size ?? 0), 0);
  if (size > MAX_ZIP) throw new BackupTooBig();
  const parts: Blob[] = [];
  let failed: Error | null = null;
  const zip = new Zip((err, chunk) => { if (err) failed = err; else parts.push(new Blob([chunk as BlobPart])); });
  const add = (name: string, bytes: Uint8Array) => {
    const f = new ZipPassThrough(name);
    zip.add(f);
    f.push(bytes, true);
    if (failed) throw failed;
  };
  const manifest: Manifest = { app: "pixi", version: 1, made: Date.now(), items: [], looks: loadLooks(), favs: loadFavs() };
  let n = 0;
  for (const it of items) {
    const ext = SAFE_EXT.test(it.ext) ? it.ext : "jpg";
    const file = `shots/${it.id}.${ext}`;
    add(file, new Uint8Array(await it.blob.arrayBuffer()));
    let orig: string | undefined;
    if (it.orig) { orig = `shots/${it.id}.orig.jpg`; add(orig, new Uint8Array(await it.orig.arrayBuffer())); }
    manifest.items.push({ id: it.id, file, orig, kind: it.kind, ext, created: it.created, camera: it.camera, look: it.look, film: it.film, roll: it.roll, geo: it.geo, liked: it.liked });
    onProgress?.(++n, items.length);
  }
  add("pixi.json", new TextEncoder().encode(JSON.stringify(manifest)));
  zip.end();
  if (failed) throw failed;
  return new Blob(parts, { type: "application/zip" });
}

export interface RestoreResult { added: number; skipped: number; reason?: string }

const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
const idOk = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);

const NOT_OURS = "That isn't a Pixi backup. Pick the .zip Pixi made.";

/** A file from the zip as a Blob of the right type, or null if its first bytes are not what its name says. */
async function media(entry: ZipEntry | undefined, ext: string): Promise<Blob | null> {
  if (!entry || entry.size > MAX_FILE) return null;
  const blob = await entry.blob(MIME[ext]);
  if (!blob) return null;
  const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  return sniffBytes(head) === (ext === "jpeg" ? "jpg" : ext) ? blob : null;
}

/** Looks and favourites from a backup are added to the ones already here, never replacing them. */
function restoreExtras(m: Partial<Manifest>) {
  if (Array.isArray(m.looks)) {
    const mine = loadLooks();
    const have = new Set(mine.map((l) => l.id));
    for (const l of m.looks.slice(0, 500)) {
      if (!idOk(l?.id) || have.has(l.id)) continue;
      const clean = sanitizeLook({ n: l.name, b: l.blurb, l: l.layers, o: l.overlays, a: l.aspect });
      if (clean) { mine.push({ ...clean, id: l.id }); have.add(l.id); }
    }
    persistLooks(mine);
  }
  if (Array.isArray(m.favs)) persistFavs([...new Set([...loadFavs(), ...m.favs.slice(0, 500).filter(idOk)])]);
}

/**
 * Restores a backup. Every entry is treated as untrusted: paths, ids, extensions and sizes are
 * validated, bytes are sniffed for a real image or video header, and existing ids are left alone.
 * The zip is read piece by piece from the file, never loaded whole.
 */
export async function restoreRoll(file: Blob, onProgress?: (done: number, total: number) => void): Promise<RestoreResult> {
  const entries = await readZip(file);
  if (!entries) return { added: 0, skipped: 0, reason: NOT_OURS };
  const raw = entries.get("pixi.json");
  if (!raw || raw.size > 16 * 1024 * 1024) return { added: 0, skipped: 0, reason: NOT_OURS };
  let m: Partial<Manifest>;
  try { m = JSON.parse(await (await raw.blob("application/json"))!.text()); } catch { return { added: 0, skipped: 0, reason: "That backup is damaged. Try another copy." }; }
  if (m.app !== "pixi" || !Array.isArray(m.items)) return { added: 0, skipped: 0, reason: NOT_OURS };

  let added = 0, skipped = Math.max(0, m.items.length - MAX_ITEMS);
  const list = m.items.slice(0, MAX_ITEMS);
  for (let i = 0; i < list.length; i++) {
    const e = list[i] as Partial<Manifest["items"][number]>;
    const ext = str(e.ext, 5)?.toLowerCase() ?? "";
    const path = str(e.file, 128) ?? "";
    const blob = idOk(e.id) && SAFE_EXT.test(ext) && path.startsWith("shots/") && !path.includes("..") ? await media(entries.get(path), ext) : null;
    if (!idOk(e.id) || !blob) { skipped++; continue; }
    const origPath = str(e.orig, 128) ?? "";
    const orig = origPath.startsWith("shots/") ? (await media(entries.get(origPath), "jpg")) ?? undefined : undefined;
    const kind: RollItem["kind"] = e.kind === "video" ? "video" : "photo";
    const created = typeof e.created === "number" && Number.isFinite(e.created) ? Math.min(Math.max(e.created, 0), Date.now() + 86400000) : Date.now();
    const geo = e.geo && Number.isFinite(e.geo.lat) && Number.isFinite(e.geo.lon) ? { lat: e.geo.lat, lon: e.geo.lon } : undefined;
    const n = await rollImportMany([{
      id: e.id, kind, ext, blob, orig, created, roll: str(e.roll, 64) ?? undefined,
      camera: str(e.camera, 64) ?? undefined, look: str(e.look, 64) ?? undefined, film: str(e.film, 64) ?? undefined, geo, liked: e.liked === true,
    }]);
    added += n;
    skipped += 1 - n;
    onProgress?.(i + 1, list.length);
  }
  restoreExtras(m);
  return { added, skipped };
}
