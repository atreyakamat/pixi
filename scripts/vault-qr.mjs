// Vault code QR: shown with the code, and a screenshot of it restores the code (round trip). Needs a web build with the vault env vars.
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/fake/convertible.y4m"] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const s = ms => new Promise(r => setTimeout(r, ms)); let ok = true; const check = (n, v) => { console.log(v ? "ok  " : "FAIL", n); if (!v) ok = false; };
const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.evaluateOnNewDocument(() => { localStorage.setItem("pixi:onboarded", "1"); localStorage.setItem("pixi:settings:v1", JSON.stringify({ sound: false })); });
const openSettings = async () => {
  await p.goto("http://localhost:3112/app/", { waitUntil: "domcontentloaded" }); await s(4500);
  await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.textContent.trim() === "Looks").pop()?.click()); await s(800);
  await p.evaluate(() => document.querySelector("[aria-label='Settings']")?.click()); await s(1000);
};
await openSettings();
await p.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Start")?.click());
for (let i = 0; i < 20 && !(await p.$("[data-pixi='vault-qr']")); i++) await s(300);
check("QR shown next to the new code", !!(await p.$("[data-pixi='vault-qr']")));
const code = await p.evaluate(() => document.querySelector("[data-pixi='vault-code']").textContent.trim());
const src = await p.evaluate(() => document.querySelector("[data-pixi='vault-qr']").src);
check("QR is a PNG picture", src.startsWith("data:image/png;base64,"));
fs.writeFileSync("/tmp/vault-qr.png", Buffer.from(src.split(",")[1], "base64"));
// a plain picture with no QR in it
fs.writeFileSync("/tmp/not-a-qr.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
// forget the vault, come back, restore the code from the picture
await p.evaluate(() => localStorage.removeItem("pixi:vault:v1"));
await openSettings();
const input = await p.$("[data-pixi='vault-qr-file']");
check("Scan QR input is there when no vault is on", !!input);
await input.uploadFile("/tmp/not-a-qr.png"); await s(1500);
check("a picture without a QR is refused with a message", (await p.evaluate(() => document.body.innerText)).includes("No Pixi vault QR found"));
await (await p.$("[data-pixi='vault-qr-file']")).uploadFile("/tmp/vault-qr.png");
let val = ""; for (let i = 0; i < 20 && !val; i++) { await s(300); val = await p.evaluate(() => document.querySelector("[aria-label='Vault code']")?.value ?? ""); }
check(`the code comes back exactly from the picture (${val})`, val.replace(/[\s-]/g, "") === code.replace(/[\s-]/g, "") && val.length > 20);
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await b.close(); process.exit(ok ? 0 : 1);
