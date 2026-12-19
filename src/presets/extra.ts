import { L, osd, preset, seg7 } from "./helpers";

// Second wave of cameras. Original recipes with fictional makers. Camcorders are built from tape artefacts
// (interlace, chroma bleed, over-sharpening); film cameras use the emulsion / halation / grain engine.

export const camcorders = [
  preset({
    id: "dv-hi8-holiday", name: "Hi8 Holiday", family: "Hi8 & DV", aspect: 4 / 3,
    blurb: "Soft, warm 8mm-tape holiday video: bleeding reds, gentle noise, REC and date.",
    layers: [
      L("grade", { exposure: 0.08, contrast: 0.05, saturation: 0.25, temperature: 0.3, tint: -0.05, fade: 0.12 }),
      L("channelMix", { rGain: 1.06, bGain: 0.92 }),
      L("blur", { radius: 1.6 }),
      L("scanlines", { lines: 400, intensity: 0.13, bleed: 0.75, glitch: 0.15, roll: 0.15 }),
      L("lofi", { pixel: 1.7, noise: 0.28, chromaNoise: 0.35, blocks: 0.1, sharpen: 0.3 }),
      L("bloom", { threshold: 0.62, intensity: 0.6, radius: 16, warmth: 0.5 }),
      L("vignette", { amount: 0.3 }),
    ],
    overlays: [osd("#ffffff", [{ text: "● REC", x: 0.07, y: 0.07 }, { text: "hh:mm AMPM", x: 0.07, y: 0.92 }, { text: "MM.DD.YYYY", x: 0.07, y: 0.955 }], 0.034)],
  }),
  preset({
    id: "dv-mini-03", name: "MiniDV '03", family: "Hi8 & DV", aspect: 4 / 3,
    blurb: "Crisp-but-digital DV: cool whites, edge halos, interlace combing and a timecode.",
    layers: [
      L("grade", { exposure: 0.12, contrast: 0.22, saturation: 0.1, temperature: -0.12, tint: 0.04 }),
      L("lofi", { pixel: 1.3, noise: 0.18, chromaNoise: 0.25, blocks: 0.25, sharpen: 0.6 }),
      L("scanlines", { lines: 480, intensity: 0.12, bleed: 0.2 }),
      L("chromatic", { amount: 0.2, lateral: 1 }),
      L("bloom", { threshold: 0.72, intensity: 0.4, radius: 12 }),
    ],
    overlays: [osd("#ffffff", [{ text: "● REC", x: 0.07, y: 0.07 }, { text: "SP  0:mm:ss", x: 0.93, y: 0.07, align: "right" }, { text: "MM.DD.YYYY", x: 0.93, y: 0.955, align: "right" }], 0.032)],
  }),
  preset({
    id: "dv-vhsc-summer", name: "VHS-C Summer", family: "Hi8 & DV", aspect: 4 / 3,
    blurb: "Compact-tape summer: oversaturated, tracking wobble, tape dropouts.",
    layers: [
      L("grade", { exposure: 0.05, contrast: 0.2, saturation: 0.5, temperature: 0.35, tint: -0.08, fade: 0.05 }),
      L("scanlines", { lines: 380, intensity: 0.26, glitch: 0.8, bleed: 0.8, roll: 0.35 }),
      L("lofi", { pixel: 2.0, noise: 0.35, chromaNoise: 0.45, blocks: 0.2, sharpen: 0.3 }),
      L("chromatic", { amount: 0.4, lateral: 1 }),
      L("bloom", { threshold: 0.55, intensity: 0.7, radius: 18, warmth: 0.6 }),
    ],
    overlays: [osd("#ffffff", [{ text: "PLAY ▶", x: 0.07, y: 0.07 }, { text: "MM.DD.YY", x: 0.07, y: 0.955 }], 0.036)],
  }),
  preset({
    id: "dv-beta-news", name: "Betacam News", family: "Hi8 & DV", aspect: 16 / 9,
    blurb: "Broadcast-clean 90s news camera: neutral colour, firm contrast, tiny halos.",
    layers: [
      L("grade", { exposure: 0.05, contrast: 0.28, saturation: 0.05, temperature: -0.04 }),
      L("lofi", { pixel: 1.2, noise: 0.1, chromaNoise: 0.15, blocks: 0.1, sharpen: 0.45 }),
      L("scanlines", { lines: 500, intensity: 0.1, bleed: 0.15 }),
      L("vignette", { amount: 0.18 }),
    ],
    overlays: [osd("#ff3b30", [{ text: "● LIVE", x: 0.07, y: 0.07 }], 0.04), osd("#ffffff", [{ text: "hh:mm:ss", x: 0.93, y: 0.07, align: "right" }], 0.032)],
  }),
  preset({
    id: "dv-night-ir", name: "Night Shot IR", family: "Hi8 & DV", aspect: 4 / 3,
    blurb: "Infrared night mode: green phosphor monochrome, glowing eyes, heavy noise.",
    layers: [
      L("grade", { exposure: 0.5, contrast: 0.35, saturation: -1 }),
      L("splitTone", { shadowHue: 125, shadowAmt: 0.9, highHue: 110, highAmt: 0.8 }),
      L("lofi", { pixel: 1.6, noise: 0.85, chromaNoise: 0.0, blocks: 0.2, sharpen: 0.4 }),
      L("scanlines", { lines: 420, intensity: 0.2, bleed: 0.3 }),
      L("bloom", { threshold: 0.5, intensity: 0.9, radius: 20 }),
      L("vignette", { amount: 0.55 }),
    ],
    overlays: [osd("#9dff9d", [{ text: "NIGHT SHOT", x: 0.07, y: 0.07 }, { text: "● REC", x: 0.93, y: 0.07, align: "right" }, { text: "hh:mm:ss", x: 0.07, y: 0.955 }], 0.034)],
  }),
  preset({
    id: "dv-d8-wedding", name: "Digital8 Wedding", family: "Hi8 & DV", aspect: 4 / 3,
    blurb: "Soft, blooming wedding video: creamy highlights, pale skin, an orange date.",
    layers: [
      L("grade", { exposure: 0.2, contrast: -0.05, saturation: 0.05, temperature: 0.08, fade: 0.1, skinProtect: 0.6 }),
      L("diffuse", { radius: 9, amount: 0.4 }),
      L("bloom", { threshold: 0.55, intensity: 0.9, radius: 24, warmth: 0.2 }),
      L("lofi", { pixel: 1.4, noise: 0.14, chromaNoise: 0.2, blocks: 0.15, sharpen: 0.25 }),
      L("scanlines", { lines: 450, intensity: 0.1, bleed: 0.3 }),
    ],
    overlays: [seg7("#ff9a2e", 0.93, 0.93, 0.03, "'YY MM DD")],
  }),
  preset({
    id: "dv-lowlight", name: "Low-Light Handy", family: "Hi8 & DV", aspect: 4 / 3,
    blurb: "Gain turned up in a dim room: blue shadows, crawling noise, smeared lights.",
    layers: [
      L("grade", { exposure: 0.35, contrast: 0.1, saturation: -0.15, temperature: -0.2 }),
      L("splitTone", { shadowHue: 220, shadowAmt: 0.45, highHue: 45, highAmt: 0.2 }),
      L("lofi", { pixel: 1.8, noise: 0.8, chromaNoise: 0.7, blocks: 0.3, sharpen: 0.2 }),
      L("blur", { radius: 1.8 }),
      L("bloom", { threshold: 0.5, intensity: 1.0, radius: 26, warmth: 0.3 }),
      L("scanlines", { lines: 400, intensity: 0.18, bleed: 0.5 }),
    ],
    overlays: [osd("#ffffff", [{ text: "● REC", x: 0.07, y: 0.07 }, { text: "LOW LUX", x: 0.93, y: 0.07, align: "right" }], 0.032)],
  }),
];

export const cine16 = [
  preset({
    id: "c16-doc", name: "16mm Documentary", family: "16mm Cine", aspect: 4 / 3,
    blurb: "Handheld 16mm doc: neutral-cool, visible grain, light gate weave and the odd hair.",
    layers: [
      L("gate", { weave: 0.3, flicker: 0.2, hotspot: 0.25, corner: 0.2, soft: 0.25, fps: 24 }),
      L("halation", { threshold: 0.7, amount: 0.3, radius: 16, tight: 0.55, green: 0.25, glow: 0.15 }),
      L("emulsion", { exposure: 0.02, contrast: 1.08, toe: 0.72, shoulder: 0.8, sat: 0.9, xtalk: 0.04, cross: 0.1, warmth: -0.05, hlDesat: 0.3, fade: 0.06, shHue: 205, shAmt: 0.3, hiHue: 45, hiAmt: 0.25 }),
      L("filmGrain", { amount: 0.9, size: 1.5, clump: 0.65, colour: 0.7, fps: 24 }),
      L("reelDamage", { dust: 0.35, hairs: 0.2, scratches: 0.25, blotch: 0.05, fps: 12 }),
    ],
  }),
  preset({
    id: "c16-reversal", name: "16mm Reversal", family: "16mm Cine", aspect: 4 / 3,
    blurb: "Saturated reversal stock: deep colour, hard contrast, dense blacks, coarse grain.",
    layers: [
      L("gate", { weave: 0.35, flicker: 0.25, hotspot: 0.35, corner: 0.25, soft: 0.3, fps: 24 }),
      L("halation", { threshold: 0.78, amount: 0.2, radius: 14, tight: 0.6, green: 0.3, glow: 0.1 }),
      L("emulsion", { exposure: -0.05, contrast: 1.22, toe: 0.88, shoulder: 0.9, sat: 1.4, xtalk: 0.05, cross: 0.2, warmth: 0.05, hlDesat: 0.15, fade: 0.03, shHue: 235, shAmt: 0.15, hiHue: 40, hiAmt: 0.2 }),
      L("filmGrain", { amount: 0.8, size: 1.4, clump: 0.6, colour: 0.8, fps: 24 }),
      L("reelDamage", { dust: 0.4, hairs: 0.2, scratches: 0.3, blotch: 0.05, fps: 12 }),
    ],
  }),
  preset({
    id: "c16-bw", name: "16mm B&W Newsreel", family: "16mm Cine", aspect: 4 / 3,
    blurb: "Black-and-white newsreel: red-filter skies, contrasty, flickering and scratched.",
    layers: [
      L("gate", { weave: 0.5, flicker: 0.5, hotspot: 0.45, corner: 0.35, soft: 0.4, fps: 18 }),
      L("emulsion", { exposure: 0.0, contrast: 1.2, toe: 0.8, shoulder: 0.8, mono: -0.4, hlDesat: 0, fade: 0.06 }),
      L("filmGrain", { amount: 1.1, size: 1.7, clump: 0.7, colour: 0, fps: 18 }),
      L("reelDamage", { dust: 0.6, hairs: 0.35, scratches: 0.7, blotch: 0.15, fps: 12 }),
      L("vignette", { amount: 0.4 }),
    ],
  }),
  preset({
    id: "c16-tungsten", name: "16mm Tungsten Night", family: "16mm Cine", aspect: 4 / 3,
    blurb: "Pushed tungsten stock: teal night, orange practicals, heavy halation and grain.",
    layers: [
      L("gate", { weave: 0.3, flicker: 0.3, hotspot: 0.35, corner: 0.25, soft: 0.3, fps: 24 }),
      L("halation", { threshold: 0.48, amount: 1.0, radius: 28, tight: 0.35, green: 0.3, glow: 0.25 }),
      L("emulsion", { exposure: -0.15, contrast: 1.15, toe: 0.72, shoulder: 0.82, sat: 1.05, xtalk: 0.04, cross: -0.25, warmth: -0.2, hlDesat: 0.3, fade: 0.06, shHue: 195, shAmt: 0.55, hiHue: 35, hiAmt: 0.4 }),
      L("filmGrain", { amount: 1.3, size: 1.9, clump: 0.8, colour: 0.75, fps: 24 }),
      L("reelDamage", { dust: 0.3, hairs: 0.15, scratches: 0.2, blotch: 0.05, fps: 12 }),
    ],
  }),
];

export const super8More = [
  preset({
    id: "s8-chrome", name: "Super 8 Chrome", family: "Super 8", aspect: 4 / 3,
    blurb: "Rich reversal home movie: deep reds and blues, warm whites, thick grain.",
    layers: [
      L("gate", { weave: 0.5, flicker: 0.4, hotspot: 0.45, corner: 0.5, soft: 0.45, fps: 18 }),
      L("halation", { threshold: 0.7, amount: 0.4, radius: 18, tight: 0.5, green: 0.3, glow: 0.2 }),
      L("emulsion", { exposure: 0.0, contrast: 1.17, toe: 0.78, shoulder: 0.85, sat: 1.45, xtalk: 0.06, cross: 0.25, warmth: 0.18, hlDesat: 0.15, fade: 0.07, shHue: 230, shAmt: 0.2, hiHue: 40, hiAmt: 0.3 }),
      L("filmGrain", { amount: 1.2, size: 1.8, clump: 0.75, colour: 0.75, fps: 18 }),
      L("reelDamage", { dust: 0.5, hairs: 0.3, scratches: 0.4, blotch: 0.1, fps: 12 }),
    ],
  }),
  preset({
    id: "s8-bw", name: "Super 8 B&W", family: "Super 8", aspect: 4 / 3,
    blurb: "Silent-era feel in black and white: soft, flickery, gate hotspot, dust storm.",
    layers: [
      L("gate", { weave: 0.6, flicker: 0.55, hotspot: 0.55, corner: 0.55, soft: 0.5, fps: 16 }),
      L("emulsion", { exposure: 0.1, contrast: 1.1, toe: 0.7, shoulder: 0.75, mono: -0.15, hlDesat: 0, fade: 0.1 }),
      L("filmGrain", { amount: 1.3, size: 2.0, clump: 0.8, colour: 0, fps: 16 }),
      L("reelDamage", { dust: 0.8, hairs: 0.4, scratches: 0.6, blotch: 0.25, fps: 12 }),
    ],
  }),
];

export const mediumFormat = [
  preset({
    id: "mf-portrait", name: "6x6 Portrait", family: "Medium Format", aspect: 1,
    blurb: "Big-negative portrait stock: creamy skin, pastel colour, very fine grain.",
    layers: [
      L("halation", { threshold: 0.78, amount: 0.15, radius: 14, tight: 0.6, green: 0.3, glow: 0.1 }),
      L("emulsion", { exposure: 0.15, contrast: 0.88, toe: 0.62, shoulder: 0.7, sat: 0.92, xtalk: 0.02, cross: 0.15, warmth: 0.1, tint: 0.03, hlDesat: 0.3, fade: 0.07, shHue: 330, shAmt: 0.15, hiHue: 40, hiAmt: 0.3 }),
      L("filmGrain", { amount: 0.22, size: 0.9, clump: 0.3, colour: 0.5 }),
      L("vignette", { amount: 0.12 }),
    ],
  }),
  preset({
    id: "mf-slide", name: "6x6 Slide", family: "Medium Format", aspect: 1,
    blurb: "Rich medium-format transparency: razor detail, saturated, punchy blacks.",
    layers: [
      L("emulsion", { exposure: -0.05, contrast: 1.3, toe: 1.0, shoulder: 0.9, sat: 1.35, xtalk: 0.03, cross: 0.2, warmth: 0.0, hlDesat: 0.1, fade: 0.0, shHue: 235, shAmt: 0.1 }),
      L("filmGrain", { amount: 0.15, size: 0.8, clump: 0.2, colour: 0.5 }),
    ],
    overlays: [{ kind: "frame", style: "film", color: "#0a0a0a" }],
  }),
  preset({
    id: "mf-mono", name: "6x7 Mono", family: "Medium Format", aspect: 1,
    blurb: "Gallery black and white: wide tonal range, silky highlights, almost no grain.",
    layers: [
      L("emulsion", { exposure: 0.05, contrast: 1.12, toe: 0.7, shoulder: 0.65, mono: -0.25, hlDesat: 0, fade: 0.03 }),
      L("filmGrain", { amount: 0.2, size: 0.9, clump: 0.3, colour: 0 }),
      L("vignette", { amount: 0.2 }),
    ],
  }),
];

export const rangefinder = [
  preset({
    id: "rf-street-bw", name: "Street 400", family: "Rangefinder", aspect: 3 / 2,
    blurb: "Pushed street black and white: hard contrast, deep shadows, real grain.",
    layers: [
      L("halation", { threshold: 0.8, amount: 0.12, radius: 12, tight: 0.6, green: 0.8, glow: 0.2 }),
      L("emulsion", { exposure: -0.05, contrast: 1.3, toe: 0.95, shoulder: 0.85, mono: -0.35, hlDesat: 0, fade: 0.02 }),
      L("filmGrain", { amount: 1.0, size: 1.6, clump: 0.7, colour: 0 }),
      L("vignette", { amount: 0.35 }),
    ],
  }),
  preset({
    id: "rf-colour", name: "Rangefinder Colour", family: "Rangefinder", aspect: 3 / 2,
    blurb: "Everyday 35mm colour negative: warm mids, natural skin, a little halation.",
    layers: [
      L("halation", { threshold: 0.72, amount: 0.25, radius: 16, tight: 0.55 }),
      L("emulsion", { exposure: 0.08, contrast: 1.0, toe: 0.72, shoulder: 0.8, sat: 1.1, xtalk: 0.05, cross: 0.25, warmth: 0.15, tint: -0.02, hlDesat: 0.25, fade: 0.05, shHue: 200, shAmt: 0.25, hiHue: 42, hiAmt: 0.35 }),
      L("filmGrain", { amount: 0.5, size: 1.2, clump: 0.5, colour: 0.7 }),
      L("vignette", { amount: 0.22 }),
    ],
  }),
  preset({
    id: "rf-half-frame", name: "Half-Frame", family: "Rangefinder", aspect: 3 / 4,
    blurb: "Half-frame vertical shots: soft corners, visible grain, faded warm colour.",
    layers: [
      L("emulsion", { exposure: 0.1, contrast: 0.95, toe: 0.65, shoulder: 0.75, sat: 1.0, xtalk: 0.04, cross: 0.3, warmth: 0.18, hlDesat: 0.3, fade: 0.12, shHue: 195, shAmt: 0.3, hiHue: 45, hiAmt: 0.35 }),
      L("filmGrain", { amount: 0.75, size: 1.5, clump: 0.6, colour: 0.7 }),
      L("blur", { radius: 1.2 }),
      L("vignette", { amount: 0.4, softness: 0.7 }),
      L("dust", { density: 0.4, scratches: 0.2 }),
    ],
  }),
];

export const ccd = [
  preset({
    id: "ccd-silver-04", name: "CCD Silver '04", family: "CCD Compact",
    blurb: "Early point-and-shoot: cool cast, edge over-sharpening, clipped highlights.",
    layers: [
      L("grade", { exposure: 0.15, contrast: 0.28, saturation: 0.05, temperature: -0.2, tint: 0.04 }),
      L("lofi", { pixel: 1.2, noise: 0.15, chromaNoise: 0.2, blocks: 0.35, sharpen: 0.7 }),
      L("bloom", { threshold: 0.78, intensity: 0.45, radius: 12, warmth: -0.1 }),
      L("chromatic", { amount: 0.25, lateral: 1 }),
      L("vignette", { amount: 0.15 }),
    ],
    overlays: [seg7("#ff9a2e", 0.94, 0.94, 0.028)],
  }),
  preset({
    id: "ccd-warm-flash", name: "CCD Flash Night", family: "CCD Compact",
    blurb: "Direct flash in a dark room: white faces, black background, red-eye warmth.",
    layers: [
      L("flash", { intensity: 0.85, falloff: 0.8, hue: 40, y: 0.5, blow: 0.5 }),
      L("grade", { exposure: -0.15, contrast: 0.3, saturation: 0.05, temperature: 0.15, shadows: -0.1, skinProtect: 0.5 }),
      L("lofi", { pixel: 1.3, noise: 0.35, chromaNoise: 0.3, blocks: 0.3, sharpen: 0.5 }),
      L("vignette", { amount: 0.3 }),
    ],
    overlays: [seg7("#ff9a2e", 0.94, 0.94, 0.028)],
  }),
  preset({
    id: "ccd-slow-sync", name: "CCD Slow Sync", family: "CCD Compact",
    blurb: "Night street with flash: sharp subject, smeared neon trails behind.",
    layers: [
      L("blur", { radius: 4 }),
      L("flash", { intensity: 0.5, falloff: 0.65, hue: 35, y: 0.55, blow: 0.2 }),
      L("grade", { exposure: 0.05, contrast: 0.2, saturation: 0.3, temperature: -0.05, tint: 0.1 }),
      L("bloom", { threshold: 0.5, intensity: 1.1, radius: 28, warmth: 0.3 }),
      L("lofi", { pixel: 1.3, noise: 0.3, chromaNoise: 0.35, blocks: 0.25, sharpen: 0.3 }),
    ],
    overlays: [seg7("#ff9a2e", 0.94, 0.94, 0.028)],
  }),
  preset({
    id: "ccd-zoom-haze", name: "CCD Zoom Haze", family: "CCD Compact",
    blurb: "Cheap long zoom on a bright day: low contrast haze, soft corners, purple fringes.",
    layers: [
      L("grade", { exposure: 0.2, contrast: -0.1, saturation: 0.1, temperature: 0.05, fade: 0.18 }),
      L("diffuse", { radius: 7, amount: 0.35 }),
      L("chromatic", { amount: 0.5, lateral: 1 }),
      L("lofi", { pixel: 1.2, noise: 0.15, blocks: 0.3, sharpen: 0.4 }),
      L("vignette", { amount: 0.3, softness: 0.7 }),
    ],
  }),
];

export const lensLab = [
  preset({
    id: "ll-pinhole", name: "Pinhole", family: "Lens Lab", aspect: 1,
    blurb: "No lens at all: everything soft, deep vignette, long-exposure grain and light leaks.",
    layers: [
      L("blur", { radius: 5 }),
      L("emulsion", { exposure: 0.1, contrast: 0.95, toe: 0.65, shoulder: 0.75, sat: 0.85, warmth: 0.15, fade: 0.1, hlDesat: 0.3 }),
      L("filmGrain", { amount: 0.8, size: 1.6, clump: 0.6, colour: 0.6 }),
      L("vignette", { amount: 0.75, softness: 0.6, roundness: 0.9 }),
      L("lightLeak", { hue: 18, intensity: 0.3, x: 0.05, y: 0.5 }),
    ],
  }),
  preset({
    id: "ll-anamorphic", name: "Anamorphic Streak", family: "Lens Lab", aspect: 16 / 9,
    blurb: "Cinema anamorphic: horizontal blue streaks off lights, teal and orange, oval glow.",
    layers: [
      L("halation", { threshold: 0.6, amount: 0.5, radius: 22, tight: 0.4, green: 0.25, glow: 0.2 }),
      L("emulsion", { exposure: -0.03, contrast: 1.15, toe: 0.78, shoulder: 0.85, sat: 1.05, cross: 0.1, warmth: 0.02, hlDesat: 0.3, shHue: 195, shAmt: 0.4, hiHue: 35, hiAmt: 0.3 }),
      L("flare", { x: 0.6, y: 0.35, intensity: 0.6, hue: 215, ghosts: 0.2, streakLen: 1.0, angle: 0 }),
      L("filmGrain", { amount: 0.45, size: 1.2, clump: 0.5, colour: 0.6 }),
      L("vignette", { amount: 0.25 }),
    ],
  }),
  preset({
    id: "ll-soft-glow", name: "Soft Focus Glow", family: "Lens Lab",
    blurb: "Vintage soft-focus filter: dreamy glow on highlights, sharp core, pale colour.",
    layers: [
      L("diffuse", { radius: 14, amount: 0.5 }),
      L("bloom", { threshold: 0.5, intensity: 0.9, radius: 24, warmth: 0.25 }),
      L("emulsion", { exposure: 0.15, contrast: 0.88, toe: 0.62, shoulder: 0.7, sat: 0.95, warmth: 0.1, fade: 0.1, hlDesat: 0.3 }),
      L("filmGrain", { amount: 0.3, size: 1.0, clump: 0.4, colour: 0.5 }),
    ],
  }),
];

export const instantMore = [
  preset({
    id: "ip-square-cool", name: "Square Instant Cool", family: "Instant Print", aspect: 1,
    blurb: "Cool, slightly green square instant: faded blacks, soft edges, milky highlights.",
    layers: [
      L("emulsion", { exposure: 0.15, contrast: 0.92, toe: 0.6, shoulder: 0.65, sat: 0.95, xtalk: -0.05, cross: -0.15, warmth: -0.12, tint: -0.1, hlDesat: 0.35, fade: 0.16, shHue: 185, shAmt: 0.3, hiHue: 70, hiAmt: 0.2 }),
      L("filmGrain", { amount: 0.3, size: 1.0, clump: 0.4, colour: 0.5 }),
      L("diffuse", { radius: 5, amount: 0.25 }),
      L("vignette", { amount: 0.2 }),
    ],
    overlays: [{ kind: "frame", style: "polaroid", color: "#f4f1ea" }],
  }),
  preset({
    id: "ip-wide-warm", name: "Wide Instant Warm", family: "Instant Print", aspect: 3 / 2,
    blurb: "Warm wide-format instant: peachy skin, golden highlights, slight blue shadows.",
    layers: [
      L("emulsion", { exposure: 0.1, contrast: 1.0, toe: 0.68, shoulder: 0.72, sat: 1.05, xtalk: 0.05, cross: 0.3, warmth: 0.25, tint: 0.03, hlDesat: 0.3, fade: 0.1, shHue: 215, shAmt: 0.25, hiHue: 38, hiAmt: 0.4 }),
      L("filmGrain", { amount: 0.28, size: 1.0, clump: 0.4, colour: 0.5 }),
      L("vignette", { amount: 0.25 }),
    ],
    overlays: [{ kind: "frame", style: "thin", color: "#f1ece0" }],
  }),
];

export const cinema = [
  preset({
    id: "cn-500t", name: "Cine 500T", family: "Cinema", aspect: 16 / 9,
    blurb: "Tungsten cinema negative: teal shadows, warm practicals, soft halation. The night-scene look.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.55, amount: 0.7, radius: 24, tight: 0.4, green: 0.25, glow: 0.2 }),
      L("emulsion", { exposure: -0.05, contrast: 1.12, toe: 0.74, shoulder: 0.82, sat: 1.05, xtalk: 0.04, cross: -0.15, warmth: -0.12, hlDesat: 0.3, fade: 0.05, shHue: 195, shAmt: 0.45, hiHue: 38, hiAmt: 0.35 }),
      L("filmGrain", { amount: 0.7, size: 1.4, clump: 0.6, colour: 0.7, fps: 24 }),
    ],
  }),
  preset({
    id: "cn-250d", name: "Cine 250D", family: "Cinema", aspect: 16 / 9,
    blurb: "Daylight cinema negative: neutral skin, rich greens, gentle highlight roll-off.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.75, amount: 0.2, radius: 15, tight: 0.55 }),
      L("emulsion", { exposure: 0.03, contrast: 1.03, toe: 0.72, shoulder: 0.76, sat: 1.05, xtalk: -0.02, cross: 0.0, warmth: 0.02, hlDesat: 0.3, fade: 0.04, shHue: 210, shAmt: 0.15, hiHue: 45, hiAmt: 0.15 }),
      L("filmGrain", { amount: 0.5, size: 1.2, clump: 0.5, colour: 0.7, fps: 24 }),
    ],
  }),
  preset({
    id: "cn-50d", name: "Cine 50D", family: "Cinema", aspect: 16 / 9,
    blurb: "Slow, fine-grain daylight stock: clean, detailed, almost no grain. The prestige look.",
    layers: [
      L("gate", { weave: 0.06, flicker: 0.04, hotspot: 0.08, corner: 0.1, soft: 0.05, fps: 24 }),
      L("halation", { threshold: 0.8, amount: 0.12, radius: 12, tight: 0.6 }),
      L("emulsion", { exposure: 0.0, contrast: 1.08, toe: 0.75, shoulder: 0.8, sat: 1.08, xtalk: 0.0, cross: 0.05, warmth: 0.0, hlDesat: 0.2, fade: 0.02, shHue: 215, shAmt: 0.1 }),
      L("filmGrain", { amount: 0.2, size: 0.9, clump: 0.3, colour: 0.6, fps: 24 }),
    ],
  }),
  preset({
    id: "cn-teal-orange", name: "Teal & Orange", family: "Cinema", aspect: 16 / 9,
    blurb: "The blockbuster grade: warm skin against cold shadows, punchy and polished.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.65, amount: 0.35, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: 0.0, contrast: 1.2, toe: 0.82, shoulder: 0.85, sat: 1.15, xtalk: 0.04, cross: 0.0, warmth: 0.05, hlDesat: 0.25, fade: 0.03, shHue: 190, shAmt: 0.6, hiHue: 35, hiAmt: 0.5 }),
      L("filmGrain", { amount: 0.4, size: 1.1, clump: 0.5, colour: 0.6, fps: 24 }),
      L("vignette", { amount: 0.2 }),
    ],
  }),
  preset({
    id: "cn-noir", name: "Noir 35", family: "Cinema", aspect: 16 / 9,
    blurb: "Black-and-white 35mm: hard light, deep blacks, silvery highlights and fine grain.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.8, amount: 0.2, radius: 14, tight: 0.6, green: 0.8 }),
      L("emulsion", { exposure: -0.03, contrast: 1.3, toe: 0.95, shoulder: 0.85, mono: -0.3, hlDesat: 0, fade: 0.02 }),
      L("filmGrain", { amount: 0.7, size: 1.3, clump: 0.6, colour: 0, fps: 24 }),
      L("vignette", { amount: 0.4 }),
    ],
  }),
  preset({
    id: "cn-western", name: "Western Dust", family: "Cinema", aspect: 16 / 9,
    blurb: "Sun-baked 70s western: amber haze, soft whites, faded reds and dusty grain.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.7, amount: 0.3, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: 0.1, contrast: 0.98, toe: 0.7, shoulder: 0.75, sat: 0.95, xtalk: 0.04, cross: 0.3, warmth: 0.3, tint: 0.04, hlDesat: 0.25, fade: 0.1, shHue: 25, shAmt: 0.25, hiHue: 45, hiAmt: 0.4 }),
      L("filmGrain", { amount: 0.85, size: 1.5, clump: 0.65, colour: 0.7, fps: 24 }),
      L("reelDamage", { dust: 0.3, hairs: 0.1, scratches: 0.15, blotch: 0.03, fps: 12 }),
      L("vignette", { amount: 0.3 }),
    ],
  }),
  preset({
    id: "cn-seventies", name: "70s Cinema", family: "Cinema", aspect: 16 / 9,
    blurb: "Warm, soft, slightly green 70s drama: muted colour, lifted blacks, thick grain.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.7, amount: 0.3, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: 0.05, contrast: 0.95, toe: 0.68, shoulder: 0.74, sat: 0.85, xtalk: 0.03, cross: 0.2, warmth: 0.15, tint: -0.1, hlDesat: 0.3, fade: 0.12, shHue: 140, shAmt: 0.2, hiHue: 50, hiAmt: 0.3 }),
      L("filmGrain", { amount: 1.0, size: 1.6, clump: 0.7, colour: 0.7, fps: 24 }),
      L("diffuse", { radius: 6, amount: 0.2 }),
    ],
  }),
  preset({
    id: "cn-cold-scifi", name: "Cold Sci-Fi", family: "Cinema", aspect: 16 / 9,
    blurb: "Cold steel-blue grade: crushed warmth, clean whites and a hint of cyan glow.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.6, amount: 0.4, radius: 22, tight: 0.4, green: 0.5 }),
      L("emulsion", { exposure: -0.03, contrast: 1.15, toe: 0.8, shoulder: 0.85, sat: 0.85, xtalk: 0.0, cross: -0.3, warmth: -0.3, hlDesat: 0.35, fade: 0.04, shHue: 205, shAmt: 0.5, hiHue: 195, hiAmt: 0.3 }),
      L("filmGrain", { amount: 0.4, size: 1.1, clump: 0.5, colour: 0.4, fps: 24 }),
    ],
  }),
  preset({
    id: "cn-vintage-tech", name: "Vintage Technicolor", family: "Cinema", aspect: 16 / 9,
    blurb: "Saturated old-Hollywood colour: lush reds, bright cyans, creamy skin and soft glow.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.6, amount: 0.3, radius: 18, tight: 0.5 }),
      L("emulsion", { exposure: 0.1, contrast: 1.12, toe: 0.78, shoulder: 0.78, sat: 1.6, xtalk: 0.12, cross: 0.1, warmth: 0.08, hlDesat: 0.2, fade: 0.02, shHue: 190, shAmt: 0.2, hiHue: 40, hiAmt: 0.25 }),
      L("filmGrain", { amount: 0.25, size: 0.9, clump: 0.3, colour: 0.6, fps: 24 }),
      L("diffuse", { radius: 5, amount: 0.2 }),
    ],
  }),
  preset({
    id: "cn-documentary", name: "Natural Docu", family: "Cinema", aspect: 16 / 9,
    blurb: "Honest handheld look: neutral colour, mild contrast, a little grain. Makes anything feel real.",
    layers: [
      L("gate", { weave: 0.1, flicker: 0.05, hotspot: 0.05, corner: 0.08, soft: 0.05, fps: 24 }),
      L("halation", { threshold: 0.8, amount: 0.1, radius: 12, tight: 0.6 }),
      L("emulsion", { exposure: 0.02, contrast: 1.0, toe: 0.7, shoulder: 0.72, sat: 0.95, xtalk: 0.0, cross: 0.0, warmth: 0.0, hlDesat: 0.2, fade: 0.03 }),
      L("filmGrain", { amount: 0.45, size: 1.2, clump: 0.5, colour: 0.6, fps: 24 }),
    ],
  }),
  preset({
    id: "cn-anamorphic", name: "Anamorphic Night", family: "Cinema", aspect: 16 / 9,
    blurb: "Cinema lens at night: horizontal blue streaks, teal shadows, glowing practicals.",
    layers: [
      L("gate", { weave: 0.12, flicker: 0.08, hotspot: 0.12, corner: 0.15, soft: 0.1, fps: 24 }),
      L("halation", { threshold: 0.5, amount: 0.8, radius: 28, tight: 0.35, green: 0.2, glow: 0.25 }),
      L("emulsion", { exposure: -0.08, contrast: 1.15, toe: 0.76, shoulder: 0.84, sat: 1.05, cross: -0.2, warmth: -0.1, hlDesat: 0.3, fade: 0.05, shHue: 195, shAmt: 0.5, hiHue: 35, hiAmt: 0.4 }),
      L("filmGrain", { amount: 0.6, size: 1.3, clump: 0.6, colour: 0.7, fps: 24 }),
      L("flare", { x: 0.65, y: 0.4, intensity: 0.5, hue: 215, ghosts: 0.15, streakLen: 1.0, angle: 0 }),
    ],
  }),
]

export const super8Stocks = [
  preset({
    id: "s8-vision-200t", name: "Super 8 Vision 200T", family: "Super 8", aspect: 4 / 3,
    blurb: "Modern Super 8 cinema stock: tungsten balance, controlled grain, cinematic colour.",
    layers: [
      L("gate", { weave: 0.3, flicker: 0.25, hotspot: 0.3, corner: 0.35, soft: 0.35, fps: 18 }),
      L("halation", { threshold: 0.6, amount: 0.6, radius: 22, tight: 0.4, green: 0.25, glow: 0.2 }),
      L("emulsion", { exposure: 0.0, contrast: 1.12, toe: 0.78, shoulder: 0.8, sat: 1.1, xtalk: 0.04, cross: -0.1, warmth: -0.05, hlDesat: 0.3, fade: 0.05, shHue: 200, shAmt: 0.35, hiHue: 40, hiAmt: 0.3 }),
      L("filmGrain", { amount: 1.0, size: 1.7, clump: 0.7, colour: 0.7, fps: 18 }),
      L("reelDamage", { dust: 0.3, hairs: 0.15, scratches: 0.2, blotch: 0.05, fps: 12 }),
    ],
  }),
  preset({
    id: "s8-chrome-40", name: "Super 8 Chrome 40", family: "Super 8", aspect: 4 / 3,
    blurb: "Slow reversal like old holiday reels: saturated, contrasty, sunlit and a bit warm.",
    layers: [
      L("gate", { weave: 0.4, flicker: 0.3, hotspot: 0.4, corner: 0.45, soft: 0.4, fps: 18 }),
      L("halation", { threshold: 0.72, amount: 0.3, radius: 16, tight: 0.55, green: 0.3, glow: 0.15 }),
      L("emulsion", { exposure: -0.05, contrast: 1.22, toe: 0.83, shoulder: 0.9, sat: 1.5, xtalk: 0.06, cross: 0.2, warmth: 0.2, hlDesat: 0.12, fade: 0.03, shHue: 235, shAmt: 0.15, hiHue: 40, hiAmt: 0.3 }),
      L("filmGrain", { amount: 0.9, size: 1.6, clump: 0.65, colour: 0.75, fps: 18 }),
      L("reelDamage", { dust: 0.45, hairs: 0.25, scratches: 0.35, blotch: 0.08, fps: 12 }),
    ],
  }),
  preset({
    id: "s8-regular-70s", name: "Regular 8 Family '72", family: "Super 8", aspect: 4 / 3,
    blurb: "Grandparents' reel: orange cast, faded dyes, big blobby grain, flicker and burn marks.",
    layers: [
      L("gate", { weave: 0.7, flicker: 0.6, hotspot: 0.55, corner: 0.65, soft: 0.6, fps: 16 }),
      L("emulsion", { exposure: 0.08, contrast: 0.95, toe: 0.68, shoulder: 0.74, sat: 0.8, xtalk: 0.02, cross: 0.4, warmth: 0.35, tint: 0.05, hlDesat: 0.3, fade: 0.2, shHue: 25, shAmt: 0.3, hiHue: 45, hiAmt: 0.4 }),
      L("filmGrain", { amount: 1.4, size: 2.1, clump: 0.8, colour: 0.7, fps: 16 }),
      L("reelDamage", { dust: 0.7, hairs: 0.4, scratches: 0.55, blotch: 0.25, fps: 12 }),
      L("lightLeak", { hue: 18, intensity: 0.35, x: 0.0, y: 0.4 }),
    ],
  }),
  preset({
    id: "s8-orange-leak", name: "Super 8 Light Leak", family: "Super 8", aspect: 4 / 3,
    blurb: "A cartridge that wasn't quite shut: flaring orange leaks and glow across the frame.",
    layers: [
      L("gate", { weave: 0.4, flicker: 0.35, hotspot: 0.4, corner: 0.4, soft: 0.4, fps: 18 }),
      L("emulsion", { exposure: 0.1, contrast: 1.05, toe: 0.74, shoulder: 0.78, sat: 1.15, cross: 0.2, warmth: 0.15, hlDesat: 0.25, fade: 0.08, shHue: 215, shAmt: 0.2, hiHue: 38, hiAmt: 0.35 }),
      L("filmGrain", { amount: 1.0, size: 1.7, clump: 0.7, colour: 0.7, fps: 18 }),
      L("lightLeak", { hue: 15, intensity: 0.8, x: 0.95, y: 0.3 }),
      L("lightLeak", { hue: 35, intensity: 0.45, x: 0.0, y: 0.8 }),
      L("reelDamage", { dust: 0.4, hairs: 0.2, scratches: 0.3, blotch: 0.1, fps: 12 }),
    ],
  }),
];

export const seasonal = [
  preset({
    id: "se-diwali", name: "Diwali Night", family: "Seasonal",
    blurb: "Warm gold lamps against deep blue night: glowing highlights, soft sparkle, rich skin.",
    layers: [
      L("halation", { threshold: 0.5, amount: 0.9, radius: 26, tight: 0.35, green: 0.3, glow: 0.25 }),
      L("emulsion", { exposure: -0.05, contrast: 1.12, toe: 0.74, shoulder: 0.82, sat: 1.2, cross: 0.1, warmth: 0.18, hlDesat: 0.25, fade: 0.04, shHue: 225, shAmt: 0.45, hiHue: 38, hiAmt: 0.5 }),
      L("bloom", { threshold: 0.55, intensity: 0.8, radius: 24, warmth: 0.5 }),
      L("flare", { x: 0.8, y: 0.2, intensity: 0.35, hue: 38, ghosts: 0.25, streakLen: 0.3, angle: 45 }),
      L("filmGrain", { amount: 0.6, size: 1.3, clump: 0.55, colour: 0.7 }),
    ],
  }),
  preset({
    id: "se-monsoon", name: "Goa Monsoon", family: "Seasonal",
    blurb: "Wet green and cool grey: lifted blacks, soft haze, muted skin and cold shadows.",
    layers: [
      L("diffuse", { radius: 7, amount: 0.3 }),
      L("emulsion", { exposure: 0.1, contrast: 0.9, toe: 0.62, shoulder: 0.7, sat: 0.8, cross: -0.2, warmth: -0.15, tint: -0.12, hlDesat: 0.35, fade: 0.12, shHue: 175, shAmt: 0.35, hiHue: 120, hiAmt: 0.15 }),
      L("filmGrain", { amount: 0.5, size: 1.2, clump: 0.5, colour: 0.6 }),
      L("vignette", { amount: 0.25 }),
    ],
  }),
  preset({
    id: "se-golden-beach", name: "Golden Beach", family: "Seasonal",
    blurb: "Late sun on sand: warm, glowing and a little faded, like a holiday print.",
    layers: [
      L("halation", { threshold: 0.68, amount: 0.4, radius: 20, tight: 0.45 }),
      L("emulsion", { exposure: 0.12, contrast: 1.0, toe: 0.7, shoulder: 0.76, sat: 1.1, cross: 0.3, warmth: 0.3, hlDesat: 0.25, fade: 0.08, shHue: 215, shAmt: 0.2, hiHue: 42, hiAmt: 0.45 }),
      L("bloom", { threshold: 0.6, intensity: 0.6, radius: 22, warmth: 0.4 }),
      L("filmGrain", { amount: 0.5, size: 1.2, clump: 0.5, colour: 0.7 }),
      L("vignette", { amount: 0.2 }),
    ],
  }),
  preset({
    id: "se-holi", name: "Holi Pop", family: "Seasonal",
    blurb: "Vivid and joyful: bold saturation, clean contrast and a hint of glow.",
    layers: [
      L("emulsion", { exposure: 0.05, contrast: 1.15, toe: 0.78, shoulder: 0.8, sat: 1.6, xtalk: 0.05, cross: 0.1, warmth: 0.05, hlDesat: 0.15, fade: 0.0 }),
      L("bloom", { threshold: 0.65, intensity: 0.45, radius: 18, warmth: 0.2 }),
      L("filmGrain", { amount: 0.3, size: 1.0, clump: 0.4, colour: 0.6 }),
    ],
  }),
  preset({
    id: "se-winter", name: "Winter Haze", family: "Seasonal",
    blurb: "Cold, pale morning: low contrast, blue shadows, soft glow on the whites.",
    layers: [
      L("diffuse", { radius: 8, amount: 0.3 }),
      L("emulsion", { exposure: 0.18, contrast: 0.86, toe: 0.6, shoulder: 0.68, sat: 0.75, cross: -0.25, warmth: -0.25, hlDesat: 0.4, fade: 0.14, shHue: 215, shAmt: 0.4, hiHue: 200, hiAmt: 0.15 }),
      L("filmGrain", { amount: 0.4, size: 1.1, clump: 0.45, colour: 0.5 }),
    ],
  }),
  preset({
    id: "se-sunset", name: "Sunset Boulevard", family: "Seasonal",
    blurb: "Magenta sky, orange light: a pink-to-gold split that makes dusk feel cinematic.",
    layers: [
      L("halation", { threshold: 0.6, amount: 0.5, radius: 22, tight: 0.4, green: 0.15, glow: 0.2 }),
      L("emulsion", { exposure: -0.03, contrast: 1.1, toe: 0.74, shoulder: 0.8, sat: 1.25, cross: 0.2, warmth: 0.2, tint: 0.12, hlDesat: 0.25, fade: 0.05, shHue: 300, shAmt: 0.4, hiHue: 35, hiAmt: 0.5 }),
      L("bloom", { threshold: 0.6, intensity: 0.6, radius: 22, warmth: 0.4 }),
      L("filmGrain", { amount: 0.5, size: 1.2, clump: 0.5, colour: 0.7 }),
    ],
  }),
]

export const extra = [...seasonal, ...cinema, ...super8Stocks, ...camcorders, ...cine16, ...super8More, ...mediumFormat, ...rangefinder, ...ccd, ...lensLab, ...instantMore];
