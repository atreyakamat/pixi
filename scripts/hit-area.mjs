// Small controls must be tappable out to 44px, and the invisible area must not steal taps from big ones.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Looks").pop()?.click()); await s(1000);
// Settings button is 36x36: a point 3px below its bottom edge, centred, must still hit it.
const r = await p.evaluate(() => { const e = document.querySelector("[aria-label='Settings']").getBoundingClientRect(); const x = e.x + e.width / 2; const y = e.y + e.height + 3; const hit = document.elementFromPoint(x, y); return { w: e.width, h: e.height, hit: hit?.getAttribute("aria-label") ?? hit?.tagName }; });
check(`36px button gets a 44px target (hit below its edge: ${r.hit})`, r.hit === "Settings");
// A big button must not grow: the roll tab bar items are large, a point 3px outside must not hit them.
const big = await p.evaluate(() => { const e = [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Looks").pop().getBoundingClientRect(); const hit = document.elementFromPoint(e.x + e.width / 2, e.y - 3); return { h: e.height, hit: hit?.textContent?.trim() ?? hit?.tagName }; });
check(`big button does not grow (height ${Math.round(big.h)}, above it hits "${big.hit}")`, big.h < 44 || big.hit !== "Looks");
await p.evaluate(() => document.querySelector("[aria-label='Settings']")?.click()); await s(1200);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === "Haptics").scrollIntoView({ block: "center" })); await s(500);
const t = await p.evaluate(() => { const e = [...document.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === "Haptics").getBoundingClientRect(); const hit = document.elementFromPoint(e.x + e.width / 2, e.y + e.height + 5); return { h: e.height, hit: hit?.closest("button")?.getAttribute("aria-label") }; });
check(`31px toggle accepts taps 5px below it (hit: ${t.hit})`, t.hit === "Haptics");
// Slider: the JPEG quality range is 16px tall natively; a point 14px above its centre must still land on it.
await p.evaluate(() => document.querySelector("[aria-label='JPEG quality']")?.scrollIntoView({ block: "center" })); await s(500);
const sl = await p.evaluate(() => { const e = document.querySelector("[aria-label='JPEG quality']"); if (!e) return null; const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2 + 15); return { h: Math.round(r.height), hit: hit?.getAttribute("aria-label") }; });
check(`slider has a 44px target (height ${sl?.h}, hit 15px off-centre: ${sl?.hit})`, sl?.hit === "JPEG quality");
await b.close(); process.exit(ok ? 0 : 1);
