// Renders every look and film stock over real photos and flags the ones that come out too dark, blown out, flat,
// or with dark corners. Run before shipping new looks:  node scripts/looks-audit.mjs   (SIDE=200 PHOTOS=4,2,3)
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const dir = "/mnt/user-data/uploads";
const seen = new Set();
const photos = fs.readdirSync(dir).filter((f) => /unsplash\.jpg$/.test(f)).sort().filter((f) => { const k = f.split("-").slice(1).join("-"); if (seen.has(k)) return false; seen.add(k); return true; });
const pick = (process.env.PHOTOS ?? "4,2,3").split(",").map(Number);
const side = Number(process.env.SIDE ?? 200);
fs.writeFileSync("scripts/.audit-entry.ts", `import { applyLook } from "../src/ui/applyLook";
import { PRESETS } from "../src/presets";
import { FILMS } from "../src/presets/films";
(window as unknown as { t: unknown }).t = { applyLook, PRESETS, FILMS };`);
try { await build({ entryPoints: ["scripts/.audit-entry.ts"], bundle: true, format: "iife", outfile: "/tmp/audit.js", alias: { "@": "./src" }, logLevel: "error", resolveExtensions: [".ts", ".tsx", ".js"] }); } finally { fs.rmSync("scripts/.audit-entry.ts", { force: true }); }
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", protocolTimeout: 1800000, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERR:", e.message));
await p.setContent("<body></body>");
await p.addScriptTag({ content: fs.readFileSync("/tmp/audit.js", "utf8") });
const blobs = pick.map((i) => fs.readFileSync(path.join(dir, photos[i])).toString("base64"));
const rows = await p.evaluate(async (blobs, side) => {
  const { applyLook, PRESETS, FILMS } = window.t;
  const files = blobs.map((b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: "image/jpeg" }); });
  const looks = [...PRESETS.map((x) => ({ id: x.id, pr: x })), ...FILMS.map((f) => ({ id: "film:" + f.id, pr: { id: "t-" + f.id, name: f.name, family: "t", blurb: "", aspect: 3 / 4, layers: f.layers } }))];
  const c = document.createElement("canvas"); const g = c.getContext("2d", { willReadFrequently: true });
  const out = [];
  for (const l of looks) {
    let mean = 0, std = 0, dark = 0, white = 0, corner = 0, n = 0;
    for (const f of files) {
      const bmp = await applyLook(f, l.pr, side);
      c.width = bmp.width; c.height = bmp.height; g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data; const px = d.length / 4;
      let s = 0, s2 = 0, dk = 0, wh = 0;
      for (let i = 0; i < d.length; i += 4) { const y = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255; s += y; s2 += y * y; if (y < 0.03) dk++; if (y > 0.97) wh++; }
      const m = s / px; mean += m; std += Math.sqrt(Math.max(0, s2 / px - m * m)); dark += dk / px; white += wh / px;
      const k = Math.round(c.width * 0.08); const cd = g.getImageData(0, 0, k, k).data; let cs = 0; for (let i = 0; i < cd.length; i += 4) cs += (0.299 * cd[i] + 0.587 * cd[i + 1] + 0.114 * cd[i + 2]) / 255; corner += cs / (cd.length / 4);
      n++; bmp.close();
    }
    out.push({ id: l.id, mean: mean / n, std: std / n, dark: dark / n, white: white / n, corner: corner / n });
  }
  return out;
}, blobs, side);
await b.close();
const flags = [];
for (const r of rows) {
  const why = [];
  if (r.mean < 0.12) why.push(`dark (mean ${r.mean.toFixed(2)})`);
  if (r.mean > 0.85) why.push(`washed out (mean ${r.mean.toFixed(2)})`);
  if (r.std < 0.06) why.push(`flat (contrast ${r.std.toFixed(2)})`);
  if (r.dark > 0.5) why.push(`${Math.round(r.dark * 100)}% crushed black`);
  if (r.white > 0.35) why.push(`${Math.round(r.white * 100)}% blown white`);
  if (r.corner < r.mean * 0.2 && r.mean > 0.2) why.push(`black corners`);
  if (why.length) flags.push(`${r.id}: ${why.join(", ")}`);
}
console.log(`${rows.length} looks checked, ${flags.length} flagged`);
flags.forEach((f) => console.log(" -", f));
fs.writeFileSync("/tmp/shots/looks-audit.json", JSON.stringify(rows));
process.exit(0);
