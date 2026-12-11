import type { LayerSpec } from "@/engine/types";
import { L } from "./helpers";

export interface FilmStock {
  id: string; name: string; maker: string; iso: number; kind: "Colour negative" | "Slide" | "Black & white" | "Cinema" | "Expired" | "Special";
  blurb: string; body: string; label: string; layers: LayerSpec[];
}

// Original film-stock recipes with fictional makers. They replace the camera's colour/grain and keep its lens character.
export const FILMS: FilmStock[] = [
  { id: "fs-gold-200", name: "Gold 200", maker: "Halcyon", iso: 200, kind: "Colour negative", body: "#e0a93a", label: "#ffd75e", blurb: "Warm everyday negative: golden highlights, gentle contrast.",
    layers: [L("halation", {threshold: 0.72, amount: 0.22, radius: 16, tight: 0.6}), L("emulsion", {exposure: 0.12, contrast: 0.95, toe: 0.7, shoulder: 0.8, sat: 1.12, xtalk: 0.06, cross: 0.3, warmth: 0.2, tint: -0.02, hlDesat: 0.25, fade: 0.05, shHue: 205, shAmt: 0.25, hiHue: 45, hiAmt: 0.4}), L("filmGrain", {amount: 0.55, size: 1.2, clump: 0.5, colour: 0.7})] },
  { id: "fs-ultra-400", name: "Ultra 400", maker: "Halcyon", iso: 400, kind: "Colour negative", body: "#2f6f4a", label: "#9be28d", blurb: "Punchy and green-leaning, strong reds, visible grain.",
    layers: [L("halation", {threshold: 0.72, amount: 0.2, radius: 14, tight: 0.6}), L("emulsion", {exposure: 0.05, contrast: 1.12, toe: 0.8, shoulder: 0.85, sat: 1.3, xtalk: -0.08, cross: -0.35, warmth: 0.04, tint: -0.1, hlDesat: 0.2, fade: 0.03, shHue: 170, shAmt: 0.2, hiHue: 60, hiAmt: 0.2}), L("filmGrain", {amount: 0.85, size: 1.4, clump: 0.6, colour: 0.8})] },
  { id: "fs-portrait-160", name: "Portrait 160", maker: "Halcyon", iso: 160, kind: "Colour negative", body: "#d98a9a", label: "#ffd3dc", blurb: "Soft pastel skin, low contrast, fine grain.",
    layers: [L("halation", {threshold: 0.75, amount: 0.18, radius: 18, tight: 0.4, glow: 0.2}), L("emulsion", {exposure: 0.2, contrast: 0.8, toe: 0.65, shoulder: 0.7, sat: 0.92, xtalk: 0.03, cross: 0.15, warmth: 0.1, tint: 0.08, hlDesat: 0.35, fade: 0.1, shHue: 330, shAmt: 0.2, hiHue: 35, hiAmt: 0.3}), L("filmGrain", {amount: 0.32, size: 1.0, clump: 0.4, colour: 0.6})] },
  { id: "fs-slide-100", name: "Slide 100", maker: "Halcyon", iso: 100, kind: "Slide", body: "#b8322e", label: "#ffd0b8", blurb: "Deep saturated slide film with hard contrast and clean blacks.",
    layers: [L("emulsion", {exposure: -0.1, contrast: 1.4, toe: 1.1, shoulder: 1.0, sat: 1.4, xtalk: 0.04, cross: 0.25, warmth: -0.02, hlDesat: 0.1, fade: 0.0, shHue: 230, shAmt: 0.1}), L("filmGrain", {amount: 0.25, size: 0.9, clump: 0.3, colour: 0.6, shadows: 0.3})] },
  { id: "fs-bw-400", name: "Mono 400", maker: "Lumio", iso: 400, kind: "Black & white", body: "#303136", label: "#e6e6e6", blurb: "Classic black and white, rich mids, honest grain.",
    layers: [L("halation", {threshold: 0.8, amount: 0.1, radius: 12, tight: 0.6, green: 0.8, glow: 0.2}), L("emulsion", {exposure: 0.05, contrast: 1.1, toe: 0.75, shoulder: 0.8, mono: -0.3, hlDesat: 0, fade: 0.03}), L("filmGrain", {amount: 0.9, size: 1.5, clump: 0.65, colour: 0.0})] },
  { id: "fs-bw-hicon", name: "Mono Hi-Con", maker: "Kestrel", iso: 800, kind: "Black & white", body: "#111", label: "#ffffff", blurb: "Crushed blacks and blown whites for graphic street shots.",
    layers: [L("emulsion", {exposure: 0.1, contrast: 1.7, toe: 1.2, shoulder: 1.15, mono: -0.5, hlDesat: 0, fade: 0.0}), L("filmGrain", {amount: 1.1, size: 1.7, clump: 0.7, colour: 0.0}), L("vignette", { amount: 0.3 })] },
  { id: "fs-tungsten-800", name: "Tungsten 800T", maker: "Vanta", iso: 800, kind: "Cinema", body: "#2a5a7a", label: "#bfe8ff", blurb: "Cool cyan night film with red halation around lights.",
    layers: [L("halation", {threshold: 0.55, amount: 0.9, radius: 26, tight: 0.35, green: 0.2, glow: 0.25}), L("emulsion", {exposure: 0.0, contrast: 1.05, toe: 0.75, shoulder: 0.8, sat: 1.05, xtalk: 0.05, cross: -0.3, warmth: -0.35, tint: 0.0, hlDesat: 0.3, fade: 0.04, shHue: 205, shAmt: 0.5, hiHue: 25, hiAmt: 0.35}), L("filmGrain", {amount: 0.9, size: 1.5, clump: 0.6, colour: 0.75})] },
  { id: "fs-cine-500", name: "Cine 500", maker: "Vanta", iso: 500, kind: "Cinema", body: "#e07a30", label: "#6fd0d8", blurb: "Teal shadows, orange skin: the movie look.",
    layers: [L("halation", {threshold: 0.7, amount: 0.35, radius: 18, tight: 0.5}), L("emulsion", {exposure: 0.0, contrast: 1.0, toe: 0.72, shoulder: 0.78, sat: 1.05, xtalk: 0.0, cross: 0.2, warmth: 0.05, hlDesat: 0.3, fade: 0.05, shHue: 190, shAmt: 0.6, hiHue: 32, hiAmt: 0.5}), L("filmGrain", {amount: 0.6, size: 1.3, clump: 0.55, colour: 0.7}), L("vignette", { amount: 0.25 })] },
  { id: "fs-fine-100", name: "Fine 100", maker: "Lumio", iso: 100, kind: "Colour negative", body: "#4a78b8", label: "#d7e6ff", blurb: "Neutral, clean and fine grained. The honest one.",
    layers: [L("emulsion", {exposure: 0.08, contrast: 1.0, toe: 0.8, shoulder: 0.85, sat: 1.05, xtalk: 0.0, cross: 0.1, hlDesat: 0.2, fade: 0.02}), L("filmGrain", {amount: 0.25, size: 0.9, clump: 0.35, colour: 0.6})] },
  { id: "fs-expired-98", name: "Expired '98", maker: "Solstice", iso: 400, kind: "Expired", body: "#7a8a4a", label: "#f0e6a0", blurb: "Years past date: green cast, faded blacks, blotchy grain.",
    layers: [L("halation", {threshold: 0.7, amount: 0.25, radius: 16, tight: 0.5}), L("emulsion", {exposure: 0.2, contrast: 0.8, toe: 0.55, shoulder: 0.75, sat: 0.85, xtalk: -0.12, cross: 0.6, warmth: -0.05, tint: -0.3, hlDesat: 0.4, fade: 0.32, shHue: 140, shAmt: 0.5, hiHue: 70, hiAmt: 0.4}), L("filmGrain", {amount: 1.2, size: 1.9, clump: 0.8, colour: 0.9}), L("reelDamage", { dust: 0.5, hairs: 0.1, scratches: 0.15, blotch: 0.5, fps: 0 })] },
  { id: "fs-redscale-200", name: "Redscale 200", maker: "Tamarind", iso: 200, kind: "Special", body: "#b8281c", label: "#ffb15e", blurb: "Flipped film: everything glows red and amber.",
    layers: [L("halation", {threshold: 0.6, amount: 0.7, radius: 22, tight: 0.4, green: 0.35, glow: 0.2}), L("emulsion", { exposure: 0.1, contrast: 1.1, toe: 0.8, shoulder: 0.85, sat: 0.75, warmth: 0.5, tint: 0.1, hlDesat: 0.15, fade: 0.04, shHue: 10, shAmt: 0.6, hiHue: 40, hiAmt: 0.5 }), L("channelMix", { rGain: 1.3, gGain: 0.5, bGain: 0.1 }), L("filmGrain", {amount: 0.7, size: 1.4, clump: 0.6, colour: 0.7})] },
  { id: "fs-aqua-cross", name: "Cross Aqua", maker: "Orbis", iso: 100, kind: "Special", body: "#1f9aa8", label: "#c8fff0", blurb: "Cross-processed slide: cyan shadows, yellow highlights.",
    layers: [L("emulsion", {exposure: 0.0, contrast: 1.35, toe: 1.0, shoulder: 0.95, sat: 1.3, xtalk: 0.15, cross: 0.9, warmth: 0.0, tint: -0.15, hlDesat: 0.1, fade: 0.0, shHue: 175, shAmt: 0.7, hiHue: 60, hiAmt: 0.7}), L("filmGrain", {amount: 0.5, size: 1.2, clump: 0.5, colour: 0.8})] },
  { id: "fs-halation-800", name: "Halation 800", maker: "Vanta", iso: 800, kind: "Cinema", body: "#8a1f2a", label: "#ff9a6a", blurb: "Soft red glow around highlights, moody low light.",
    layers: [L("halation", {threshold: 0.45, amount: 1.4, radius: 34, tight: 0.3, green: 0.25, glow: 0.35}), L("emulsion", {exposure: -0.1, contrast: 1.05, toe: 0.75, shoulder: 0.8, sat: 1.05, cross: 0.1, warmth: 0.12, hlDesat: 0.3, fade: 0.05}), L("filmGrain", {amount: 0.9, size: 1.5, clump: 0.6, colour: 0.75}), L("vignette", { amount: 0.35 })] },
  { id: "fs-sepia", name: "Sepia Print", maker: "Tamarind", iso: 50, kind: "Special", body: "#8a5a2a", label: "#f5deb0", blurb: "Warm toned monochrome print with soft edges.",
    layers: [L("emulsion", {exposure: 0.05, contrast: 1.0, toe: 0.6, shoulder: 0.7, mono: -0.2, hlDesat: 0, fade: 0.12, shHue: 28, shAmt: 0.9, hiHue: 45, hiAmt: 0.9}), L("filmGrain", {amount: 0.5, size: 1.1, clump: 0.5, colour: 0.0}), L("vignette", { amount: 0.45 })] },
];
