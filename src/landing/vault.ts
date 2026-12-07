/**
 * The web "vault": optional cloud backup for people using Pixi in a browser. Web build only; the Android app never
 * calls any of this, and nothing happens until someone turns it on.
 *
 * There is no sign-in. The browser makes a random 128-bit vault code, shows it once, and keeps it. The server stores
 * only its SHA-256, so the code is the key: anyone with it can open the vault, and nobody can recover it if it is
 * lost. Five Postgres functions do all the work (see supabase/pixi_vault.sql); the tables are not exposed.
 */
export interface VaultMeta { created?: number; look?: string; camera?: string; film?: string; ext?: string }
export interface VaultItem { id: string; created: string; bytes: number; meta: VaultMeta }
export type PutResult = { ok: true; count: number; bytes: number; dup?: boolean } | { ok: false; error: "bad_code" | "bad_request" | "too_big" | "not_a_photo" | "vault_full" | "busy" | "offline" };

const URL_ = process.env.NEXT_PUBLIC_PIXI_STATS_URL;
const KEY = process.env.NEXT_PUBLIC_PIXI_STATS_KEY;
/** True only on the web build with the Supabase env vars set. Everywhere else the vault does not exist. */
export const vaultAvailable = () => process.env.NEXT_PUBLIC_PIXI_TARGET === "web" && !!URL_ && !!KEY;

const LS = "pixi:vault:v1";
interface Saved { code: string; auto: boolean }
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32: no I, L, O or U to misread

export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
export const prettyCode = (c: string) => normalizeCode(c).replace(/(.{4})/g, "$1-").replace(/-$/, "");

export function newCode(): string {
  const b = crypto.getRandomValues(new Uint8Array(26));
  return Array.from(b, (x) => ALPHABET[x & 31]).join(""); // 26 x 5 bits = 130 bits
}

export function loadVault(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? "null") as Saved | null;
    return v && typeof v.code === "string" && normalizeCode(v.code).length >= 20 ? { code: normalizeCode(v.code), auto: v.auto !== false } : null;
  } catch { return null; }
}
export function saveVault(v: Saved | null) {
  try { if (v) localStorage.setItem(LS, JSON.stringify(v)); else localStorage.removeItem(LS); } catch { /* private mode: it lasts until the tab closes */ }
}

async function rpc<T>(fn: string, body: object): Promise<T | null> {
  if (!vaultAvailable()) return null;
  try {
    const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY!, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch { return null; }
}

const toB64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] ?? "");
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});
export const fromB64 = (s: string, type = "image/jpeg") => {
  const bin = atob(s); const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type });
};

/** Keeps uploads small: a JPEG already under 2.8 MB goes as it is, anything else is redrawn at up to 2400 px. */
export async function shrink(blob: Blob): Promise<Blob | null> {
  if (blob.type === "image/jpeg" && blob.size <= 2_800_000) return blob;
  let bmp: ImageBitmap | undefined;
  try {
    bmp = await createImageBitmap(blob);
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.88, 0.8, 0.7, 0.6]) {
      const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
      if (out && out.size <= 2_800_000) return out;
    }
  } catch { /* undecodable */ } finally { bmp?.close(); }
  return null;
}

export async function vaultPut(code: string, id: string, photo: Blob, meta: VaultMeta): Promise<PutResult> {
  const small = await shrink(photo);
  if (!small) return { ok: false, error: "not_a_photo" };
  const r = await rpc<PutResult>("pixi_vault_put", { secret: code, photo_id: id.slice(0, 64), data_b64: await toB64(small), meta });
  return r ?? { ok: false, error: "offline" };
}
export const vaultList = (code: string) => rpc<VaultItem[]>("pixi_vault_list", { secret: code });
export async function vaultGet(code: string, id: string): Promise<Blob | null> {
  const b64 = await rpc<string | null>("pixi_vault_get", { secret: code, photo_id: id });
  return b64 ? fromB64(b64) : null;
}
export const vaultDelete = (code: string, id: string) => rpc<boolean>("pixi_vault_delete", { secret: code, photo_id: id });
export const vaultDestroy = (code: string) => rpc<boolean>("pixi_vault_destroy", { secret: code });

export const ERR: Record<string, string> = {
  vault_full: "Your vault is full (60 photos or 40 MB). Delete some to make room.",
  busy: "Cloud backup is busy right now. Try again later.",
  offline: "Couldn't reach the cloud. Check your connection.",
  not_a_photo: "That file isn't a photo the cloud can take.",
  too_big: "That photo is too large.",
  bad_code: "That code isn't valid.",
  bad_request: "Something was wrong with that photo.",
};

/** Used by the camera after each shot: backs it up quietly when the vault is on and auto is set. */
export function backupNew(id: string, blob: Blob, meta: VaultMeta) {
  const v = vaultAvailable() ? loadVault() : null;
  if (v?.auto) void vaultPut(v.code, id, blob, meta).catch(() => {});
}
