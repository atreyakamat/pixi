import type { LayerSpec, Preset } from "@/engine/types";
import { L } from "./helpers";

/** Families that are meant to look like emulsion: their flat noise becomes density-space film grain,
 *  and bright lights get a touch of halation. Everything else about each look is left as authored. */
const FILMY = new Set(["35mm Scan", "Instant Print", "Toy Lens", "Golden Hour", "Disposable", "Creative"]);

const num = (v: number | undefined, d: number) => (typeof v === "number" ? v : d);

export function modernise(p: Preset): Preset {
  if (!FILMY.has(p.family)) return p;
  if (p.layers.some((l) => l.kind === "filmGrain" || l.kind === "emulsion")) return p;
  let halated = false;
  const layers: LayerSpec[] = [];
  for (const l of p.layers) {
    if (l.kind === "grain") {
      const a = num(l.params?.amount, 0.4);
      layers.push(L("filmGrain", { amount: Math.min(1.4, a * 1.25), size: num(l.params?.size, 1.4), clump: 0.55, colour: Math.min(1, 0.35 + num(l.params?.chroma, 0.3)), fps: 0 }));
    } else if (l.kind === "dust") {
      layers.push(L("reelDamage", { dust: Math.min(1, num(l.params?.density, 0.4)), hairs: 0.2, scratches: num(l.params?.scratches, 0.2), blotch: 0.05, fps: 0 }));
    } else if (l.kind === "bloom" && !halated) {
      halated = true;
      layers.push(L("halation", { threshold: 0.7, amount: Math.min(0.5, 0.15 + num(l.params?.intensity, 0.5) * 0.3), radius: 18, tight: 0.5 }));
      layers.push(l);
    } else layers.push(l);
  }
  return { ...p, layers };
}
