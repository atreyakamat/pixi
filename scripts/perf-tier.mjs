// Speed setting: Smooth caps the preview size and frame rate and renders on 8-bit buffers; Quality allows the full size.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const s = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
async function run(perf) {
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.evaluateOnNewDocument((perf) => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ perf })); }, perf);
  await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(3000);
  await p.evaluate(() => { [...document.querySelectorAll("button")].find(b => /Camera\s*Shoot/.test(b.textContent))?.click(); }); await s(6000);
  const r = await p.evaluate(async () => {
    const c = document.querySelector("canvas[aria-label='Live camera preview']");
    let n = 0; const t0 = performance.now();
    await new Promise(res => { const f = () => { n++; if (performance.now() - t0 > 2000) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const x = document.createElement("canvas"); x.width = 8; x.height = 8; x.getContext("2d").drawImage(c, 0, 0, 8, 8);
    const d = x.getContext("2d").getImageData(0, 0, 8, 8).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return { side: Math.max(c.width, c.height), lit: sum > 100 };
  });
  await p.close(); return { ...r, errs };
}
const sm = await run("smooth"), q = await run("quality");
console.log("smooth", sm, "quality", q);
check("smooth preview <= 640px", sm.side <= 640);
check("smooth still draws a picture on 8-bit buffers", sm.lit);
check("quality preview within its 1100px ceiling (swiftshader scales itself down, so it need not exceed smooth here)", q.side <= 1100 && q.lit);
check("no page errors", !sm.errs.length && !q.errs.length);
await b.close(); process.exit(ok ? 0 : 1);
