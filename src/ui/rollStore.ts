import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { saveToGallery, type SaveResult } from "./native";

export interface RollItem {
  id: string;
  kind: "photo" | "video";
  ext: string;
  blob: Blob;
  /** Small JPEG of the frame, so the grid never has to hold full-size images in memory. */
  thumb?: Blob;
  created: number;
  camera?: string;
  /** The look (filter) that was live when this was shot. */
  look?: string;
  /** The film stock that was loaded, if any. */
  film?: string;
  /** A rough, one-shot fix taken at capture time. Never a map, never sent anywhere. */
  geo?: { lat: number; lon: number };
  /** True once the file has also been written to the phone's gallery. */
  exported?: boolean;
  /** The untouched frame (look and frame off), kept so a photo can be restyled later from the clean picture. */
  orig?: Blob;
  /** The film roll this shot was exposed on, while film-roll mode was on. */
  roll?: string;
  /** Hearted in the viewer. Purely local — nothing is shared by liking a shot. */
  liked?: boolean;
}

/** A deleted shot, kept for a while so one mis-tap is not the end of it. */
export interface TrashItem extends RollItem { binned: number }

interface Schema extends DBSchema {
  roll: { key: string; value: RollItem; indexes: { created: number } };
  trash: { key: string; value: TrashItem; indexes: { binned: number } };
}

/** How long a deleted shot stays recoverable. */
export const TRASH_DAYS = 30;

let dbp: Promise<IDBPDatabase<Schema>> | null = null;
const db = () => (dbp ??= openDB<Schema>("pixi", 2, {
  upgrade(d, from) {
    if (from < 1) d.createObjectStore("roll", { keyPath: "id" }).createIndex("created", "created");
    if (from < 2) d.createObjectStore("trash", { keyPath: "id" }).createIndex("binned", "binned");
  },
}).catch((e) => { dbp = null; throw e; })); // a failed opening is not remembered, so the next try is a real one

/** Builds a small preview so the Roll grid stays light however many shots are stored. */
export async function makeThumb(blob: Blob, max = 320): Promise<Blob | undefined> {
  let bmp: ImageBitmap | undefined;
  try {
    bmp = await createImageBitmap(blob);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    return await new Promise((res) => c.toBlob((b) => res(b ?? undefined), "image/jpeg", 0.75));
  } catch { return undefined; }
  finally { bmp?.close(); }
}

/** The phone's storage would not open or could not be read. The shots may still be there. */
export class RollUnavailable extends Error {
  constructor() { super("Pixi couldn't open your roll. Close the app and open it again."); }
}

/** Every shot, newest first. Throws RollUnavailable rather than pass for an empty roll. */
export async function rollAll(): Promise<RollItem[]> {
  try { return (await (await db()).getAllFromIndex("roll", "created")).reverse(); } catch { throw new RollUnavailable(); }
}

export async function rollGet(id: string): Promise<RollItem | undefined> {
  try { return await (await db()).get("roll", id); } catch { return undefined; }
}

/**
 * Keeps the roll near the person's limit without ever losing a photo. Only shots that are already
 * saved to the phone and not hearted are moved, oldest first, and they go to Recently deleted for
 * thirty days. If nothing qualifies the roll simply grows. Returns the ids that were moved.
 */
async function trim(limit: number): Promise<string[]> {
  const moved: string[] = [];
  try {
    const d = await db();
    const keys = await d.getAllKeysFromIndex("roll", "created");
    let over = keys.length - limit;
    // Look at a bounded stretch of the oldest, so a roll full of unsaved shots does not slow every shutter.
    for (const k of keys.slice(0, Math.max(0, over) + 200)) {
      if (over <= 0) break;
      const cur = await d.get("roll", k);
      if (!cur?.exported || cur.liked) continue;
      const tx = d.transaction(["roll", "trash"], "readwrite");
      await Promise.all([tx.objectStore("trash").put({ ...cur, binned: Date.now() }), tx.objectStore("roll").delete(k), tx.done]);
      moved.push(k);
      over--;
    }
  } catch { /* nothing we can do about a full or blocked store */ }
  return moved;
}

export interface AddResult { stored: boolean; save?: SaveResult; /** Ids moved to Recently deleted to respect the limit. */ trimmed: string[] }

/**
 * Keeps a shot in Pixi and, when the person has asked for it, writes a copy to the phone gallery.
 * The roll is written first, so the shot is safe even if the gallery is slow or the app is closed.
 * Never throws: a full disk must not lose the photo that is already on screen.
 */
export async function rollAdd(item: RollItem, opts: { autoSave: boolean; limit: number; onStored?: () => void }): Promise<AddResult> {
  const thumb = item.thumb ?? (item.kind === "photo" ? await makeThumb(item.blob) : undefined);
  let stored = false;
  try {
    await (await db()).put("roll", { ...item, thumb, exported: false });
    stored = true;
  } catch { /* quota or private mode */ }
  opts.onStored?.();
  let save: SaveResult | undefined;
  if (opts.autoSave) {
    save = await saveToGallery(item.blob, `pixi-${item.created}.${item.ext}`, item.kind);
    if (save.ok && stored) await markExported(item.id);
  }
  const trimmed = stored ? await trim(opts.limit) : [];
  return { stored, save, trimmed };
}

export async function markExported(id: string) {
  try {
    const d = await db();
    const cur = await d.get("roll", id);
    if (cur) await d.put("roll", { ...cur, exported: true });
  } catch { /* ignore */ }
}

export async function rollLike(id: string, liked: boolean): Promise<void> {
  try {
    const d = await db();
    const cur = await d.get("roll", id);
    if (cur) await d.put("roll", { ...cur, liked });
  } catch { /* ignore */ }
}

/** Patches in a location fix that arrived after the shot was already saved. */
export async function rollGeoTag(id: string, geo: { lat: number; lon: number }): Promise<void> {
  try {
    const d = await db();
    const cur = await d.get("roll", id);
    if (cur) await d.put("roll", { ...cur, geo });
  } catch { /* ignore */ }
}

/**
 * Moves a shot to the bin rather than destroying it. Thirty days later it goes for good, which is
 * swept up here rather than on a timer, so closing the app never leaves work half done.
 */
export async function rollDelete(id: string): Promise<void> {
  try {
    const d = await db();
    const cur = await d.get("roll", id);
    if (cur) await d.put("trash", { ...cur, binned: Date.now() });
    await d.delete("roll", id);
    void purgeOldTrash();
  } catch { /* ignore */ }
}

export async function trashAll(): Promise<TrashItem[]> {
  try { return (await (await db()).getAllFromIndex("trash", "binned")).reverse(); } catch { return []; }
}

/** Puts a binned shot back in the roll, where it keeps its original date. */
export async function trashRestore(id: string): Promise<RollItem | undefined> {
  try {
    const d = await db();
    const cur = await d.get("trash", id);
    if (!cur) return undefined;
    // Marked as not yet saved, so the limit cannot send it straight back to the bin.
    const item = { ...cur, exported: false }; delete (item as Partial<typeof cur>).binned;
    await d.put("roll", item);
    await d.delete("trash", id);
    return item;
  } catch { return undefined; }
}

export async function trashDrop(id: string): Promise<void> {
  try { await (await db()).delete("trash", id); } catch { /* ignore */ }
}

export async function trashEmpty(): Promise<void> {
  try { await (await db()).clear("trash"); } catch { /* ignore */ }
}

export async function purgeOldTrash() {
  try {
    const d = await db();
    const cutoff = Date.now() - TRASH_DAYS * 86_400_000;
    const old = await d.getAllKeysFromIndex("trash", "binned", IDBKeyRange.upperBound(cutoff));
    const tx = d.transaction("trash", "readwrite");
    await Promise.all([...old.map((k) => tx.store.delete(k)), tx.done]);
  } catch { /* ignore */ }
}

/** Rough number of bytes the roll is holding, and what Recently deleted holds on top, for Settings. */
export async function rollSize(): Promise<{ count: number; bytes: number; binBytes: number }> {
  const weigh = (i: RollItem) => i.blob.size + (i.thumb?.size ?? 0) + (i.orig?.size ?? 0);
  try {
    const d = await db();
    const all = await d.getAll("roll");
    const bin = await d.getAll("trash");
    return { count: all.length, bytes: all.reduce((n, i) => n + weigh(i), 0), binBytes: bin.reduce((n, i) => n + weigh(i), 0) };
  } catch { return { count: 0, bytes: 0, binBytes: 0 }; }
}

export async function rollClear(): Promise<void> {
  try { const d = await db(); await d.clear("roll"); await d.clear("trash"); } catch { /* ignore */ }
}

/** Adds shots from a backup. Ids already in the roll are left as they are; returns how many landed. */
export async function rollImportMany(items: RollItem[]): Promise<number> {
  let n = 0;
  try {
    const d = await db();
    for (const it of items) {
      if (await d.getKey("roll", it.id)) continue;
      const thumb = it.kind === "photo" ? await makeThumb(it.blob) : undefined;
      await d.put("roll", { ...it, thumb, exported: false });
      n++;
    }
  } catch { /* quota */ }
  return n;
}
