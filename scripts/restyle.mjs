// Restyle: a photo opens the sheet, a new look previews, Save adds a NEW shot, the original stays, and a clean original was kept at capture.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const s = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const txt = () => p.evaluate(() => document.body.innerText);
const poll = async (fn, ms = 40000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn)) return true; await s(500); } return false; };
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ saveMode: "manual", sound: false, develop: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(3000);
const shut = await p.$("button[aria-label*='hutter'], button[aria-label*='Take']"); await shut.tap();
const count = () => p.evaluate(async () => new Promise((res) => { const r = indexedDB.open("pixi"); r.onsuccess = () => { const db = r.result; const q = db.transaction("roll").objectStore("roll").getAll(); q.onsuccess = () => res(q.result.map(x => ({ id: x.id, orig: !!x.orig, look: x.look, film: x.film }))); }; }));
let items = [];
for (let i = 0; i < 40 && items.length < 1; i++) { await s(1000); items = await count(); }
check("photo stored", items.length === 1);
check("clean original kept", items[0]?.orig === true);
await p.evaluate(() => [...document.querySelectorAll("nav button, button")].find(b => b.getAttribute("aria-label") === "Roll" || b.textContent.trim() === "Roll")?.click()); await s(1500);
await p.evaluate(() => document.querySelector("main img")?.closest("button")?.click()); await s(1200);
check("viewer shows Restyle", await p.evaluate(() => !!document.querySelector("[aria-label='Change the look of this photo']")));
await p.evaluate(() => document.querySelector("[aria-label='Change the look of this photo']")?.click()); await s(2500);
check("sheet opens", /Save as new photo/.test(await txt()));
check("says original", /untouched original/.test(await txt()));
await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.trim() === "Films")?.click()); await s(1500);
await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button[aria-label]")].find(b => b.getAttribute("aria-label") === "Gold 200")?.click()); await s(4000);
await p.screenshot({ path: "/tmp/shots/restyle.png" });
check("preview painted", await p.evaluate(() => { const c = document.querySelector("canvas[aria-label^='Preview']"); if (!c || !c.width) return false; const d = c.getContext("2d").getImageData(c.width >> 1, c.height >> 1, 1, 1).data; return d[3] > 0; }));
await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].find(b => /Save as new photo/.test(b.textContent))?.click());
let after = [];
for (let i = 0; i < 40 && after.length < 2; i++) { await s(1000); after = await count(); }
check("a second shot was added", after.length === 2);
check("new shot carries the film name", after.some(x => x.film === "Gold 200"));
check("original shot untouched", after.some(x => x.id === items[0].id && !x.film));
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
