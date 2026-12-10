// What does a person see when the camera is blocked or missing?
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const ctx = b.defaultBrowserContext(); await ctx.overridePermissions("http://localhost:3112", []);
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms));
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError")); });
await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(5000);
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => /start the camera|tap to start/i.test(b.textContent))?.click()); await s(2500);
console.log((await p.evaluate(() => document.body.innerText)).split("\n").filter(Boolean).slice(0, 18).join(" | "));
await p.screenshot({ path: "/tmp/shots/cam-denied.png" });
await b.close();
