import type { Layout } from "./layouts";

/** Eight more carousel frames: paper goods and wall pieces. Data only, same rules as carouselStyles.ts. */

const QW = 1080, QH = 1350;
const f = (key: string, label: string, def: string, max = 24) => ({ key, label, def, max });
const base = { family: "Carousel" as const, kind: "carousel" as const, slides: { min: 1, max: 9999 }, exportScale: 1 };

const chalkboard: Layout = {
  ...base, id: "ca-chalk", name: "Chalkboard", w: QW, h: QH, bg: "#23302B", cut: "#000000",
  blurb: "A dark slate with a chalk frame and a hand-lettered line: menus, specials and notes.",
  slots: [{ x: 110, y: 230, w: 860, h: 760, r: 6 }],
  fields: [f("title", "Heading", "", 24), f("caption", "Line", "", 70)],
  under: [{ k: "grain", amount: 0.1, seed: 12 }],
  over: [
    { k: "rect", x: 60, y: 60, w: QW - 120, h: QH - 120, stroke: "rgba(255,255,255,.7)", lw: 6, dash: [28, 10] },
    { k: "rect", x: 100, y: 220, w: 880, h: 780, stroke: "rgba(255,255,255,.85)", lw: 4 },
    { k: "text", x: QW / 2, y: 160, t: "{title}", size: 78, color: "#F4F1E6", font: "hand", align: "center", weight: "700" },
    { k: "text", x: QW / 2, y: 1100, t: "{caption}", size: 50, color: "#F4F1E6", font: "hand", align: "center", wrap: 860, lh: 62 },
    { k: "doodle", shape: "star", x: 140, y: 1280, size: 34, color: "rgba(255,255,255,.7)" },
    { k: "doodle", shape: "star", x: QW - 140, y: 1280, size: 34, color: "rgba(255,255,255,.7)" },
    { k: "text", x: QW / 2, y: 1290, t: "{index} / {total}", size: 26, color: "rgba(255,255,255,.55)", font: "mono", align: "center", track: 4 },
  ],
};

const blueprint: Layout = {
  ...base, id: "ca-blueprint", name: "Blueprint", w: QW, h: QH, bg: "#14407A", cut: "#000000",
  blurb: "White lines on blueprint blue with a title block: for builds, plans and how-things-work.",
  slots: [{ x: 120, y: 190, w: 840, h: 780 }],
  fields: [f("title", "Drawing title", "", 26), f("caption", "Note", "", 60)],
  under: [{ k: "checker", x: 0, y: 0, w: QW, h: QH, cell: 45, a: "#14407A", b: "#154580" }],
  over: [
    { k: "rect", x: 120, y: 190, w: 840, h: 780, stroke: "rgba(255,255,255,.9)", lw: 4 },
    { k: "rect", x: 50, y: 50, w: QW - 100, h: QH - 100, stroke: "rgba(255,255,255,.6)", lw: 3 },
    { k: "rect", x: 50, y: 1060, w: QW - 100, h: 240, stroke: "rgba(255,255,255,.6)", lw: 3 },
    { k: "line", x1: 650, y1: 1060, x2: 650, y2: 1300, color: "rgba(255,255,255,.6)", lw: 3 },
    { k: "text", x: 80, y: 1130, t: "{title}", size: 54, color: "#FFFFFF", font: "mono", weight: "700", wrap: 540 },
    { k: "text", x: 80, y: 1250, t: "{caption}", size: 28, color: "rgba(255,255,255,.8)", font: "mono", wrap: 540, lh: 36 },
    { k: "text", x: 680, y: 1110, t: "SHEET", size: 24, color: "rgba(255,255,255,.65)", font: "mono", track: 4 },
    { k: "text", x: 680, y: 1186, t: "{index} / {total}", size: 56, color: "#FFFFFF", font: "mono", weight: "700" },
    { k: "text", x: 680, y: 1262, t: "{date}", size: 26, color: "rgba(255,255,255,.7)", font: "mono" },
  ],
};

const passport: Layout = {
  ...base, id: "ca-passport", name: "ID Card", w: QW, h: QH, bg: "#CFE3EA", cut: "#ffffff",
  blurb: "A pass with a photo, a name line and a barcode. For intros, teams and 'meet the crew'.",
  slots: [{ x: 110, y: 330, w: 420, h: 540, r: 12 }],
  fields: [f("title", "Name", "Your name", 22), f("caption", "Role", "", 40)],
  under: [{ k: "rect", x: 60, y: 120, w: 960, h: 1000, r: 40, fill: "#FFFFFF", stroke: "rgba(0,0,0,.1)", lw: 3 }, { k: "rect", x: 60, y: 120, w: 960, h: 150, r: 40, fill: "#1F5F8B" }],
  over: [
    { k: "rect", x: 60, y: 200, w: 960, h: 70, fill: "#1F5F8B" },
    { k: "text", x: 110, y: 222, t: "PIXI PASS", size: 40, color: "#FFFFFF", font: "sans", weight: "800", track: 8 },
    { k: "text", x: QW - 110, y: 222, t: "No. {index2}", size: 32, color: "rgba(255,255,255,.85)", font: "mono", align: "right" },
    { k: "text", x: 570, y: 400, t: "NAME", size: 24, color: "#6C7F8A", font: "mono", track: 5 },
    { k: "text", x: 570, y: 466, t: "{title}", size: 56, color: "#12303F", font: "sans", weight: "800", wrap: 400, lh: 62 },
    { k: "text", x: 570, y: 650, t: "ROLE", size: 24, color: "#6C7F8A", font: "mono", track: 5 },
    { k: "text", x: 570, y: 706, t: "{caption}", size: 36, color: "#12303F", font: "sans", wrap: 400, lh: 44 },
    { k: "text", x: 570, y: 850, t: "ISSUED  {date}", size: 24, color: "#6C7F8A", font: "mono", track: 2 },
    { k: "barcode", x: 110, y: 930, w: 860, h: 120, color: "#12303F", seed: 5 },
    { k: "text", x: QW / 2, y: 1220, t: "{index} of {total}", size: 30, color: "#4C5E69", font: "mono", align: "center", track: 6 },
  ],
};

const calendar: Layout = {
  ...base, id: "ca-calendar", name: "Calendar Page", w: QW, h: QH, bg: "#EDEAE2", cut: "#ffffff",
  blurb: "A torn-off calendar page: a huge day number over the photo. For dates and countdowns.",
  slots: [{ x: 90, y: 330, w: 900, h: 640 }],
  fields: [f("title", "Month", "DECEMBER", 14), f("caption", "Note", "", 60)],
  under: [{ k: "rect", x: 70, y: 70, w: 940, h: 1210, fill: "#FFFFFF", stroke: "rgba(0,0,0,.12)", lw: 3 }, { k: "rect", x: 70, y: 70, w: 940, h: 200, fill: "#D1453B" }],
  over: [
    { k: "text", x: QW / 2, y: 190, t: "{title}", size: 84, color: "#FFFFFF", font: "sans", weight: "800", align: "center", track: 12 },
    { k: "text", x: 110, y: 1180, t: "{index}", size: 190, color: "#1B1B1B", font: "sans", weight: "900" },
    { k: "text", x: 970, y: 1100, t: "{caption}", size: 36, color: "#444", font: "sans", align: "right", wrap: 520, lh: 46 },
    { k: "text", x: 970, y: 1236, t: "{index} / {total}", size: 26, color: "#999", font: "mono", align: "right", track: 4 },
  ],
};

const gallery: Layout = {
  ...base, id: "ca-gallery", name: "Gallery Wall", w: QW, h: QH, bg: "#E4E0D8", cut: "#ffffff",
  blurb: "A framed piece on a plain wall with a small museum label beside it.",
  slots: [{ x: 250, y: 190, w: 580, h: 760, shadow: 36, mat: { w: 70, color: "#FFFEFB" } }],
  fields: [f("title", "Title", "", 28), f("caption", "Details", "", 60)],
  under: [],
  over: [
    { k: "rect", x: 160, y: 100, w: 760, h: 940, stroke: "#2A2420", lw: 22 },
    { k: "rect", x: 100, y: 1120, w: 360, h: 150, fill: "#FAF8F3", stroke: "rgba(0,0,0,.15)", lw: 2 },
    { k: "text", x: 124, y: 1176, t: "{title}", size: 32, color: "#1B1B1B", font: "serif", weight: "700", italic: true, wrap: 320 },
    { k: "text", x: 124, y: 1226, t: "{caption}", size: 22, color: "#555", font: "sans", wrap: 320, lh: 28 },
    { k: "text", x: 980, y: 1260, t: "{index} / {total}", size: 24, color: "rgba(0,0,0,.4)", font: "mono", align: "right", track: 4 },
    { k: "grain", amount: 0.03, seed: 8 },
  ],
};

const letter: Layout = {
  ...base, id: "ca-letter", name: "Handwritten Letter", w: QW, h: QH, bg: "#F6EFDD", cut: "#ffffff",
  blurb: "Cream paper, a photo clipped on, and a few lines in handwriting.",
  slots: [{ x: 300, y: 130, w: 480, h: 560, rot: -3, shadow: 20, mat: { w: 22, color: "#FFFFFF" } }],
  fields: [f("title", "Dear…", "you", 22), f("caption", "Letter", "", 140)],
  under: [{ k: "ruled", x: 0, y: 780, w: QW, h: 520, gap: 60, color: "rgba(120,90,50,.2)" }],
  over: [
    { k: "tape", x: 540, y: 128, w: 190, h: 56, rot: 2, color: "#E8C86A", alpha: 0.75 },
    { k: "text", x: 110, y: 760, t: "Dear {title},", size: 52, color: "#3B2F22", font: "hand" },
    { k: "text", x: 110, y: 840, t: "{caption}", size: 42, color: "#3B2F22", font: "hand", wrap: 860, lh: 60 },
    { k: "text", x: 970, y: 1290, t: "{index}/{total}", size: 26, color: "rgba(59,47,34,.5)", font: "mono", align: "right" },
    { k: "grain", amount: 0.06, seed: 23 },
  ],
};

const boothStrip: Layout = {
  ...base, id: "ca-booth", name: "Booth Frame", w: QW, h: QH, bg: "#F0E4F2", cut: "#ffffff",
  blurb: "A photo-booth look: thick white border, a curtain-red edge and a snap counter.",
  slots: [{ x: 120, y: 130, w: 840, h: 960, mat: { w: 36, color: "#FFFFFF" }, shadow: 26 }],
  fields: [f("title", "Booth name", "PHOTO BOOTH", 20), f("caption", "Line", "", 50)],
  under: [{ k: "rect", x: 0, y: 0, w: 60, h: QH, fill: "#B3263B" }, { k: "rect", x: QW - 60, y: 0, w: 60, h: QH, fill: "#B3263B" }],
  over: [
    { k: "text", x: QW / 2, y: 1190, t: "{title}", size: 52, color: "#3C1F3F", font: "sans", weight: "800", align: "center", track: 10 },
    { k: "text", x: QW / 2, y: 1250, t: "{caption}", size: 32, color: "#6B4A6E", font: "hand", align: "center", wrap: 800 },
    { k: "text", x: QW / 2, y: 1308, t: "SNAP {index} / {total}", size: 24, color: "#8A6E8D", font: "mono", align: "center", track: 6 },
  ],
};

const stickerPack: Layout = {
  ...base, id: "ca-stickerpack", name: "Sticker Pack", w: 1080, h: 1080, bg: "#FFFFFF", cut: "#ffffff",
  blurb: "A die-cut sticker on a bold background with a hand-drawn name label.",
  slots: [{ x: 190, y: 120, w: 700, h: 700, r: 350, shadow: 24 }],
  fields: [f("title", "Label", "PIXI", 22), f("caption", "Small print", "", 40)],
  under: [{ k: "checker", x: 0, y: 0, w: 1080, h: 1080, cell: 60, a: "#FFE066", b: "#FFD84D" }],
  over: [
    { k: "rect", x: 270, y: 880, w: 540, h: 110, r: 55, fill: "#111111" },
    { k: "text", x: 540, y: 955, t: "{title}", size: 54, color: "#FFE066", font: "sans", weight: "900", align: "center", caps: true, track: 4 },
    { k: "doodle", shape: "star", x: 130, y: 160, size: 70, color: "#111111", rot: -12 },
    { k: "doodle", shape: "heart", x: 960, y: 880, size: 70, color: "#E5383B", rot: 10 },
    { k: "text", x: 540, y: 1040, t: "{caption}  ·  {index}/{total}", size: 24, color: "rgba(0,0,0,.55)", font: "mono", align: "center", track: 3 },
  ],
};

export const CAROUSEL_STYLES_3: Layout[] = [chalkboard, blueprint, passport, calendar, gallery, letter, boothStrip, stickerPack];
