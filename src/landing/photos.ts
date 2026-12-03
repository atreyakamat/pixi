/**
 * The sample photographs shown on the landing page, the live demo and shared profile cards.
 * All nine are from Unsplash (free to use, credit appreciated) and live in /public/photos.
 * Credits are listed on the landing page footer, so keep this list and that section in step.
 */
export interface SamplePhoto { file: string; title: string; by: string; unsplashId: string }

export const PHOTOS: readonly SamplePhoto[] = [
  { file: "tokyo-tower-lights", title: "Tokyo Tower, lit up", by: "Szymon Shields", unsplashId: "bjkwjAhNLqA" },
  { file: "tokyo-tower-glow", title: "Tokyo Tower, amber", by: "Andrew Mascote", unsplashId: "V9nvY1ZyJfA" },
  { file: "night-portrait", title: "Night portrait", by: "Mohsen Ameri", unsplashId: "rHPnlGL5cIQ" },
  { file: "palm-sun-flare", title: "Palm and sun flare", by: "Joyce G", unsplashId: "iZwZZJI1lrk" },
  { file: "palm-tiles", title: "Palms and tiles", by: "Eugene Biliavskyi", unsplashId: "Wjm2C-wijBc" },
  { file: "stone-window-sea", title: "Stone window to the sea", by: "Martin Zenker", unsplashId: "GXIaPPZiDFo" },
  { file: "arch-lake-dusk", title: "Arch over the lake", by: "Milosz Roman", unsplashId: "gJQ8gzJdFC8" },
  { file: "convertible", title: "Golden hour, convertible", by: "Tema Lv", unsplashId: "5-RaKEr2BB0" },
  { file: "car-thumbs-up", title: "Back seat, thumbs up", by: "Kambria Trout", unsplashId: "ZRP05BhLFi4" },
] as const;

export const photoUrl = (i: number) => `/photos/${PHOTOS[i % PHOTOS.length].file}.jpg`;
export const unsplashUrl = (i: number) => `https://unsplash.com/photos/${PHOTOS[i % PHOTOS.length].unsplashId}`;

const blobs = new Map<number, Promise<Blob>>();
/** One download per photo for the whole page, however many sections ask for it. */
export function photoBlob(i: number): Promise<Blob> {
  const k = i % PHOTOS.length;
  let p = blobs.get(k);
  if (!p) {
    p = fetch(photoUrl(k)).then((r) => { if (!r.ok) throw new Error(`photo ${k}: ${r.status}`); return r.blob(); });
    p.catch(() => blobs.delete(k)); // let a later call retry
    blobs.set(k, p);
  }
  return p;
}

/** A photo drawn cover-style into a canvas of the given size, ready to hand to the look engine. */
export async function photoCanvas(i: number, w: number, h: number): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(await photoBlob(i));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const s = Math.max(w / bmp.width, h / bmp.height);
  const dw = bmp.width * s, dh = bmp.height * s;
  c.getContext("2d")!.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh);
  bmp.close();
  return c;
}
