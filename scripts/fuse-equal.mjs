// Merged shader passes must give the same picture as one pass per layer, for every look and film stock.
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
fs.writeFileSync("scripts/.fuse-entry.ts", `import { RetroRenderer } from "../src/engine/renderer";
import { PRESETS } from "../src/presets";
import { FILMS } from "../src/presets/films";
(window as unknown as { t: unknown }).t = { RetroRenderer, PRESETS, FILMS };`);
try { await build({ entryPoints: ["scripts/.fuse-entry.ts"], bundle: true, format: "iife", outfile: "/tmp/fuse.js", alias: { "@": "./src" }, logLevel: "error", resolveExtensions: [".ts", ".tsx", ".js"] }); } finally { fs.rmSync("scripts/.fuse-entry.ts", { force: true }); }
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", protocolTimeout: 1800000, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage(); p.on("pageerror", (e) => console.log("PAGEERR:", e.message));
await p.setContent("<body></body>"); await p.addScriptTag({ content: fs.readFileSync("/tmp/fuse.js", "utf8") });
const res = await p.evaluate(() => {
  const { RetroRenderer, PRESETS, FILMS } = window.t;
  const src = document.createElement("canvas"); src.width = 160; src.height = 200; const g = src.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 160, 200); gr.addColorStop(0, "#d8a070"); gr.addColorStop(0.5, "#406080"); gr.addColorStop(1, "#202830"); g.fillStyle = gr; g.fillRect(0, 0, 160, 200);
  g.fillStyle = "#f0e0c0"; g.beginPath(); g.arc(70, 80, 30, 0, 7); g.fill();
  const canvas = document.createElement("canvas"); const r = new RetroRenderer(canvas); const out = document.createElement("canvas"); const og = out.getContext("2d", { willReadFrequently: true });
  const shot = (pr, fuse) => { r.fuse = fuse; r.setSource(src, 160, 200); r.render({ preset: { ...pr, overlays: [] }, intensity: 1, mirror: false, lcd: "off", maxSide: 200, aspect: 0.8, date: new Date(0) }, 1.0); out.width = canvas.width; out.height = canvas.height; og.drawImage(canvas, 0, 0); return og.getImageData(0, 0, out.width, out.height).data; };
  const looks = [...PRESETS, ...FILMS.map((f) => ({ id: "film:" + f.id, name: f.name, family: "t", blurb: "", aspect: 0.8, layers: f.layers }))];
  const bad = []; let fusedLooks = 0, worst = 0;
  for (const l of looks) {
    try {
      const a = shot(l, false), c = shot(l, true); let m = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - c[i]); m = Math.max(m, d); if (d > 3) n++; }
      worst = Math.max(worst, m); // posterise/quantise steps can flip on a rounding hair, so judge by how many values differ, not the single worst
      if (n / a.length > 0.005) bad.push(l.id + ":" + (100 * n / a.length).toFixed(2) + "%");
    } catch (e) { bad.push(l.id + ":ERR " + e.message.slice(0, 120)); }
  }
  return { n: looks.length, worst, bad };
});
console.log(res.n, "looks, worst channel difference", res.worst, res.bad.length ? "BAD " + res.bad.join(" ") : "all match");
await b.close(); process.exit(res.bad.length ? 1 : 0);
