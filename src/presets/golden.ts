import { L, preset, seg7 } from "./helpers";

// Golden Hour: warm, low light on film. Built on the emulsion model (a real film curve, dye
// cross-talk and highlight roll-off) so the warmth sits in the light, not on top of the picture:
// skies stay blue, whites stay cream, skin stays skin. Earlier versions tinted the whole frame
// teal-orange and pasted a sun flare in the same spot on every photo, which read as fake.
const F = "Golden Hour";

export const goldenHour = [
  preset({
    id: "gh-birch-sun",
    name: "Birch Sun",
    family: F,
    blurb: "Low sun through trees: warm highlights, soft glow, gentle green shadows, orange date stamp.",
    layers: [
      L("halation", { threshold: 0.7, amount: 0.3, radius: 20, tight: 0.45, glow: 0.2 }),
      L("emulsion", { exposure: 0.08, contrast: 0.96, toe: 0.7, shoulder: 0.72, sat: 1.06, xtalk: 0.05, cross: 0.18, warmth: 0.26, tint: 0.0, hlDesat: 0.3, fade: 0.06, shHue: 160, shAmt: 0.22, hiHue: 38, hiAmt: 0.55 }),
      L("bloom", { threshold: 0.72, intensity: 0.28, radius: 24, warmth: 0.5 }),
      L("diffuse", { radius: 12, amount: 0.1 }),
      L("vignette", { amount: 0.22, softness: 0.75, warmth: 0.2 }),
      L("filmGrain", { amount: 0.4, size: 1.1, clump: 0.5, colour: 0.5 }),
    ],
    overlays: [seg7("#ff8a24")],
  }),
  preset({
    id: "gh-window-seat",
    name: "Window Seat",
    family: F,
    blurb: "Sun through a window: warm light leak from the edge and a soft haze.",
    layers: [
      L("halation", { threshold: 0.7, amount: 0.25, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: 0.1, contrast: 0.92, toe: 0.68, shoulder: 0.7, sat: 1.0, xtalk: 0.03, cross: 0.1, warmth: 0.14, hlDesat: 0.3, fade: 0.08, shHue: 205, shAmt: 0.15, hiHue: 35, hiAmt: 0.4 }),
      L("lightLeak", { hue: 26, sat: 0.85, intensity: 0.35, x: 1.0, y: 0.45, size: 0.35, streak: 0.5, spread: 0.5, hue2: 22 }),
      L("diffuse", { radius: 18, amount: 0.18 }),
      L("bloom", { threshold: 0.65, intensity: 0.3, radius: 26, warmth: 0.45 }),
      L("vignette", { amount: 0.2, softness: 0.7 }),
      L("filmGrain", { amount: 0.35, size: 1.1, clump: 0.5, colour: 0.5 }),
    ],
  }),
  preset({
    id: "gh-garage-amber",
    name: "Garage Amber",
    family: F,
    blurb: "Cinematic: deep contrast, amber highlights, cool shadows.",
    layers: [
      L("halation", { threshold: 0.68, amount: 0.35, radius: 20, tight: 0.5 }),
      L("emulsion", { exposure: -0.12, contrast: 1.15, toe: 0.85, shoulder: 0.78, sat: 0.95, xtalk: 0.02, cross: 0.2, warmth: 0.14, hlDesat: 0.3, fade: 0.03, shHue: 195, shAmt: 0.4, hiHue: 34, hiAmt: 0.45 }),
      L("bloom", { threshold: 0.7, intensity: 0.3, radius: 24, warmth: 0.6 }),
      L("vignette", { amount: 0.35, softness: 0.8, warmth: 0.15 }),
      L("filmGrain", { amount: 0.45, size: 1.2, clump: 0.55, colour: 0.5 }),
    ],
  }),
  preset({
    id: "gh-kitchen-glow",
    name: "Kitchen Glow",
    family: F,
    blurb: "Late light on a wall: warm yellow highlights, soft and a little hazy.",
    layers: [
      L("halation", { threshold: 0.68, amount: 0.3, radius: 22, tight: 0.4, glow: 0.25 }),
      L("emulsion", { exposure: 0.12, contrast: 0.9, toe: 0.66, shoulder: 0.68, sat: 1.08, xtalk: 0.06, cross: 0.2, warmth: 0.26, tint: 0.03, hlDesat: 0.25, fade: 0.08, shHue: 25, shAmt: 0.2, hiHue: 46, hiAmt: 0.5 }),
      L("diffuse", { radius: 20, amount: 0.22 }),
      L("bloom", { threshold: 0.65, intensity: 0.35, radius: 30, warmth: 0.55 }),
      L("vignette", { amount: 0.22, warmth: 0.3 }),
      L("filmGrain", { amount: 0.35, size: 1.1, clump: 0.5, colour: 0.5 }),
    ],
  }),
  preset({
    id: "gh-dusk-room",
    name: "Dusk Room",
    family: F,
    blurb: "Brown-orange interior light with a faint green in the shadows.",
    layers: [
      L("halation", { threshold: 0.68, amount: 0.3, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: -0.1, contrast: 1.05, toe: 0.78, shoulder: 0.75, sat: 0.92, xtalk: 0.04, cross: 0.25, warmth: 0.2, tint: -0.02, hlDesat: 0.3, fade: 0.06, shHue: 150, shAmt: 0.3, hiHue: 28, hiAmt: 0.45 }),
      L("bloom", { threshold: 0.7, intensity: 0.25, radius: 20, warmth: 0.6 }),
      L("vignette", { amount: 0.32 }),
      L("filmGrain", { amount: 0.55, size: 1.3, clump: 0.6, colour: 0.55 }),
    ],
  }),
  preset({
    id: "gh-low-sun-grass",
    name: "Low Sun Grass",
    family: F,
    blurb: "Backlit grass: greens lean yellow, warm glow and a faint flare from below.",
    layers: [
      L("halation", { threshold: 0.66, amount: 0.35, radius: 22, tight: 0.45, glow: 0.25 }),
      L("emulsion", { exposure: 0.08, contrast: 1.0, toe: 0.72, shoulder: 0.72, sat: 1.12, xtalk: 0.12, cross: 0.15, warmth: 0.15, tint: 0.04, hlDesat: 0.25, fade: 0.05, shHue: 130, shAmt: 0.2, hiHue: 52, hiAmt: 0.45 }),
      L("bloom", { threshold: 0.68, intensity: 0.32, radius: 28, warmth: 0.35 }),
      L("flare", { x: 0.5, y: 0.95, intensity: 0.22, hue: 45, size: 0.35, streakLen: 0.5, angle: 90, ghosts: 0.12 }),
      L("vignette", { amount: 0.22 }),
      L("filmGrain", { amount: 0.4, size: 1.1, clump: 0.5, colour: 0.5 }),
    ],
  }),
  preset({
    id: "gh-milk-haze",
    name: "Milk Haze",
    family: F,
    blurb: "Very soft and low contrast, pastel peach with lifted blacks.",
    layers: [
      L("halation", { threshold: 0.65, amount: 0.25, radius: 24, tight: 0.35, glow: 0.3 }),
      L("emulsion", { exposure: 0.18, contrast: 0.78, toe: 0.55, shoulder: 0.6, sat: 0.88, xtalk: 0.02, cross: 0.1, warmth: 0.12, tint: 0.02, hlDesat: 0.35, fade: 0.2, shHue: 20, shAmt: 0.15, hiHue: 35, hiAmt: 0.35 }),
      L("diffuse", { radius: 24, amount: 0.38 }),
      L("bloom", { threshold: 0.6, intensity: 0.35, radius: 32, warmth: 0.35 }),
      L("filmGrain", { amount: 0.3, size: 1.0, clump: 0.45, colour: 0.45 }),
    ],
  }),
  preset({
    id: "gh-ember",
    name: "Ember",
    family: F,
    blurb: "Deep red-orange, dark edges, hot glow around the lights.",
    layers: [
      L("halation", { threshold: 0.6, amount: 0.6, radius: 24, tight: 0.4, green: 0.15, glow: 0.2 }),
      L("emulsion", { exposure: -0.2, contrast: 1.15, toe: 0.85, shoulder: 0.75, sat: 1.05, xtalk: 0.03, cross: 0.35, warmth: 0.38, tint: -0.04, hlDesat: 0.25, fade: 0.03, shHue: 10, shAmt: 0.3, hiHue: 22, hiAmt: 0.55 }),
      L("bloom", { threshold: 0.62, intensity: 0.5, radius: 26, warmth: 0.85 }),
      L("vignette", { amount: 0.5, softness: 0.8, warmth: 0.5 }),
      L("filmGrain", { amount: 0.55, size: 1.3, clump: 0.6, colour: 0.5 }),
    ],
  }),
  preset({
    id: "gh-honey-hour",
    name: "Honey Hour",
    family: F,
    blurb: "Portrait-friendly honey tones. Skin stays natural.",
    layers: [
      L("halation", { threshold: 0.72, amount: 0.22, radius: 18, tight: 0.5, glow: 0.2 }),
      L("emulsion", { exposure: 0.15, contrast: 0.9, toe: 0.7, shoulder: 0.7, sat: 1.0, xtalk: 0.03, cross: 0.12, warmth: 0.18, tint: -0.04, hlDesat: 0.35, fade: 0.08, shHue: 30, shAmt: 0.15, hiHue: 42, hiAmt: 0.45 }),
      L("diffuse", { radius: 14, amount: 0.15 }),
      L("bloom", { threshold: 0.7, intensity: 0.25, radius: 22, warmth: 0.45 }),
      L("vignette", { amount: 0.1 }),
      L("filmGrain", { amount: 0.3, size: 1.0, clump: 0.45, colour: 0.5 }),
    ],
  }),
  preset({
    id: "gh-late-teal",
    name: "Late Teal",
    family: F,
    blurb: "Warm highlights against cool teal shadows.",
    layers: [
      L("halation", { threshold: 0.7, amount: 0.3, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: -0.05, contrast: 1.1, toe: 0.82, shoulder: 0.78, sat: 1.02, xtalk: 0.0, cross: 0.2, warmth: 0.06, hlDesat: 0.3, fade: 0.04, shHue: 188, shAmt: 0.55, hiHue: 32, hiAmt: 0.45 }),
      L("bloom", { threshold: 0.72, intensity: 0.25, radius: 20, warmth: 0.5 }),
      L("vignette", { amount: 0.3 }),
      L("filmGrain", { amount: 0.4, size: 1.1, clump: 0.5, colour: 0.5 }),
    ],
  }),
];
