// Web cloud backup (vault) against a mocked Supabase: turn on, auto-backup a shot, back up roll, restore, delete.
// Needs a web build made with NEXT_PUBLIC_PIXI_STATS_URL/KEY set (any values): see docs/web-launch-checklist.md
import puppeteer from "puppeteer-core";
const HOST = "htgrkrlddcsikxvhyogg.supabase.co";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const errs = []; p.on("pageerror", e => errs.push(String(e)));
const store = new Map(); const calls = [];
await p.setRequestInterception(true);
p.on("request", async (req) => {
  const u = new URL(req.url());
  if (u.host !== HOST) return req.continue();
  const hdr = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" };
  if (req.method() === "OPTIONS") return req.respond({ status: 204, headers: hdr });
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
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ saveMode: "manual", sound: false, develop: false })); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2000);
const openSettings = async () => { await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Looks").pop()?.click()); await s(800); await p.evaluate(() => document.querySelector("[aria-label='Settings']")?.click()); await s(1000); };
await openSettings();
check("Cloud backup group shown on web", /cloud backup/i.test(await txt()));
await clickText("Start"); await s(500);
const code = await p.evaluate(() => document.querySelector("[data-pixi=vault-code]")?.textContent ?? "");
check("a 26-char code is shown once", code.replace(/-/g, "").length === 26 && /^[0-9A-Z-]+$/.test(code));
await clickText("I've saved it"); await s(800);
check("vault is on", (await txt()).includes("photos in the cloud") || (await txt()).includes("photo in the cloud"));
// close settings, take a shot -> auto backup
await clickText("Close settings"); await s(800);
await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Camera").pop()?.click()); await s(800);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
console.log("shutter:", await p.evaluate(() => [...document.querySelectorAll("button")].map(b => b.getAttribute("aria-label")).filter(l => l && /hutter|take|photo|capture/i.test(l)).join(",")));
await (await p.$("[aria-label='Take photo']"))?.tap(); await s(1500); await (await p.$("[aria-label='Take photo']"))?.tap(); for (let i = 0; i < 20 && !calls.includes("pixi_vault_put"); i++) await s(500);
await p.screenshot({ path: "/tmp/shots/vault-after-shot.png" });
console.log("calls:", calls.join(","), "| store:", [...store.entries()].map(([k, v]) => k.slice(0, 4) + ":" + v.size).join(","), "| ls:", await p.evaluate(() => localStorage.getItem("pixi:vault:v1")?.slice(0, 30)));
check("new shot auto-backed up", calls.includes("pixi_vault_put") && [...store.values()][0]?.size === 1);
// code survives reload and is reused
await p.reload({ waitUntil: "domcontentloaded" }); await s(4500);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(1500);
await openSettings();
check("vault remembered after reload", (await txt()).includes("Your vault"));
// delete the local roll copy by simulating a fresh browser: clear IndexedDB roll via Empty the roll is destructive for the test only
await p.evaluate(() => new Promise(r => { const q = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]); q.then(async dbs => { for (const d of dbs) indexedDB.deleteDatabase(d.name); r(); }); }));
await p.reload({ waitUntil: "domcontentloaded" }); await s(4500);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(1500);
await openSettings();
await clickText("Restore");
let seen = ""; for (let i = 0; i < 16 && !/Restored|already here|Nothing could/.test(seen); i++) { await s(250); seen = await txt(); }
console.log("restore toast:", (seen.match(/Restored[^\n]*|Everything in[^\n]*|Nothing could[^\n]*/) ?? ["(none)"])[0], "| gets:", calls.filter(c => c === "pixi_vault_get").length);
check("restore brought the photo back", /Restored 1 photo/.test(seen));
await clickText("Delete the vault and turn off…"); await s(1500);
check("vault deleted on server", store.size === 0);
check("back to Start", (await txt()).includes("Turn on cloud backup"));
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
