// Back/Escape closes the top-most overlay first: viewer, then select mode, then recap.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
for (let i = 0; i < 3; i++) { await (await p.$("[aria-label='Take photo']")).tap(); await s(1800); }
await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Roll").pop()?.click()); await s(1200);
const has = (sel) => p.evaluate(sel => !!document.querySelector(sel), sel);
const esc = async () => { await p.keyboard.press("Escape"); await s(1200); };
// viewer
await p.evaluate(() => document.querySelector("img[loading=lazy]")?.closest("button")?.click()); await s(1200);
check("viewer opens", await has("[aria-label='Close']"));
await esc();
check("Escape closes the viewer", !(await has("[aria-label='Close']")));
// recap over roll
await p.evaluate(() => document.querySelector("[aria-label='Roll recap']")?.click());
for (let i = 0; i < 30 && !(await has("[data-pixi='recap-card']")); i++) await s(300);
check("recap opens", await has("[data-pixi='recap-card']"));
await esc(); check("Escape closes the recap", !(await has("[data-pixi='recap-card']")));
// select mode
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Select")?.click()); await s(500);
check("select mode on", await p.evaluate(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim() === "Cancel")));
await esc(); check("Escape leaves select mode", await p.evaluate(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim() === "Select")));
// nothing open: Escape does nothing and the roll is still showing
await esc();
for (let i = 0; i < 20 && !(await p.evaluate(() => document.body.innerText.includes("3 shots"))); i++) await s(300);
check("Escape with nothing open leaves the roll as it is", await p.evaluate(() => document.body.innerText.includes("3 shots")));
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
