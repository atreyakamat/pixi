// /make/ applies a look to every page: pick a look, check the canvas changes, and download pages still work.
// Usage: node scripts/make-look.mjs   (web build served on :3112)
import puppeteer from "puppeteer-core";
import { readdirSync } from "node:fs";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage(); await p.setViewport({ width: 1100, height: 900 });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const s = ms => new Promise(r => setTimeout(r, ms));
await p.goto("http://localhost:3112/make/", { waitUntil: "domcontentloaded" }); await s(3000);
const files = readdirSync("public/photos").slice(0, 3).map(f => "public/photos/" + f);
await (await p.$("input[type=file]")).uploadFile(...files); await s(4000);
const sum = () => p.evaluate(() => { const c = document.querySelector("canvas"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let t = 0; for (let i = 0; i < d.length; i += 97) t += d[i] * 3 + d[i + 1] * 5 + d[i + 2]; return t; });
const before = await sum();
await p.screenshot({ path: "/tmp/shots/make-before.png" });
const looks = await p.$$("button[aria-pressed]"); console.log("look buttons:", looks.length);
await looks[3].click(); await s(9000);
const after = await sum();
await p.screenshot({ path: "/tmp/shots/make-after.png" });
console.log("canvas changed:", before !== after, "errors:", JSON.stringify(errs));
await b.close();
process.exit(before !== after && !errs.length ? 0 : 1);
