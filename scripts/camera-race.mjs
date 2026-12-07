// Rapid double flip must not leave two live camera streams open, and a stolen camera is recovered.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); window.__streams = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const st = await g(c); window.__streams.push(st); return st; }; });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(6000);
const live = () => p.evaluate(() => window.__streams.flatMap(s => s.getVideoTracks()).filter(t => t.readyState === "live").length);
check("one live track at start", (await live()) === 1);
await p.evaluate(() => { const f = document.querySelector("[aria-label*='lip']"); f?.click(); f?.click(); f?.click(); }); await s(4000);
check("after triple flip tap still one live track", (await live()) === 1);
// steal the camera: end the live track as the OS would
await p.evaluate(() => { const t = window.__streams.flatMap(s => s.getVideoTracks()).find(t => t.readyState === "live"); t.stop(); t.dispatchEvent(new Event("ended")); }); for (let i = 0; i < 20 && (await live()) < 1; i++) await s(500);
check("camera recovered after being taken", (await live()) >= 1);
await b.close(); process.exit(ok ? 0 : 1);
