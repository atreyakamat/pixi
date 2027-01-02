// Pictures of the main screens, for looking over a visual change. Needs the app build on :3111.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => { if (m.type() === "error" || /pixi/i.test(m.text())) errs.push(m.text()); });
const s = (ms) => new Promise((r) => setTimeout(r, ms));
await p.evaluateOnNewDocument(() => localStorage.setItem("pixi:onboarded", "1"));
const shot = (n) => p.screenshot({ path: `/tmp/feel-${n}.png` });
const tap = async (re) => { for (let i = 0; i < 50; i++) { if (await p.evaluate((x) => { const r = new RegExp(x, "i"); const el = [...document.querySelectorAll("button")].find((q) => r.test(q.textContent.trim()) || r.test(q.getAttribute("aria-label") || "")); el?.click(); return !!el; }, re.source)) return; await s(200); } errs.push("no button " + re); };
await p.goto("http://localhost:3111", { waitUntil: "domcontentloaded" }); await s(3500); await shot("01-home");
await tap(/^Open Camera$/); await s(60); await shot("02-lens-cover"); await s(5000); await shot("03-camera-hint");
// Swipe the picture: the next look, and its name.
const cdp = await p.createCDPSession(); const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
await touch("touchStart", [[300, 350]]); for (let i = 1; i < 8; i++) { await touch("touchMove", [[300 - i * 18, 350]]); await s(16); } await touch("touchEnd", []); await s(450); await shot("04-swiped");
await s(2500); await tap(/^Show camera controls$/); await s(900); await shot("05-controls"); await tap(/^Hide camera controls$/); await s(500);
for (let i = 0; i < 4; i++) { await tap(/^Take photo$/); await s(4500); }
await shot("06-after-shots");
await tap(/^Open your roll$/); await s(1800); await shot("07-viewer");
await tap(/^Shot details$/); await s(700); await shot("08-details"); await tap(/^Shot details$/); await s(500);
await touch("touchStart", [[320, 420]]); for (let i = 1; i <= 5; i++) { await touch("touchMove", [[320 - i * 24, 420]]); await s(16); } await shot("09-mid-swipe"); await touch("touchEnd", []); await s(900);
await tap(/^Delete$/); await s(700); await shot("10-undo"); await tap(/^Undo$/); await s(900);
await tap(/^Close$/); await s(800); await shot("11-roll");
await tap(/^Looks$/); await s(5000); await shot("12-looks"); await tap(/^Preview photo and maker$/); await s(1200); await shot("13-looks-more");
await tap(/^Home$/); await s(700); await tap(/^Open Edit$/); await s(900); await shot("14-edit"); await tap(/^Edit this photo$/); await s(2500); await shot("15-editor");
await tap(/^Looks$/); await s(300); await p.evaluate(() => document.querySelector('nav[aria-label="Editor tools"] button:last-child').click()); await s(4000); await shot("16-editor-looks");
await tap(/^Close the editor$/); await s(600); await tap(/^Back to home$/); await s(700);
await tap(/^Settings$/); await s(900); await shot("17-settings"); await p.evaluate(() => { const el = [...document.querySelectorAll("button")].find((q) => /^More settings/.test(q.textContent)); el.click(); el.scrollIntoView(); }); await s(700); await shot("18-settings-more");
await p.evaluate(() => { location.reload(); }); await s(3000); await tap(/^Open Carousels$/); await s(2500); await shot("19-carousels");
await tap(/^Use Scrapbook$/); await s(3000); await shot("20-build");
console.log("errors:", JSON.stringify(errs)); await b.close();
