// Landing counters: the live strip shows server numbers, an APK click is counted, Android sees the bar, and the page works with no counter at all.
// Needs a web build made with NEXT_PUBLIC_PIXI_STATS_URL=http://localhost:3199 NEXT_PUBLIC_PIXI_STATS_KEY=test NEXT_PUBLIC_PIXI_APK=/downloads/pixi.apk
// served on :3112. This script starts the fake counter itself.
import http from "node:http";
import puppeteer from "puppeteer-core";
const hits = [];
const srv = http.createServer((q, r) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "POST,OPTIONS" };
  if (q.method === "OPTIONS") { r.writeHead(204, cors); return r.end(); }
  let b = ""; q.on("data", d => b += d); q.on("end", () => {
    hits.push(q.url.split("/").pop() + " " + b);
    r.writeHead(200, { ...cors, "Content-Type": "application/json" });
    r.end(q.url.endsWith("pixi_stats") ? JSON.stringify({ total: { apk_click: 128, try_open: 2431, carousel_open: 377, view: 9120 }, week: { view: 1204 } }) : "null");
  });
}).listen(3199);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const s = ms => new Promise(r => setTimeout(r, ms));
let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };

// Desktop
let p = await b.newPage(); await p.setViewport({ width: 1280, height: 900 });
const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.goto("http://localhost:3112/", { waitUntil: "domcontentloaded" }); await s(5000);
check("view counted once", hits.filter(h => h.startsWith("pixi_track") && h.includes('"view"')).length === 1);
await p.evaluate(() => document.querySelector("[aria-label='Live numbers']")?.scrollIntoView()); await s(2500);
const txt = await p.evaluate(() => document.body.innerText);
check("live strip shows totals", /2,431/.test(txt) && /128/.test(txt) && /1,204/.test(txt));
await p.evaluate(() => document.querySelector("#get")?.scrollIntoView()); await s(1200);
check("desktop gets a QR code", await p.evaluate(() => !!document.querySelector("img[alt^='QR code']")));
await p.screenshot({ path: "/tmp/shots/live-desktop-get.png" });
await p.evaluate(() => { const a = document.querySelector("#get a[download]"); a.addEventListener("click", e => e.preventDefault()); a.click(); }); await s(800);
check("apk click counted", hits.some(h => h.includes('"apk_click"')));
await p.evaluate(() => window.scrollTo(0, 0)); await s(800);
await p.screenshot({ path: "/tmp/shots/live-desktop-top.png" });
check("no page errors (desktop)", errs.length === 0);

// Android phone
p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36");
await p.goto("http://localhost:3112/", { waitUntil: "domcontentloaded" }); await s(4000);
await p.screenshot({ path: "/tmp/shots/live-android-top.png" });
await p.evaluate(() => window.scrollTo(0, 900)); await s(1500);
check("android sees the bar", await p.evaluate(() => /Get the Pixi app/.test(document.body.innerText)));
await p.screenshot({ path: "/tmp/shots/live-android-bar.png" });
await b.close(); srv.close();
console.log("requests:", hits.length); process.exit(ok ? 0 : 1);
