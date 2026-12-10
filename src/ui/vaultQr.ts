import QRCode from "qrcode";
import jsQR from "jsqr";
import { normalizeCode } from "@/landing/vault";

const PREFIX = "pixi-vault:";

/** The vault code as a QR image (data URL). The code is the key to the vault: treat the picture like the code. */
export const vaultQrUrl = (code: string) => QRCode.toDataURL(PREFIX + normalizeCode(code), { errorCorrectionLevel: "M", margin: 2, width: 480, color: { dark: "#000000", light: "#ffffff" } });

/** Reads a vault code out of a picture of its QR (a screenshot or a photo). Null when there is no readable Pixi vault QR in it. */
export async function readVaultQr(file: Blob): Promise<string | null> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { return null; }
  try {
    for (const max of [1000, 600]) { // a big photo can hide a small QR: try a second size before giving up
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true }); if (!g) return null;
      g.drawImage(bmp, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h);
      const r = jsQR(d.data, w, h, { inversionAttempts: "attemptBoth" });
      if (r?.data.startsWith(PREFIX)) { const code = normalizeCode(r.data.slice(PREFIX.length)); return code.length >= 20 ? code : null; }
    }
    return null;
  } finally { bmp.close(); }
}
