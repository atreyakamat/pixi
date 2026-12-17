// 24/30/60 fps, Cinema quick setup puts letterbox bars on the live picture, and the mixer blends a second look.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const s = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const txt = () => p.evaluate(() => document.body.innerText);
const btn = (t, scope = "button") => p.evaluate((t, scope) => { const e = [...document.querySelectorAll(scope)].find(b => b.textContent.trim() === t || b.getAttribute("aria-label") === t || b.textContent.trim().startsWith(t)); e?.click(); return !!e; }, t, scope);
// mean brightness of the canvas's top and middle rows, read back through a 2D copy
const rows = () => p.evaluate(() => { const c = document.querySelector("canvas[aria-label='Live camera preview']"); const t = document.createElement("canvas"); t.width = 64; t.height = 64; const x = t.getContext("2d"); x.drawImage(c, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; const m = (y) => { let s = 0; for (let i = 0; i < 64; i++) { const k = (y * 64 + i) * 4; s += d[k] + d[k + 1] + d[k + 2]; } return s / 64 / 3; }; return { top: m(1), mid: m(32) }; });
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ saveMode: "manual", sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => document.querySelector("[data-m='video']")?.click()); await s(1500);
await btn("Video pro"); await s(1200);
let t = await txt();
check("quick setups", /Cinema/.test(t) && /Social/.test(t) && /Smooth/.test(t) && /Reels/.test(t));
check("fps 24, 30, 60", await p.evaluate(() => ["24", "30", "60"].every(n => [...document.querySelectorAll("[role=dialog] button")].some(b => b.textContent.trim() === n))));
check("no 25 fps", !(await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].some(b => b.textContent.trim() === "25"))));
const before = await rows();
await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.includes("Cinema") && b.textContent.includes("24 fps"))?.click()); await s(1500);
check("cinema sets 24 fps", await p.evaluate(() => JSON.parse(localStorage.getItem("pixi:vpro:v1") ?? "{}").fps === 24));
await p.keyboard.press("Escape"); await s(1500);
const after = await rows();
check("letterbox bars on the picture", before.top > 8 && after.top < 3 && after.mid > 8);
await p.screenshot({ path: "/tmp/shots/cinema.png" });
// mixer
await p.evaluate(() => document.querySelector("[data-m='photo']")?.click()); await s(1000);
// turn the cinema bars off again so the comparison is about the mix
await p.evaluate(() => { const e = [...document.querySelectorAll("button")].find(b => b.className.includes("flex-col items-center") && b.className.includes("min-w-0")); e?.click(); }); await s(1200);
check("shelf opens", await p.evaluate(() => !!document.querySelector("[role=dialog]")));
await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.trim() === "Style")?.click()); await s(700);
{ const tt = await txt(); if (!/Mix with another look/i.test(tt)) console.log(tt.slice(0,600)); check("mixer section", /Mix with another look/i.test(tt)); }
const m0 = await rows();
await p.evaluate(() => (() => { const h = [...document.querySelectorAll("[role=dialog] h3")].find(x => /mix with/i.test(x.textContent)); const sib = [...h.nextElementSibling.children]; sib[sib.length - 1].click(); })()); await s(700);
await p.evaluate(() => { const r = document.querySelector("input[aria-label='Mix amount']"); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(r, "1"); r.dispatchEvent(new Event("input", { bubbles: true })); }); await s(1800);
console.log("pct", /\d+%\s*\n?[^\n]*Wide/.test(await txt()), (await txt()).match(/\n(\d+)%\n/g)); const m1 = await rows(); console.log(JSON.stringify({m0,m1}));
check("mix changes the picture", Math.abs(m1.mid - m0.mid) > 3);
await p.evaluate(() => { const r = document.querySelector("input[aria-label='Mix amount']"); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(r, "0"); r.dispatchEvent(new Event("input", { bubbles: true })); }); await s(1800);
const m2 = await rows(); console.log(JSON.stringify(m2));
check("mix at 0 is the first look again", Math.abs(m2.mid - m0.mid) < Math.abs(m1.mid - m0.mid));
await p.screenshot({ path: "/tmp/shots/mixer.png" });
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
