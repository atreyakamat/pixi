// Phone-sized screenshots of the app itself (web build on :3112, /app/). A photo stands in for the camera.
// Usage: node scripts/app-shots.mjs [outDir] [fakeVideo.y4m]
import puppeteer from "puppeteer-core";
import { readdirSync } from "node:fs";
const out = process.argv[2] || "/tmp/shots";
const fake = process.argv[3] || "/tmp/fake/convertible.y4m";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream",`--use-file-for-fake-video-capture=${fake}`] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push("PE " + e));
const s = ms => new Promise(r => setTimeout(r, ms));
const click = (re) => p.evaluate(x => { const r = new RegExp(x, "i"); const el = [...document.querySelectorAll("button,a")].find(b => r.test(b.textContent.trim()) || r.test(b.getAttribute("aria-label") || "")); el?.click(); return !!el; }, re.source);
const shot = (n) => p.screenshot({ path: `${out}/app-${n}.png` });
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ saveMode: "manual", sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(7000);
await click(/Tap to start the camera/); await s(4500);
await shot("viewfinder");
await click(/^Looks$/); await s(6000); await shot("looks");
await click(/^Roll$/); await s(1500);
const files = readdirSync("/home/claude/pixi/public/photos").map(f => "/home/claude/pixi/public/photos/" + f);
const input = await p.$("input[type=file]");
if (input) { await input.uploadFile(...files); await s(12000); } else errs.push("no file input on Roll");
await shot("roll");
await p.touchscreen.tap(60, 140); await s(2500); await shot("viewer");
await p.goto("http://localhost:3112/make/", { waitUntil: "domcontentloaded" }); await s(4000);
const mk = await p.$("input[type=file]"); if (mk) { await mk.uploadFile(...files.slice(0, 5)); await s(9000); } else errs.push("no file input on /make/");
await shot("make");
console.log("errors:", JSON.stringify(errs)); await b.close();
