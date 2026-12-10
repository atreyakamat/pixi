// The first saved photo shows one tip; later photos do not.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
const tip = () => p.evaluate(() => document.body.innerText.includes("Tap Build to turn photos into a carousel"));
check("no tip before any photo", !(await tip()));
await (await p.$("[aria-label='Take photo']")).tap();
for (let i = 0; i < 20 && !(await tip()); i++) await s(300);
console.log("flag:", await p.evaluate(() => localStorage.getItem("pixi:first-tip")), "| text:", (await p.evaluate(() => document.body.innerText)).replace(/\n/g, " ").slice(0, 160));
check("tip after the first photo", await tip());
for (let i = 0; i < 40 && (await tip()); i++) await s(500); check("tip fades away", !(await tip()));
await (await p.$("[aria-label='Take photo']")).tap(); await s(1500);
for (let i = 0; i < 30 && (await p.evaluate(() => document.body.innerText.match(/\d+ shots?/)?.[0] ?? "")) === ""; i++) await s(200);
await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Roll").pop()?.click());
let n = ""; for (let i = 0; i < 30 && !/2 shots/.test(n); i++) { await s(300); n = await p.evaluate(() => document.body.innerText); }
check("the second tap was not blocked by the tip: 2 shots saved", /2 shots/.test(n));
check("no tip after the second photo", !(await tip()));
await b.close(); process.exit(ok ? 0 : 1);
