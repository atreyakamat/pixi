// Walks each screen at phone size and reports: tap targets under 40px, icon-only buttons with no label, horizontal overflow.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms));
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
for (let i = 0; i < 3; i++) { await (await p.$("[aria-label='Take photo']"))?.tap(); await s(1600); }
const audit = (name) => p.evaluate((name) => {
  const out = { name, small: [], unlabeled: [], low: [], overflow: document.documentElement.scrollWidth - window.innerWidth };
  // Text contrast against the app's near-black background (#0b0b0d), composited from the colour's alpha.
  const lum = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgL = lum(11, 11, 13);
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const g = cv.getContext("2d", { willReadFrequently: true });
  for (const el of document.querySelectorAll("body *")) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden") continue;
    g.fillStyle = "rgb(11,11,13)"; g.fillRect(0, 0, 1, 1); g.fillStyle = cs.color; g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data; const L = lum(d[0], d[1], d[2]);
    const ratio = (L + 0.05) / (bgL + 0.05);
    if (ratio < 4.5 && !el.closest("[disabled]")) out.low.push(`${ratio.toFixed(1)} "${el.textContent.trim().slice(0, 26)}"`);
  }
  for (const el of document.querySelectorAll("button, a, [role=button], input, select")) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.opacity === "0") continue;
    const label = el.getAttribute("aria-label") || el.textContent.trim() || el.getAttribute("title") || el.getAttribute("placeholder");
    if (Math.min(r.width, r.height) < 40) out.small.push(`${label || "?"} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (!label) out.unlabeled.push(el.outerHTML.slice(0, 90));
  }
  return out;
}, name);
const nav = async (t) => { await p.evaluate(t => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === t).pop()?.click(), t); await s(1200); };
const results = [];
results.push(await audit("camera"));
for (const v of ["Looks", "Roll", "Build"]) { await nav(v); results.push(await audit(v)); }
await nav("Looks"); await p.evaluate(() => document.querySelector("[aria-label='Settings']")?.click()); await s(1200); results.push(await audit("settings"));
for (const r of results) { console.log(`\n== ${r.name}  overflow:${r.overflow}  small:${r.small.length}  unlabeled:${r.unlabeled.length}  lowContrast:${r.low.length}`);
  r.low.slice(0, 6).forEach(x => console.log("  low    ", x)); r.small.slice(0, 14).forEach(x => console.log("  small  ", x)); r.unlabeled.slice(0, 6).forEach(x => console.log("  nolabel", x)); }
await b.close();
