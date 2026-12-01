import { sampleScene } from "./sampleScene";

/**
 * The photograph the app shows before the camera starts and uses for every look thumbnail.
 * It has skin tones, bright sky-white, deep shadow and warm light, so differences between looks show.
 * Photo by Tema Lv on Unsplash. Falls back to the drawn scene if the file cannot be read.
 */
const SAMPLE = "/photos/convertible.jpg";
const cache = new Map<string, Promise<HTMLCanvasElement>>();

export function samplePhoto(w = 1200, h = 1600): Promise<HTMLCanvasElement> {
  const k = `${w}x${h}`;
  let p = cache.get(k);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(SAMPLE);
        if (!res.ok) throw new Error(String(res.status));
        const bmp = await createImageBitmap(await res.blob());
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const s = Math.max(w / bmp.width, h / bmp.height);
        const dw = bmp.width * s, dh = bmp.height * s;
        c.getContext("2d")!.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh);
        bmp.close();
        return c;
      } catch { return sampleScene(w, h); }
    })();
    cache.set(k, p);
  }
  return p;
}
