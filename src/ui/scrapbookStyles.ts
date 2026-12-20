import type { Layout } from "./layouts";

/**
 * Scrapbook pages and seamless (SCRL-style) carousels.
 *
 * Scrapbook frames lay the photo on paper with tape, doodles and a handwritten line. Seamless frames
 * stretch one photo across every page, and anything drawn on a page edge is drawn as two halves, one
 * at the right edge of a page and one at the left edge of the next, so tape and doodles run on unbroken
 * as the reader swipes.
 */

const W = 1080, H = 1350;
const SLIDES = { min: 1, max: 9999 };
const f = (key: string, label: string, def: string, max = 40) => ({ key, label, def, max });
const base = { family: "Carousel" as const, kind: "carousel" as const, slides: SLIDES, exportScale: 1 };

const ink = "#2C2620";

const scrapbook: Layout = {
  ...base,
  id: "sb-scrapbook", name: "Scrapbook", w: W, h: H, bg: "#C7A57A", cut: "#ffffff",
  blurb: "A print taped onto kraft paper, with a doodle and a line in handwriting.",
  slots: [{ x: 150, y: 170, w: 780, h: 860, rot: -2.5, shadow: 26, mat: { w: 34, color: "#FFFDF7", foot: 34 } }],
  fields: [f("caption", "Caption", "")],
  under: [{ k: "grain", amount: 0.12, seed: 31 }],
  over: [
    { k: "tape", x: 230, y: 175, w: 210, h: 58, rot: -32, color: "#EFE4C8" },
    { k: "tape", x: 860, y: 165, w: 210, h: 58, rot: 28, color: "#EFE4C8" },
    { k: "text", x: W / 2, y: 1180, t: "{caption}", size: 60, color: ink, font: "hand", align: "center", wrap: 900 },
    { k: "doodle", shape: "heart", x: 900, y: 1150, size: 70, color: "#B0402F", rot: 12 },
    { k: "doodle", shape: "star", x: 150, y: 1120, size: 56, color: ink, rot: -8 },
    { k: "text", x: W / 2, y: 1300, t: "{index} / {total}", size: 26, color: "rgba(44,38,32,.55)", font: "hand", align: "center" },
  ],
};

const journal: Layout = {
  ...base,
  id: "sb-journal", name: "Journal", w: W, h: H, bg: "#FBF7EC", cut: "#ffffff",
  blurb: "A notebook page: ruled lines, a margin, the photo taped in, the date in pen.",
  slots: [{ x: 210, y: 210, w: 760, h: 760, rot: 1.8, shadow: 18, mat: { w: 18, color: "#ffffff" } }],
  fields: [f("caption", "Caption", "")],
  under: [{ k: "ruled", x: 0, y: 120, w: W, h: H - 140, gap: 54, color: "rgba(80,120,190,.22)", margin: { x: 150, color: "rgba(200,60,60,.45)" } }],
  over: [
    { k: "tape", x: W / 2 + 40, y: 205, w: 240, h: 60, rot: -3, color: "#F2D9A0", alpha: 0.75 },
    { k: "text", x: 190, y: 1086, t: "{date}", size: 44, color: "#2B4C8C", font: "hand" },
    { k: "text", x: 190, y: 1194, t: "{caption}", size: 50, color: "#2B4C8C", font: "hand", wrap: 820, lh: 108 },
    { k: "doodle", shape: "arrow", x: 900, y: 1080, size: 110, color: "#2B4C8C", rot: 150 },
  ],
};

const torn: Layout = {
  ...base,
  id: "sb-torn", name: "Torn Paper", w: W, h: H, bg: "#101010", cut: "#000000",
  blurb: "The photo fills the page and a strip of torn paper carries the caption.",
  slots: [{ x: 0, y: 0, w: W, h: H }],
  fields: [f("caption", "Caption", "")],
  under: [],
  over: [
    { k: "torn", edge: "bottom", y: 1090, depth: 34, color: "#F4EEE1", seed: 9 },
    { k: "tape", x: 140, y: 1092, w: 180, h: 52, rot: -18, color: "#E9D9AE", alpha: 0.8 },
    { k: "text", x: W / 2, y: 1222, t: "{caption}", size: 62, color: ink, font: "hand", align: "center", wrap: 940 },
    { k: "text", x: W - 70, y: 1310, t: "{index}/{total}", size: 26, color: "rgba(44,38,32,.5)", font: "mono", align: "right" },
  ],
};

const washi: Layout = {
  ...base,
  id: "sb-washi", name: "Washi", w: W, h: H, bg: "#F3E4DA", cut: "#ffffff",
  blurb: "Patterned tape on all four corners and a squiggle underneath, on soft pink paper.",
  slots: [{ x: 120, y: 150, w: 840, h: 900, shadow: 20, mat: { w: 26, color: "#ffffff" } }],
  fields: [f("caption", "Caption", "")],
  under: [{ k: "grain", amount: 0.05, seed: 3 }],
  over: [
    { k: "tape", x: 130, y: 160, w: 190, h: 50, rot: -45, color: "#9CC3B5", stripe: "rgba(255,255,255,.45)" },
    { k: "tape", x: 950, y: 160, w: 190, h: 50, rot: 45, color: "#E7A6A1", stripe: "rgba(255,255,255,.45)" },
    { k: "tape", x: 130, y: 1066, w: 190, h: 50, rot: 45, color: "#E7C66B", stripe: "rgba(255,255,255,.45)" },
    { k: "tape", x: 950, y: 1066, w: 190, h: 50, rot: -45, color: "#A9B4E0", stripe: "rgba(255,255,255,.45)" },
    { k: "text", x: W / 2, y: 1190, t: "{caption}", size: 58, color: "#4A3A44", font: "hand", align: "center", wrap: 900 },
    { k: "doodle", shape: "squiggle", x: W / 2, y: 1262, size: 260, color: "#C77C86" },
  ],
};

const cork: Layout = {
  ...base,
  id: "sb-cork", name: "Corkboard", w: W, h: H, bg: "#B98C5C", cut: "#ffffff",
  blurb: "A print taped to a corkboard with a yellow note beside it.",
  slots: [{ x: 110, y: 140, w: 720, h: 840, rot: -4, shadow: 30, mat: { w: 30, color: "#FFFDF6", foot: 110 } }],
  fields: [f("caption", "Note", "", 60)],
  under: [{ k: "grain", amount: 0.3, seed: 17, cell: 96 }, { k: "vignette", strength: 0.35 }],
  over: [
    { k: "tape", x: 470, y: 140, w: 220, h: 60, rot: -6, color: "#EFE6CF" },
    { k: "rect", x: 640, y: 1010, w: 360, h: 260, fill: "#F6E27A" },
    { k: "text", x: 670, y: 1080, t: "{caption}", size: 42, color: ink, font: "hand", wrap: 300, lh: 52 },
    { k: "tape", x: 820, y: 1012, w: 150, h: 44, rot: 4, color: "#EFE6CF", alpha: 0.7 },
  ],
};

// ---------------------------------------------------------------- seamless (SCRL style)

const seamTape: Layout = {
  ...base,
  id: "sc-tape", name: "Seamless Tape", w: W, h: H, bg: "#F3EEE3", cut: "#ffffff",
  blurb: "One photo across every page, with tape that crosses from one page into the next.",
  slots: [{ x: 0, y: 190, w: W, h: 960, pan: true }],
  fields: [f("caption", "Caption", "")],
  under: [{ k: "grain", amount: 0.05, seed: 8 }],
  over: [
    // Each piece is drawn on both edges, so its two halves meet across the swipe.
    { k: "tape", x: 0, y: 200, w: 240, h: 62, rot: 0, color: "#E8D9B0" },
    { k: "tape", x: W, y: 200, w: 240, h: 62, rot: 0, color: "#E8D9B0" },
    { k: "tape", x: 0, y: 1140, w: 240, h: 62, rot: 0, color: "#A9C9BC", stripe: "rgba(255,255,255,.4)" },
    { k: "tape", x: W, y: 1140, w: 240, h: 62, rot: 0, color: "#A9C9BC", stripe: "rgba(255,255,255,.4)" },
    { k: "text", x: 80, y: 120, t: "{caption}", size: 54, color: ink, font: "hand", wrap: 920 },
    { k: "text", x: W - 80, y: 1270, t: "swipe →", size: 40, color: "rgba(44,38,32,.6)", font: "hand", align: "right" },
  ],
};

const seamPrint: Layout = {
  ...base,
  id: "sc-print", name: "Seamless Print", w: W, h: H, bg: "#FFFFFF", cut: "#ffffff",
  blurb: "A long white-bordered print running through every page, dated like an old lab print.",
  slots: [{ x: 0, y: 240, w: W, h: 870, pan: true }],
  fields: [f("caption", "Caption", "")],
  under: [],
  over: [
    { k: "line", x1: 0, y1: 240, x2: W, y2: 240, color: "rgba(0,0,0,.08)", lw: 2 },
    { k: "line", x1: 0, y1: 1110, x2: W, y2: 1110, color: "rgba(0,0,0,.08)", lw: 2 },
    { k: "text", x: W - 60, y: 1090, t: "{date}", size: 34, color: "#FF8A2B", font: "mono", align: "right", track: 3 },
    { k: "text", x: 70, y: 1220, t: "{caption}", size: 52, color: ink, font: "hand", wrap: 940 },
    { k: "text", x: W - 70, y: 1300, t: "{index} / {total}", size: 24, color: "rgba(0,0,0,.35)", font: "mono", align: "right", track: 3 },
  ],
};

const seamDoodle: Layout = {
  ...base,
  id: "sc-doodle", name: "Seamless Doodle", w: W, h: H, bg: "#111111", cut: "#000000",
  blurb: "One photo across every page, with stars and a pen line that carry on past each edge.",
  slots: [{ x: 0, y: 0, w: W, h: H, pan: true }],
  fields: [f("caption", "Caption", "")],
  under: [],
  over: [
    { k: "doodle", shape: "star", x: 0, y: 260, size: 90, color: "#FFF4C2", lw: 6 },
    { k: "doodle", shape: "star", x: W, y: 260, size: 90, color: "#FFF4C2", lw: 6 },
    { k: "doodle", shape: "squiggle", x: W / 2, y: 1180, size: W, color: "rgba(255,244,194,.9)", lw: 6 },
    { k: "text", x: W / 2, y: 1280, t: "{caption}", size: 58, color: "#FFF4C2", font: "hand", align: "center", wrap: 940 },
  ],
};

export const SCRAPBOOK_STYLES: Layout[] = [scrapbook, journal, torn, washi, cork];
export const SEAMLESS_STYLES: Layout[] = [seamTape, seamPrint, seamDoodle];
