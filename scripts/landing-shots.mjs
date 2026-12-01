// Phone-sized screenshots of the landing page, for review and for the page itself. Web build on :3112.
// Usage: node scripts/landing-shots.mjs [outDir]
import puppeteer from "puppeteer-core";
const out = process.argv[2] || "/tmp/shots";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const errs = []; p.on("pageerror", e => errs.push("PE " + e)); p.on("requestfailed", r => errs.push("RF " + r.url()));
const s = ms => new Promise(r => setTimeout(r, ms));
await p.goto("http://localhost:3112/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.screenshot({ path: `${out}/landing-hero.png` });
const at = async (sel, name, wait = 6000) => { await p.evaluate(x => document.querySelector(x)?.scrollIntoView({ block: "start" }), sel); await s(wait); await p.screenshot({ path: `${out}/${name}.png` }); };
await at("#looks", "landing-looks", 14000);
await p.evaluate(() => window.scrollBy(0, 700)); await s(2500); await p.screenshot({ path: `${out}/landing-looks-2.png` });
await at("#privacy", "landing-privacy", 1500);
await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await s(1500); await p.screenshot({ path: `${out}/landing-footer.png` });
console.log("errors:", JSON.stringify(errs)); await b.close();
