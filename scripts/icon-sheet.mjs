// Contact sheet of every icon in src/ui/icons.tsx, to eyeball them. Reads the set straight from the source.
import { readFileSync } from "node:fs"; import puppeteer from "puppeteer-core";
const src = readFileSync(new URL("../src/ui/icons.tsx", import.meta.url), "utf8");
const body = src.slice(src.indexOf("{", src.indexOf("const P")), src.indexOf("};") + 1);
const P = eval("(" + body + ")");
const cells = Object.entries(P).map(([k, d]) => `<div class=c><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg><span>${k}</span></div>`).join("");
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 900, height: 600, deviceScaleFactor: 2 });
await p.setContent(`<style>body{background:#000;margin:0;padding:16px;display:grid;grid-template-columns:repeat(8,1fr);gap:14px;font:12px sans-serif;color:#888}.c{display:flex;flex-direction:column;align-items:center;gap:6px}svg{width:48px;height:48px}</style>${cells}`);
await p.screenshot({ path: process.argv[2] || "/tmp/shots/icons.png", fullPage: true }); await b.close();
