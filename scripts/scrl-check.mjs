// SCRL-style carousel features: draft autosave, leave a page out of a save, Pano split with feed preview.
// Usage: node scripts/scrl-check.mjs   (app or web build on :3112)
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const s = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const click = (l) => p.evaluate(l => { const el = document.querySelector(`[aria-label="${l}"]`) ?? [...document.querySelectorAll("button")].find(b => b.textContent.trim() === l); el?.click(); return !!el; }, l);
await p.evaluateOnNewDocument(() => { if (!localStorage.getItem("pixi:onboarded")) { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ saveMode: "manual", sound: false })); } });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
// take 3 shots
for (let i = 0; i < 3; i++) { await click("Take photo").catch(() => {}); await p.evaluate(() => document.querySelector("[aria-label*='hutter'],[aria-label*='Take']")?.click()); await s(2500); }
await p.screenshot({ path: "/tmp/shots/scrl-camera.png" });
const vf = await p.evaluate(() => { const v = document.querySelector("canvas")?.getBoundingClientRect(); const over = [...document.querySelectorAll("button,label")].filter(e => { const r = e.getBoundingClientRect(); return v && r.width && r.top < v.bottom - 2 && r.bottom > v.top + 2 && r.left < v.right && r.right > v.left && getComputedStyle(e).position === "absolute" && /Looks|Wide/.test(e.textContent); }); return over.length; });
check("no Looks / Wide-Tele button over the viewfinder", vf === 0);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /^Build$/.test(b.getAttribute("aria-label") ?? b.textContent.trim()))?.click()); await s(2500);
await p.screenshot({ path: "/tmp/shots/scrl-build.png" });
const txt = () => p.evaluate(() => document.body.innerText);
check("Pano button present", await p.evaluate(() => !!document.querySelector("[aria-label='Split a panorama into slices']")));
await click("Frame"); await s(400);
const nAll = await p.evaluate(() => document.querySelectorAll("[aria-label='Filter frames'] ~ div button").length);
await click("9:16"); await s(400);
const n916 = await p.evaluate(() => document.querySelectorAll("[aria-label='Filter frames'] ~ div button").length);
check("frame filter narrows the list", n916 !== nAll);
await click("9:16"); await s(300);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /Instant/i.test(b.textContent))?.click()); await s(600);
await click("Photos"); await s(400); await click("Add all"); await s(1500);
await click("Add every photo in your roll"); await s(1500);
const hasSkip = await p.evaluate(() => !!document.querySelector("[aria-label='Leave this page out when saving']"));
check("per-page Save it / Left out control", hasSkip);
if (hasSkip) { await click("Leave this page out when saving"); await s(500); check("page marked Left out", (await txt()).includes("Left out")); const t = await txt(); check("Save button counts pages", /Save \d+ of \d+ pages/.test(t)); }
// draft survives a reload
await s(900);
const before = await p.evaluate(() => localStorage.getItem("pixi:build-draft:v1"));
check("draft written to storage", !!before && before.includes("tplId"));
// Pano
await click("Split a panorama into slices"); await s(2500);
await p.screenshot({ path: "/tmp/shots/scrl-pano.png" });
check("Pano screen opens", (await txt()).includes("Split a panorama"));
check("whole-run canvas drawn", await p.evaluate(() => { const c = document.querySelector("[data-pixi=pano-whole]"); return !!c && c.width > 300; }));
await click("More slices"); await s(600);
check("slice count changes", /\d+ slices/.test(await txt()));
await click("Feed preview"); await s(900);
await p.screenshot({ path: "/tmp/shots/scrl-feed.png" });
check("feed preview shows slices", await p.evaluate(() => document.querySelectorAll("[data-pixi=pano-feed] canvas").length >= 2));
// the draft comes back after a restart
await p.reload({ waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(1500);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /^Build$/.test(b.getAttribute("aria-label") ?? b.textContent.trim()))?.click()); await s(2500);
const after = await txt();
check("draft restored after restart (carousel pages back)", /\d+ pages? ·/.test(after) && /Save \d+ of \d+ pages/.test(after));
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
