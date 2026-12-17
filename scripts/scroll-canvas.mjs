// Scroll canvas on /make: add photos, arrange them, drag one, check seam burn paints across a page boundary,
// download pages, and record a vertical reel.
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const dir = "/mnt/user-data/uploads";
const files = fs.readdirSync(dir).filter((f) => /unsplash\.jpg$/.test(f)).sort().slice(0, 4).map((f) => `${dir}/${f}`);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const s = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const btn = (re) => p.evaluate((x) => { const r = new RegExp(x, "i"); const e = [...document.querySelectorAll("[role=dialog] button, [role=dialog] [role=tab]")].find(b => r.test(b.textContent.trim()) || r.test(b.getAttribute("aria-label") || "")); e?.click(); return !!e; }, re.source);
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); window.__dl = []; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__dl.push(this.download); else c.call(this); }; });
await p.goto("http://localhost:3112/make/", { waitUntil: "domcontentloaded" }); await s(2500);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /Scroll canvas/.test(b.textContent))?.click()); await s(800);
check("dialog opens", await p.evaluate(() => !!document.querySelector("[role=dialog][aria-label='Scroll canvas']")));
const input = await p.$("[role=dialog] input[type=file]"); await input.uploadFile(...files); await s(2500);
check("photos in tray", await p.evaluate(() => document.querySelectorAll("[role=dialog] button[aria-pressed=true][aria-label='Use this photo']").length) === files.length);
await btn(/^Straddle$/); await s(1200);
await btn(/^Style$/); await btn(/^Nothing$/); await s(300); await btn(/^Photos$/); await s(600);
const info = () => p.evaluate(() => { const c = document.querySelector("[data-pixi=scroll-canvas]"); return { w: c.width, h: c.height, cw: c.getBoundingClientRect().width, pages: document.body.innerText.match(/(\d+) pages/)?.[1] }; });
let i = await info();
check("straddle makes n+1 pages", i.pages === String(files.length + 1));
check("canvas is wide", i.cw > 390 * 3);
await p.evaluate(() => document.querySelector("[data-pixi=scroll-box]").scrollLeft = 0);
await p.screenshot({ path: "/tmp/shots/scroll-1.png" });
// drag the first photo
const before = await p.evaluate(() => document.querySelector("[data-pixi=scroll-canvas]").toDataURL().length);
const r = await p.evaluate(() => { const c = document.querySelector("[data-pixi=scroll-canvas]").getBoundingClientRect(); return { x: c.left + c.width / (Number(document.body.innerText.match(/(\d+) pages/)[1])) , y: c.top + c.height / 2 }; });
await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y - 40, { steps: 5 }); await p.mouse.up(); await s(600);
const after = await p.evaluate(() => document.querySelector("[data-pixi=scroll-canvas]").toDataURL().length);
check("dragging moves a photo", before !== after);
check("edit controls shown for selection", await p.evaluate(() => !!document.querySelector("[role=dialog] input[aria-label=Rotate]")));
// seam burn toggles (it was switched off for the seam-continuity check above)
await btn(/^Style$/); await s(300);
const noBurn = await p.evaluate(() => document.querySelector("[data-pixi=scroll-canvas]").toDataURL().length);
await btn(/^Film burn$/); await s(700);
const withBurn = await p.evaluate(() => document.querySelector("[data-pixi=scroll-canvas]").toDataURL().length);
check("seam burn changes the picture", withBurn !== noBurn);
await btn(/^Photos$/); await s(300); await btn(/^Polaroids$/); await s(1000);
await p.screenshot({ path: "/tmp/shots/scroll-2.png" });
// pages download
await btn(/^Download \d+ pages/); await s(5000);
check("pages downloaded", await p.evaluate(() => window.__dl.filter(n => /\.(jpg|png|webp)$/.test(n)).length) >= 3);
// reel
await btn(/^Reel$/); await s(300); await btn(/^24 fps$/); await btn(/Make vertical reel/);
await s(14000);
const dl = await p.evaluate(() => window.__dl);
check("reel downloaded", dl.some(n => /pixi-reel\.(mp4|webm)$/.test(n)));
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
