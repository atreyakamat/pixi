// The camera shelf keeps one height on every tab, and each tab starts at the top.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
await p.evaluate(() => document.querySelector("button.flex.min-w-0.flex-1.flex-col.items-center")?.click()); await s(1200);
const dlg = () => p.evaluate(() => { const d = document.querySelector("[role=dialog][aria-label='Camera shelf']"); if (!d) return null; const r = d.getBoundingClientRect(); const sc = d.querySelector(".overflow-y-auto"); return { h: Math.round(r.height), top: Math.round(r.top), scroll: sc.scrollTop }; });
let base = await dlg(); check("shelf opens", !!base);
const heights = [];
for (const t of ["Cameras", "Lens", "Film", "Style"]) {
  await p.evaluate(t => [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.trim() === t)?.click(), t); await s(900);
  const d = await dlg(); heights.push(d.h); console.log("  ", t, "height", d.h, "top", d.top);
  if (t === "Style") await p.evaluate(() => { document.querySelector("[role=dialog] .overflow-y-auto").scrollTop = 400; });
}
check("same height on all four tabs (" + heights.join(", ") + ")", new Set(heights).size === 1);
await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.trim() === "Cameras")?.click()); await s(900);
check("switching back starts at the top", (await dlg()).scroll === 0);
const sticky = await p.evaluate(() => { await_ = 0; const btn = [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.trim() === "Style"); btn.click(); const sc = document.querySelector("[role=dialog] .overflow-y-auto"); sc.scrollTop = 300; return btn.getBoundingClientRect().top; });
await s(500);
const after = await p.evaluate(() => [...document.querySelectorAll("[role=dialog] button")].find(b => b.textContent.trim() === "Style").getBoundingClientRect().top);
check("tab bar stays pinned while the content scrolls", after > 0 && after < 400);
await p.screenshot({ path: "/tmp/shots/shelf-style.png" });
await b.close(); process.exit(ok ? 0 : 1);
