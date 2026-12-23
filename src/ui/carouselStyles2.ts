import type { Layout } from "./layouts";

/**
 * Twelve more carousel frames: card-style designs for lists, days, ranks and captions.
 * Same rules as carouselStyles.ts: each one is data (a background, where the photo sits, what is drawn),
 * built at the shape it is meant to be posted at (4:5 is 1080×1350, square 1080×1080).
 */

const QW = 1080, QH = 1350;
const f = (key: string, label: string, def: string, max = 24) => ({ key, label, def, max });
const base = { family: "Carousel" as const, kind: "carousel" as const, slides: { min: 1, max: 9999 }, exportScale: 1 };

const recipe: Layout = {
  ...base, id: "ca-recipe", name: "Recipe Card", w: QW, h: QH, bg: "#FBF6EA", cut: "#ffffff",
  blurb: "A ruled index card: the dish up top, the steps in handwriting underneath.",
  slots: [{ x: 70, y: 150, w: 940, h: 640, r: 8, shadow: 14 }],
  fields: [f("title", "Dish", "", 28), f("caption", "Step", "", 110)],
  under: [{ k: "ruled", x: 0, y: 840, w: QW, h: 510, gap: 58, color: "rgba(60,110,190,.28)", margin: { x: 120, color: "rgba(210,70,70,.4)" } }],
  over: [
    { k: "rect", x: 0, y: 0, w: QW, h: 108, fill: "#C9473B" },
    { k: "text", x: 70, y: 74, t: "{title}", size: 46, color: "#FFF6E6", font: "serif", weight: "700", italic: true },
    { k: "text", x: QW - 70, y: 74, t: "{index} / {total}", size: 28, color: "rgba(255,246,230,.8)", font: "mono", align: "right", track: 3 },
    { k: "text", x: 150, y: 890, t: "{caption}", size: 40, color: "#2F3A55", font: "hand", wrap: 800, lh: 58 },
    { k: "grain", amount: 0.05, seed: 3 },
  ],
};

const dayLog: Layout = {
  ...base, id: "ca-daylog", name: "Day Log", w: QW, h: QH, bg: "#101417", cut: "#000000",
  blurb: "A big day number and a time stamp for travel, trips and a day in the life.",
  slots: [{ x: 60, y: 300, w: 960, h: 820, r: 30 }],
  fields: [f("title", "Place", "", 24), f("caption", "What happened", "", 80)],
  under: [],
  over: [
    { k: "text", x: 60, y: 150, t: "DAY", size: 34, color: "#8FD3C0", font: "mono", track: 8 },
    { k: "text", x: 60, y: 264, t: "{index2}", size: 130, color: "#FFFFFF", font: "sans", weight: "800" },
    { k: "text", x: QW - 60, y: 150, t: "{title}", size: 36, color: "#FFFFFF", font: "sans", weight: "600", align: "right" },
    { k: "text", x: QW - 60, y: 204, t: "{date}", size: 28, color: "rgba(255,255,255,.5)", font: "mono", align: "right", track: 2 },
    { k: "text", x: 60, y: 1190, t: "{caption}", size: 36, color: "rgba(255,255,255,.85)", font: "sans", wrap: 960, lh: 48 },
    { k: "line", x1: 60, y1: 1300, x2: QW - 60, y2: 1300, color: "rgba(255,255,255,.2)", lw: 2 },
    { k: "rect", x: 60, y: 1292, w: ((QW - 120) / 5), h: 16, r: 8, fill: "#8FD3C0" },
  ],
};

const lookbook: Layout = {
  ...base, id: "ca-lookbook", name: "Lookbook", w: QW, h: QH, bg: "#F4F1EC", cut: "#ffffff",
  blurb: "Lots of white, thin rules and a big serif title: for outfits, products and portfolios.",
  slots: [{ x: 150, y: 190, w: 780, h: 960 }],
  fields: [f("title", "Title", "", 26), f("caption", "Detail", "", 50)],
  under: [],
  over: [
    { k: "text", x: QW / 2, y: 112, t: "{title}", size: 54, color: "#1B1B1B", font: "serif", align: "center", caps: true, track: 14 },
    { k: "line", x1: 150, y1: 140, x2: 930, y2: 140, color: "#1B1B1B", lw: 2 },
    { k: "text", x: 150, y: 1214, t: "{caption}", size: 26, color: "#555", font: "sans", track: 3, caps: true, wrap: 600 },
    { k: "text", x: 930, y: 1214, t: "{index2}", size: 28, color: "#1B1B1B", font: "serif", align: "right", italic: true },
    { k: "line", x1: 150, y1: 1250, x2: 930, y2: 1250, color: "rgba(0,0,0,.25)", lw: 1.5 },
  ],
};

const neon: Layout = {
  ...base, id: "ca-neon", name: "Neon Night", w: QW, h: QH, bg: "#07040F", cut: "#000000",
  blurb: "A glowing pink and cyan outline round the photo, with a sign-style title.",
  slots: [{ x: 90, y: 250, w: 900, h: 860, r: 26 }],
  fields: [f("title", "Sign text", "", 22), f("caption", "Caption", "", 60)],
  under: [],
  over: [
    { k: "rect", x: 80, y: 240, w: 920, h: 880, r: 34, stroke: "rgba(255,60,170,.18)", lw: 26 },
    { k: "rect", x: 84, y: 244, w: 912, h: 872, r: 32, stroke: "rgba(255,60,170,.38)", lw: 12 },
    { k: "rect", x: 90, y: 250, w: 900, h: 860, r: 26, stroke: "#FF5CC8", lw: 5 },
    { k: "rect", x: 100, y: 260, w: 880, h: 840, r: 20, stroke: "rgba(80,230,255,.85)", lw: 3 },
    { k: "text", x: QW / 2, y: 170, t: "{title}", size: 84, color: "#7FF3FF", font: "sans", weight: "800", align: "center", caps: true, track: 8 },
    { k: "text", x: QW / 2, y: 1210, t: "{caption}", size: 36, color: "#FFB3E6", font: "sans", align: "center", wrap: 900, lh: 48 },
    { k: "text", x: QW / 2, y: 1300, t: "{index} / {total}", size: 24, color: "rgba(127,243,255,.6)", font: "mono", align: "center", track: 6 },
  ],
};

const rank: Layout = {
  ...base, id: "ca-rank", name: "Top Picks", w: QW, h: QH, bg: "#F2C84B", cut: "#ffffff",
  blurb: "A giant rank number a page: top five, best of the year, things I loved.",
  slots: [{ x: 70, y: 380, w: 940, h: 760, r: 18, shadow: 18 }],
  fields: [f("title", "Name of the pick", "", 28), f("caption", "Why", "", 90)],
  under: [],
  over: [
    { k: "text", x: 70, y: 316, t: "#{index}", size: 290, color: "#111111", font: "sans", weight: "900" },
    { k: "text", x: QW - 70, y: 130, t: "{total} PICKS", size: 28, color: "rgba(0,0,0,.6)", font: "mono", align: "right", track: 6 },
    { k: "text", x: 70, y: 1210, t: "{title}", size: 54, color: "#111", font: "sans", weight: "800", wrap: 940 },
    { k: "text", x: 70, y: 1275, t: "{caption}", size: 30, color: "rgba(0,0,0,.72)", font: "sans", wrap: 940, lh: 40 },
  ],
};

const retroWindow: Layout = {
  ...base, id: "ca-retrowin", name: "Retro Window", w: QW, h: QH, bg: "#008C8C", cut: "#000000",
  blurb: "A 90s desktop window with a title bar and buttons, the photo as the picture inside.",
  slots: [{ x: 120, y: 330, w: 840, h: 700 }],
  fields: [f("title", "Window title", "photo.bmp", 22), f("caption", "Status bar", "", 60)],
  under: [
    { k: "checker", x: 0, y: 0, w: QW, h: QH, cell: 54, a: "#008C8C", b: "#007F7F" },
    { k: "rect", x: 100, y: 230, w: 880, h: 920, fill: "#C0C0C0", stroke: "#111", lw: 4 },
    { k: "rect", x: 112, y: 242, w: 856, h: 62, fill: "#000080" },
  ],
  over: [
    { k: "text", x: 134, y: 285, t: "{title}", size: 32, color: "#FFFFFF", font: "mono", weight: "700" },
    { k: "rect", x: 880, y: 252, w: 40, h: 42, fill: "#C0C0C0", stroke: "#111", lw: 3 },
    { k: "rect", x: 924, y: 252, w: 40, h: 42, fill: "#C0C0C0", stroke: "#111", lw: 3 },
    { k: "text", x: 944, y: 284, t: "x", size: 30, color: "#111", font: "mono", weight: "700", align: "center" },
    { k: "rect", x: 118, y: 324, w: 844, h: 724, stroke: "#6A6A6A", lw: 6 },
    { k: "rect", x: 112, y: 1080, w: 856, h: 58, fill: "#C0C0C0", stroke: "#8A8A8A", lw: 3 },
    { k: "text", x: 134, y: 1120, t: "{caption}", size: 26, color: "#111", font: "mono" },
    { k: "text", x: 948, y: 1120, t: "{index}/{total}", size: 26, color: "#111", font: "mono", align: "right" },
  ],
};

const comic: Layout = {
  ...base, id: "ca-comic", name: "Comic Panel", w: QW, h: QH, bg: "#FFF3B0", cut: "#ffffff",
  blurb: "A thick-bordered panel with dots, a caption box and a speech line.",
  slots: [{ x: 70, y: 190, w: 940, h: 800 }],
  fields: [f("title", "Caption box", "", 34), f("caption", "Speech", "", 60)],
  under: [{ k: "halftone", x: 0, y: 0, w: QW, h: QH, cell: 22, color: "#F2A900", amount: 0.5 }],
  over: [
    { k: "rect", x: 70, y: 190, w: 940, h: 800, stroke: "#111", lw: 12 },
    { k: "rect", x: 70, y: 70, w: 560, h: 96, fill: "#FFFFFF", stroke: "#111", lw: 6 },
    { k: "text", x: 96, y: 134, t: "{title}", size: 40, color: "#111", font: "sans", weight: "800", caps: true },
    { k: "rect", x: 150, y: 1050, w: 830, h: 210, r: 70, fill: "#FFFFFF", stroke: "#111", lw: 8 },
    { k: "text", x: 565, y: 1160, t: "{caption}", size: 42, color: "#111", font: "sans", weight: "800", align: "center", wrap: 720, lh: 54 },
    { k: "text", x: QW - 70, y: 1310, t: "PAGE {index}", size: 26, color: "#111", font: "mono", align: "right", track: 4 },
  ],
};

const receipt: Layout = {
  ...base, id: "ca-receipt", name: "Receipt", w: QW, h: QH, bg: "#D9D5CC", cut: "#ffffff",
  blurb: "A till receipt: dotted lines, a total and a barcode. For hauls, favourites and lists.",
  slots: [{ x: 290, y: 205, w: 500, h: 500 }],
  fields: [f("title", "Shop name", "PIXI STORE", 18), f("caption", "Item", "", 40)],
  under: [{ k: "rect", x: 220, y: 40, w: 640, h: 1270, fill: "#F8F6EF", stroke: "rgba(0,0,0,.08)", lw: 2 }],
  over: [
    { k: "text", x: QW / 2, y: 120, t: "{title}", size: 46, color: "#222", font: "mono", weight: "700", align: "center", track: 4 },
    { k: "text", x: QW / 2, y: 166, t: "{date}", size: 24, color: "#666", font: "mono", align: "center" },
    { k: "line", x1: 260, y1: 740, x2: 820, y2: 740, color: "#444", lw: 2, dash: [8, 8] },
    { k: "text", x: 260, y: 800, t: "ITEM {index2}", size: 30, color: "#222", font: "mono" },
    { k: "text", x: 260, y: 850, t: "{caption}", size: 30, color: "#222", font: "mono", wrap: 560, lh: 40 },
    { k: "line", x1: 260, y1: 1000, x2: 820, y2: 1000, color: "#444", lw: 2, dash: [8, 8] },
    { k: "text", x: 260, y: 1054, t: "TOTAL", size: 34, color: "#222", font: "mono", weight: "700" },
    { k: "text", x: 820, y: 1054, t: "{index} / {total}", size: 34, color: "#222", font: "mono", weight: "700", align: "right" },
    { k: "barcode", x: 300, y: 1110, w: 480, h: 110, color: "#222", seed: 9 },
    { k: "text", x: QW / 2, y: 1270, t: "THANK YOU", size: 24, color: "#666", font: "mono", align: "center", track: 8 },
    { k: "grain", amount: 0.04, seed: 5 },
  ],
};

const vhs: Layout = {
  ...base, id: "ca-vhs", name: "VHS Tape", w: QW, h: QH, bg: "#101010", cut: "#000000",
  blurb: "A home-video label and a play-time stamp over a scanline-dark frame.",
  slots: [{ x: 70, y: 210, w: 940, h: 740, r: 14 }],
  fields: [f("title", "Label", "SUMMER 99", 22), f("caption", "Note", "", 60)],
  under: [],
  over: [
    { k: "text", x: 90, y: 96, t: "▶ PLAY", size: 36, color: "#7CFF7C", font: "mono", weight: "700", track: 4 },
    { k: "text", x: QW - 90, y: 96, t: "SP  {index2}", size: 36, color: "#FFFFFF", font: "mono", align: "right", track: 4 },
    { k: "wash", color: "#000000", alpha: 0.08, mode: "multiply" },
    { k: "rect", x: 70, y: 1010, w: 940, h: 250, r: 8, fill: "#EDE6D2" },
    { k: "rect", x: 70, y: 1010, w: 940, h: 56, r: 8, fill: "#C0392B" },
    { k: "text", x: 100, y: 1052, t: "HOME VIDEO", size: 30, color: "#FFFFFF", font: "mono", weight: "700", track: 6 },
    { k: "text", x: 100, y: 1146, t: "{title}", size: 62, color: "#222", font: "hand", weight: "700" },
    { k: "text", x: 100, y: 1208, t: "{caption}", size: 30, color: "#444", font: "hand", wrap: 880 },
    { k: "text", x: QW - 90, y: 1316, t: "{date}", size: 26, color: "rgba(255,255,255,.55)", font: "mono", align: "right", track: 3 },
    { k: "grain", amount: 0.12, seed: 31 },
  ],
};

const album: Layout = {
  ...base, id: "ca-album", name: "Album Cover", w: 1080, h: 1080, bg: "#111", cut: "#000000",
  blurb: "A square record sleeve: your photo, a title in the corner and a side-A mark.",
  slots: [{ x: 0, y: 0, w: 1080, h: 1080 }],
  fields: [f("title", "Album title", "", 22), f("caption", "Artist", "", 28)],
  under: [],
  over: [
    { k: "wash", color: "#000000", alpha: 0.2, mode: "multiply" },
    { k: "rect", x: 50, y: 50, w: 980, h: 980, stroke: "rgba(255,255,255,.85)", lw: 4 },
    { k: "text", x: 90, y: 150, t: "{title}", size: 78, color: "#FFFFFF", font: "serif", weight: "700", wrap: 800, lh: 82 },
    { k: "text", x: 90, y: 960, t: "{caption}", size: 34, color: "rgba(255,255,255,.88)", font: "sans", track: 6, caps: true, wrap: 620 },
    { k: "text", x: 990, y: 960, t: "SIDE {index}", size: 28, color: "rgba(255,255,255,.7)", font: "mono", align: "right", track: 4 },
    { k: "grain", amount: 0.08, seed: 17 },
  ],
};

const lowerThird: Layout = {
  ...base, id: "ca-lowerthird", name: "Lower Third", w: QW, h: QH, bg: "#000000", cut: "#000000",
  blurb: "A broadcast name bar and a ticker line across a full-bleed photo.",
  slots: [{ x: 0, y: 0, w: QW, h: QH }],
  fields: [f("title", "Headline", "", 36), f("caption", "Ticker", "", 80)],
  under: [],
  over: [
    { k: "rect", x: 0, y: 1020, w: QW, h: 330, fill: "rgba(0,0,0,.55)" },
    { k: "rect", x: 60, y: 1030, w: 14, h: 150, fill: "#E53935" },
    { k: "text", x: 100, y: 1110, t: "{title}", size: 64, color: "#FFFFFF", font: "sans", weight: "800", wrap: 900 },
    { k: "text", x: 100, y: 1168, t: "{date}  ·  {index} / {total}", size: 28, color: "rgba(255,255,255,.7)", font: "mono", track: 3 },
    { k: "rect", x: 0, y: 1250, w: QW, h: 100, fill: "#E53935" },
    { k: "text", x: 40, y: 1316, t: "{caption}", size: 36, color: "#FFFFFF", font: "sans", weight: "700", caps: true },
    { k: "rect", x: QW - 210, y: 70, w: 150, h: 60, r: 6, fill: "#E53935" },
    { k: "text", x: QW - 135, y: 112, t: "LIVE", size: 34, color: "#FFFFFF", font: "sans", weight: "800", align: "center", track: 6 },
  ],
};

const yearbook: Layout = {
  ...base, id: "ca-yearbook", name: "Yearbook", w: QW, h: QH, bg: "#E9E1CF", cut: "#ffffff",
  blurb: "An oval-cropped portrait page with a name, a quote and a school-photo wash.",
  slots: [{ x: 230, y: 170, w: 620, h: 780, r: 310, shadow: 22, mat: { w: 14, color: "#FBF8EF" } }],
  fields: [f("title", "Name", "", 24), f("caption", "Most likely to…", "", 70)],
  under: [{ k: "rect", x: 40, y: 40, w: QW - 80, h: QH - 80, stroke: "#8A6D3B", lw: 4 }, { k: "rect", x: 56, y: 56, w: QW - 112, h: QH - 112, stroke: "rgba(138,109,59,.5)", lw: 2 }],
  over: [
    { k: "text", x: QW / 2, y: 1040, t: "{title}", size: 72, color: "#3A2C16", font: "serif", italic: true, align: "center" },
    { k: "line", x1: 340, y1: 1074, x2: 740, y2: 1074, color: "#8A6D3B", lw: 2 },
    { k: "text", x: QW / 2, y: 1140, t: "“{caption}”", size: 34, color: "#5C4A2A", font: "serif", align: "center", wrap: 820, lh: 46 },
    { k: "text", x: QW / 2, y: 1286, t: "YEARBOOK  ·  {date}", size: 24, color: "#8A6D3B", font: "mono", align: "center", track: 8 },
    { k: "grain", amount: 0.06, seed: 41 },
  ],
};

export const CAROUSEL_STYLES_2: Layout[] = [recipe, dayLog, lookbook, neon, rank, retroWindow, comic, receipt, vhs, album, lowerThird, yearbook];
