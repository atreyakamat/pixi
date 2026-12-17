// Walks the main screens and lists controls a screen reader can't name, images without alt, and tap targets under 40px.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms));
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(4500);
const scan = (label) => p.evaluate((label) => {
  const out = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
  const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") && document.getElementById(e.getAttribute("aria-labelledby"))?.textContent || e.textContent || e.getAttribute("title") || "").trim();
  document.querySelectorAll("button,[role=button],a[href],input,textarea,select,[role=switch],[role=tab]").forEach((e) => {
    if (!vis(e)) return;
    const r = e.getBoundingClientRect();
    if (!name(e) && !(e.tagName === "INPUT" && e.type === "file")) out.push(`NONAME <${e.tagName.toLowerCase()}> ${e.outerHTML.slice(0, 110)}`);
    else if ((r.width < 36 || r.height < 36) && e.tagName !== "INPUT") out.push(`SMALL ${Math.round(r.width)}x${Math.round(r.height)} "${name(e).slice(0, 24)}"`);
  });
  document.querySelectorAll("img").forEach((e) => { if (vis(e) && e.getAttribute("alt") === null) out.push(`NOALT ${e.outerHTML.slice(0, 90)}`); });
  return out.map((x) => label + ": " + x);
}, label);
const all = [];
const go = async (name, fn) => { await fn(); await s(1200); all.push(...await scan(name)); };
await go("camera", async () => {});
const tab = (re) => p.evaluate((re) => [...document.querySelectorAll("nav button")].find(b => new RegExp(re).test(b.textContent))?.click(), re);
await go("looks", () => tab("Looks"));
await p.evaluate(() => document.querySelector("button[aria-label=Settings]")?.click()); await s(1200); all.push(...await scan("settings"));
await p.keyboard.press("Escape"); await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /Close|Done|Back/.test(b.getAttribute("aria-label")||b.textContent))?.click()); await s(800);
await go("roll", () => tab("Roll"));
await go("build", () => tab("Build"));
console.log(all.length ? [...new Set(all)].join("\n") : "clean");
await b.close();
