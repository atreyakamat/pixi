/** Decodes a photo and keeps it no larger than `max` on its longest side, so a stack of 12 MP shots
 *  doesn't sit in memory at full size (a 12 MP bitmap is ~48 MB; ten of them sink a budget phone). */
export async function decodeCapped(blob: Blob, max: number): Promise<ImageBitmap> {
  const full = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const long = Math.max(full.width, full.height);
  if (long <= max) return full;
  const k = max / long;
  try {
    const small = await createImageBitmap(full, { resizeWidth: Math.round(full.width * k), resizeHeight: Math.round(full.height * k), resizeQuality: "medium" });
    full.close();
    return small;
  } catch { return full; }
}
