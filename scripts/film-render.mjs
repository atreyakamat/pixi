// Renders film stocks / looks over real photos into one contact sheet so realism can be judged by eye.
// FILMS=fs-gold-200,s8-warm  PHOTOS=3,4,2  OUT=/tmp/shots/films.png  TIME=0  SIDE=640  node scripts/film-render.mjs
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const dir = "/mnt/user-data/uploads";
const seen = new Set();
const photos = fs.readdirSync(dir).filter((f) => /unsplash\.jpg$/.test(f)).sort().filter((f) => { const k = f.split("-").slice(1).join("-"); if (seen.has(k)) return false; seen.add(k); return true; });
const pick = (process.env.PHOTOS ?? "3,4,2").split(",").map(Number);
const ids = (process.env.FILMS ?? "fs-gold-200").split(",");
const out = process.env.OUT ?? "/tmp/shots/films.png";
const side = Number(process.env.SIDE ?? 640);
const time = Number(process.env.TIME ?? 0);

fs.writeFileSync("scripts/.film-entry.ts", `import { applyLook } from "../src/ui/applyLook";
import { PRESETS } from "../src/presets";
import { FILMS } from "../src/presets/films";
(window as unknown as { t: unknown }).t = { applyLook, PRESETS, FILMS };`);
try {
  await build({ entryPoints: ["scripts/.film-entry.ts"], bundle: true, format: "iife", outfile: "/tmp/film.js", alias: { "@": "./src" }, logLevel: "error", resolveExtensions: [".ts", ".tsx", ".js"] });
} finally { fs.rmSync("scripts/.film-entry.ts", { force: true }); }

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", protocolTimeout: 900000, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage();
p.on("console", (m) => { if (m.type() === "error") console.log("PAGE:", m.text()); });
p.on("pageerror", (e) => console.log("PAGEERR:", e.message));
await p.setContent("<body></body>");
await p.addScriptTag({ content: fs.readFileSync("/tmp/film.js", "utf8") });
const blobs = pick.map((i) => fs.readFileSync(path.join(dir, photos[i])).toString("base64"));
const png = await p.evaluate(async (blobs, ids, side, time) => {
  const { applyLook, PRESETS, FILMS } = window.t;
  const mk = async (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: "image/jpeg" }); };
  const files = await Promise.all(blobs.map(mk));
  const cell = side, cw = Math.round(cell * 0.667), ch = cell;
  const sheet = document.createElement("canvas");
  sheet.width = cw * files.length; sheet.height = ch * ids.length;
  const g = sheet.getContext("2d");
  let row = 0;
  for (const id of ids) {
    const film = FILMS.find((f) => f.id === id);
    const pr = id === "orig" ? null : film ? { id: "t-" + id, name: film.name, family: "t", blurb: "", aspect: 3 / 4, layers: film.layers } : PRESETS.find((x) => x.id === id);
    if (!pr && id !== "orig") throw new Error("no look " + id);
    for (let i = 0; i < files.length; i++) {
      const bmp = await applyLook(files[i], pr, side);
      const dh = ch, dw = Math.min(cw, Math.round(ch * bmp.width / bmp.height));
      g.fillStyle = "#000"; g.fillRect(i * cw, row * ch, cw, ch);
      g.drawImage(bmp, i * cw + (cw - dw) / 2, row * ch, dw, dh);
    }
    g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, row * ch, 190, 22); g.fillStyle = "#fff"; g.font = "14px sans-serif"; g.fillText(id, 6, row * ch + 16);
    row++;
  }
  return sheet.toDataURL("image/png");
}, blobs, ids, side, time);
fs.writeFileSync(out, Buffer.from(png.split(",")[1], "base64"));
console.log("wrote", out);
await b.close();
