// Backup retry: shots taken while the cloud is unreachable get a tick once it comes back, with no taps.
// Needs a web build made with NEXT_PUBLIC_PIXI_STATS_URL/KEY set (any values): see docs/web-launch-checklist.md
import puppeteer from "puppeteer-core";
const HOST = "htgrkrlddcsikxvhyogg.supabase.co";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const store = new Map(); const calls = []; let down = true;
await p.setRequestInterception(true);
p.on("request", async (req) => {
  const u = new URL(req.url());
  if (u.host !== HOST) return req.continue();
  const hdr = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
  if (req.method() === "OPTIONS") return req.respond({ status: 204, headers: hdr });
  if (down && u.pathname.includes("pixi_vault_put")) return req.respond({ status: 503, headers: hdr, body: "{}" });
  const fn = u.pathname.split("/").pop(); const body = JSON.parse(req.postData() || "{}"); calls.push(fn);
  const vault = () => { const k = (body.secret ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!store.has(k)) store.set(k, new Map()); return store.get(k); };
  let out = null;
  if (fn === "pixi_vault_put") { const v = vault(); v.set(body.photo_id, { data: body.data_b64, meta: body.meta }); out = { ok: true, count: v.size, bytes: 1 }; }
  else if (fn === "pixi_vault_list") out = [...vault().entries()].map(([id, x]) => ({ id, created: new Date().toISOString(), bytes: 1, meta: x.meta }));
  else if (fn === "pixi_vault_get") out = vault().get(body.photo_id)?.data ?? null;
  else if (fn === "pixi_vault_destroy") { const k = (body.secret ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""); out = store.delete(k); }
  else if (fn === "pixi_track") out = null; else if (fn === "pixi_stats") out = { total: {}, week: {} };
  req.respond({ status: 200, headers: hdr, body: JSON.stringify(out) });
});
p.on("dialog", d => d.accept());
const txt = () => p.evaluate(() => document.body.innerText);
const clickText = (t) => p.evaluate(t => { const el = [...document.querySelectorAll("button")].find(b => b.textContent.trim() === t || b.getAttribute("aria-label") === t); el?.click(); return !!el; }, t);
const bottom = (t) => p.evaluate(t => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === t).pop()?.click(), t);
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false, develop: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2000);
await bottom("Looks"); await s(800); await p.evaluate(() => document.querySelector("[aria-label='Settings']")?.click()); await s(1000);
await clickText("Start"); await s(500); await clickText("I've saved it"); await s(800);
await clickText("Close settings"); await s(800);
await bottom("Camera"); await s(800);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
for (let i = 0; i < 2; i++) { await (await p.$("[aria-label='Take photo']")).tap(); await s(1800); }
await bottom("Roll"); await s(1200);
check("no ticks while the cloud is down", (await p.$$("[aria-label='Backed up']")).length === 0);
down = false;
await p.evaluate(() => window.dispatchEvent(new Event("online")));
for (let i = 0; i < 20 && (await p.$$("[aria-label='Backed up']")).length < 2; i++) await s(500);
check("both photos get a tick after reconnect", (await p.$$("[aria-label='Backed up']")).length === 2);
check("vault holds 2 photos", [...store.values()][0]?.size === 2);
await p.screenshot({ path: "/tmp/shots/roll-backed-up.png" });
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
