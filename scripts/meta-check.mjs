// Pixi meta: the viewer's Details shows time, file and size, and Settings shows roll stats.
// Usage: node scripts/meta-check.mjs   (web build served on :3112)
import puppeteer from "puppeteer-core";
import { readdirSync } from "node:fs";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const s = ms => new Promise(r => setTimeout(r, ms));
const click = (re) => p.evaluate(x => { const r = new RegExp(x, "i"); const el = [...document.querySelectorAll("button,a")].find(b => r.test(b.textContent.trim()) || r.test(b.getAttribute("aria-label") || "")); el?.click(); return !!el; }, re);
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ saveMode: "manual", sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await click("^Roll$"); await s(1500);
const files = readdirSync("public/photos").slice(0, 4).map(f => "public/photos/" + f);
await (await p.$("input[type=file]")).uploadFile(...files); await s(9000);
await p.touchscreen.tap(60, 140); await s(2000);
await p.evaluate(() => document.querySelector("[aria-label='Shot details']")?.click()); await s(1200);
await p.screenshot({ path: "/tmp/shots/meta-details.png" });
const txt = await p.evaluate(() => document.body.innerText);
const okDetails = /Taken/.test(txt) && /JPEG|JPG|PNG|WEBP/i.test(txt) && /×/.test(txt);
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(4000);
await click("^Looks$"); await s(1500); await click("^Settings$"); await s(1500);
await p.evaluate(() => { const h = [...document.querySelectorAll("h2,h3,p,div")].find(e => e.textContent.trim().toUpperCase() === "PIXI META"); h?.scrollIntoView(); });
await s(800); await p.screenshot({ path: "/tmp/shots/meta-settings.png" });
const st = await p.evaluate(() => /Pixi meta/i.test(document.body.innerText) && /Most used look/.test(document.body.innerText));
console.log("details ok:", okDetails, "settings ok:", st, "errors:", JSON.stringify(errs));
await b.close(); process.exit(okDetails && st && !errs.length ? 0 : 1);
