// How long the main thread is stuck while someone uses the screens that used to stutter. The phone is imitated by
// slowing the processor four times, so the numbers are for comparing two builds, not for quoting as a phone's speed.
//   node scripts/smooth-check.mjs http://localhost:3111 [another build to compare]
import puppeteer from "puppeteer-core";
const s = (ms) => new Promise((r) => setTimeout(r, ms));
const SHOTS = 240;

async function measure(url) {
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:hint-swipe", "1");
    window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true });
  });
  await p.goto(url, { waitUntil: "domcontentloaded" }); await s(1500);
  // A roll of photos, put straight into the store the app reads.
  await p.evaluate(async (n) => {
    const c = document.createElement("canvas"); c.width = 900; c.height = 1200; const g = c.getContext("2d");
    const mk = async (i, w, h) => { c.width = w; c.height = h; const d = g.createLinearGradient(0, 0, w, h); d.addColorStop(0, `hsl(${i * 37 % 360} 60% 60%)`); d.addColorStop(1, `hsl(${i * 53 % 360} 50% 25%)`); g.fillStyle = d; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = `${w / 4}px sans-serif`; g.fillText(String(i), w / 4, h / 2); return new Promise((r) => c.toBlob(r, "image/jpeg", 0.8)); };
    const db = await new Promise((ok, no) => { const q = indexedDB.open("pixi"); q.onsuccess = () => ok(q.result); q.onerror = no; });
    const blobs = []; for (let i = 0; i < 12; i++) blobs.push([await mk(i, 900, 1200), await mk(i, 240, 320)]);
    const tx = db.transaction("roll", "readwrite");
    for (let i = 0; i < n; i++) { const [blob, thumb] = blobs[i % 12]; tx.objectStore("roll").put({ id: `seed${i}`, kind: "photo", ext: "jpg", blob, thumb, created: Date.now() - i * 4e6, look: "Seed", camera: "Test", exported: true }); }
    await new Promise((r) => { tx.oncomplete = r; });
  }, SHOTS);
  await p.reload({ waitUntil: "domcontentloaded" });
  const cdp = await p.createCDPSession();
  const tapNow = (re) => p.evaluate((x) => { const r = new RegExp(x, "i"); const el = [...document.querySelectorAll("button")].find((q) => r.test(q.textContent.trim()) || r.test(q.getAttribute("aria-label") || "")); el?.click(); return !!el; }, re.source);
  const waitTap = async (re) => { for (let i = 0; i < 60; i++) { if (await tapNow(re)) return true; await s(200); } throw new Error("no button " + re); };
  const R = {};
  /** Runs something, then adds up how far past 50 ms each stall ran, and finds the longest one. */
  const during = async (name, run, settle = 900) => {
    const t0 = await p.evaluate(() => performance.now());
    await run(); await s(settle);
    const l = await p.evaluate((t) => window.__long.filter((x) => x[0] + x[1] >= t).map((x) => x[1]), t0);
    R[name] = { stuckMs: Math.round(l.reduce((n, d) => n + Math.max(0, d - 50), 0)), longestMs: Math.round(Math.max(0, ...l)) };
  };
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });

  await waitTap(/^Roll$/); await s(2500); await waitTap(/^Home$/); await s(800);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await during("open roll, 240 photos", () => waitTap(/^Roll$/), 1500);
  await during("open a photo", () => waitTap(/^Open photo/));
  await during("pinch the photo", async () => { await touch("touchStart", [[150, 400], [240, 400]]); for (let i = 1; i <= 24; i++) { await touch("touchMove", [[150 - i * 3, 400], [240 + i * 3, 400]]); await s(16); } await touch("touchEnd", []); }, 600);
  await during("pinch back", async () => { await touch("touchStart", [[80, 400], [310, 400]]); for (let i = 1; i <= 24; i++) { await touch("touchMove", [[80 + i * 4, 400], [310 - i * 4, 400]]); await s(16); } await touch("touchEnd", []); }, 600);
  await during("swipe through four photos", async () => { for (let k = 0; k < 4; k++) { await touch("touchStart", [[320, 420]]); for (let i = 1; i <= 10; i++) { await touch("touchMove", [[320 - i * 24, 420]]); await s(12); } await touch("touchEnd", []); await s(450); } }, 500);
  R.swiped = await p.evaluate(() => document.body.innerText.match(/(\d+) of \d+/)?.[1]);
  await waitTap(/^Close$/); await s(600);
  await during("open looks", () => waitTap(/^Looks$/), 2500);
  await during("search looks", async () => { await p.focus('input[aria-label="Search looks"]'); for (const k of "gold") { await p.keyboard.press(k); await s(120); } }, 800);
  await waitTap(/^Home$/); await s(700); await waitTap(/^Open Edit$/); await s(900); await waitTap(/^Edit this photo$/); await s(3000);
  // The editor's slider: does the plain photo show through between steps?
  await p.evaluate(() => {
    window.__flick = { frames: 0, plain: 0, run: true };
    const t = document.createElement("canvas"); t.width = t.height = 4; const g = t.getContext("2d", { willReadFrequently: true });
    const read = () => { const c = document.querySelector('canvas[aria-label="Edited photo"]'); if (!c?.width) return null; g.drawImage(c, c.width * 0.1, c.height * 0.1, 8, 8, 0, 0, 4, 4); const d = g.getImageData(0, 0, 4, 4).data; return (d[0] + d[1] + d[2]) / 3; };
    const plain = read(); window.__flick.base = plain;
    const f = () => { if (!window.__flick.run) return; const v = read(); window.__flick.frames++; if (window.__flick.edited && Math.abs(v - plain) < 1.5) window.__flick.plain++; if (Math.abs(v - plain) > 12) window.__flick.edited = true; requestAnimationFrame(f); }; f();
  });
  await during("drag an editor slider", async () => {
    const box = await p.evaluate(() => { const r = document.querySelector('input[aria-label="Brightness"]').getBoundingClientRect(); return [r.x, r.y + r.height / 2, r.width]; });
    await p.evaluate(async () => { const el = document.querySelector('input[aria-label="Brightness"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; for (let i = 0; i < 40; i++) { set.call(el, String(0.4 + (i % 20) * 0.02)); el.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 40)); } });
    return box;
  }, 1200);
  R.flicker = await p.evaluate(() => { window.__flick.run = false; return `${window.__flick.plain} of ${window.__flick.frames} frames showed the unedited photo`; });
  R.errors = errs.length;
  await b.close();
  return R;
}

const urls = process.argv.slice(2); if (!urls.length) urls.push("http://localhost:3111");
const out = []; for (const u of urls) out.push(await measure(u));
console.log(JSON.stringify(out.length > 1 ? { [urls[0]]: out[0], [urls[1]]: out[1] } : out[0], null, 1));
// A wide gate: it should catch a screen that freezes again, not a busy runner.
const bad = Object.entries(out[0]).filter(([, v]) => v && typeof v === "object" && v.longestMs > 1500).map(([k]) => k);
if (bad.length || out[0].errors) { console.error("FAILED:", bad.join(", ") || "page errors"); process.exit(1); }
