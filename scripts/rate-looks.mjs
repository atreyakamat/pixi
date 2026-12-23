// Renders every look and film stock over reference photos, for rating and before/after checks.
// usage: node scripts/rate-looks.mjs [outDir=/tmp/looks] [side=320] [photos=convertible,palm-tiles,night-portrait] [ids]
// then:  python3 scripts/rate-looks.py /tmp/looks   (prints a natural-ness score per look; see src/presets/rank.ts)
// Chrome: set CHROME=/path/to/chrome (defaults to /usr/bin/google-chrome).
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";
const srcDir = path.resolve("src");
const [outDir = "/tmp/looks", sideS = "320", photosCsv = "convertible,palm-tiles,night-portrait", idsCsv] = process.argv.slice(2);
const side = Number(sideS);
const photos = photosCsv.split(",").map((n) => (n.includes("/") ? n : `public/photos/${n}.jpg`));
fs.mkdirSync(outDir, { recursive: true });
const entry = `scripts/.rate-entry-${process.pid}.ts`;
fs.writeFileSync(entry, `import { applyLook } from "${srcDir}/ui/applyLook";
import { PRESETS } from "${srcDir}/presets";
import { FILMS } from "${srcDir}/presets/films";
(window as any).t = { applyLook, PRESETS, FILMS };`);
await build({ entryPoints: [entry], bundle: true, format: "iife", outfile: `/tmp/bundle-${process.pid}.js`, alias: { "@": srcDir }, logLevel: "error", resolveExtensions: [".ts", ".tsx", ".js"] });
fs.rmSync(entry);
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", headless: true, protocolTimeout: 3600000, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERR:", e.message));
p.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE:", m.text()); });
await p.setContent("<body></body>");
await p.addScriptTag({ content: fs.readFileSync(`/tmp/bundle-${process.pid}.js`, "utf8") });
const blobs = photos.map((f) => fs.readFileSync(f).toString("base64"));
const meta = await p.evaluate(() => {
  const { PRESETS, FILMS } = window.t;
  return [...PRESETS.map((x, i) => ({ id: x.id, name: x.name, family: x.family, idx: i, kind: "look" })), ...FILMS.map((f, i) => ({ id: "film:" + f.id, name: f.name, family: "Film stock: " + f.kind, idx: i, kind: "film" }))];
});
fs.writeFileSync(path.join(outDir, "meta.json"), JSON.stringify(meta, null, 1));
fs.writeFileSync(path.join(outDir, "photos.json"), JSON.stringify(photos.map((f) => path.resolve(f))));
const want = idsCsv ? new Set(idsCsv.split(",")) : null;
const ids = meta.map((m) => m.id).filter((id) => !want || want.has(id));
for (let i = 0; i < ids.length; i += 10) {
  const chunk = ids.slice(i, i + 10);
  const res = await p.evaluate(async (blobs, side, chunk) => {
    const { applyLook, PRESETS, FILMS } = window.t;
    const files = blobs.map((b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: "image/jpeg" }); });
    const c = document.createElement("canvas"); const g = c.getContext("2d");
    const out = {};
    for (const id of chunk) {
      let pr;
      if (id.startsWith("film:")) { const f = FILMS.find((x) => "film:" + x.id === id); pr = { id: "t-" + f.id, name: f.name, family: "t", blurb: "", layers: f.layers }; }
      else pr = PRESETS.find((x) => x.id === id);
      pr = { ...pr, overlays: [] };
      out[id] = [];
      for (const f of files) {
        const bmp = await applyLook(f, pr, side);
        c.width = bmp.width; c.height = bmp.height; g.drawImage(bmp, 0, 0); bmp.close();
        out[id].push(c.toDataURL("image/png"));
      }
    }
    return out;
  }, blobs, side, chunk);
  for (const [id, urls] of Object.entries(res)) urls.forEach((u, k) => fs.writeFileSync(path.join(outDir, `${id.replace(":", "_")}__${k}.png`), Buffer.from(u.split(",")[1], "base64")));
  process.stdout.write(`${Math.min(i + 10, ids.length)}/${ids.length} `);
}
await b.close();
console.log("done");
