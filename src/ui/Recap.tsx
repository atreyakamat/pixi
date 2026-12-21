"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { I } from "./icons";
import { press, snappy, tap } from "./motion";
import { layoutToBlob } from "./layouts";
import { recapStats } from "./meta";
import type { RollShot } from "./Roll";

const W = 1080, H = 1920;

/** Draws the card. Everything on it comes from the roll on this phone; nothing is looked up. */
async function drawCard(c: HTMLCanvasElement, shots: RollShot[], title: string) {
  const st = recapStats(shots);
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, "#14110d"); grad.addColorStop(1, "#050505");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const font = (px: number, w = 600) => `${w} ${px}px -apple-system, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  const text = (s: string, x: number, y: number, px: number, color = "#fff", w = 600, align: CanvasTextAlign = "left") => { g.font = font(px, w); g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };

  text("PIXI", 90, 130, 40, "#ffb347", 800);
  text(title, 90, 210, 64, "#fff", 700);

  // Photo grid: favourites first, then the most recent.
  const pics = [...shots.filter((s) => s.kind === "photo")].sort((a, b) => Number(!!b.liked) - Number(!!a.liked) || b.created - a.created).slice(0, 6);
  const cell = 320, gap = 14, gx = (W - (cell * 3 + gap * 2)) / 2, gy = 290;
  for (const [i, p] of pics.entries()) {
    try {
      const bmp = await createImageBitmap(p.blob);
      const x = gx + (i % 3) * (cell + gap), y = gy + Math.floor(i / 3) * (cell + gap);
      const k = Math.max(cell / bmp.width, cell / bmp.height);
      g.save(); g.beginPath(); g.roundRect(x, y, cell, cell, 18); g.clip();
      g.drawImage(bmp, x + (cell - bmp.width * k) / 2, y + (cell - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      g.restore(); bmp.close();
    } catch { /* an undecodable photo is just left out */ }
  }

  let y = gy + cell * 2 + gap + 190;
  text(String(st.total), 90, y, 230, "#fff", 800);
  text(st.total === 1 ? "shot" : "shots", 90 + g.measureText(String(st.total)).width + 28, y - 18, 64, "rgba(255,255,255,.6)", 500);
  y += 110;
  const line = (label: string, value?: string) => { if (!value) return; text(label.toUpperCase(), 90, y, 30, "rgba(255,255,255,.45)", 600); text(value, 90, y + 64, 60, "#fff", 650); y += 180; };
  line("Favourite look", st.topLook && `${st.topLook[0]}  ·  ${st.topLook[1]}`);
  line("Favourite camera", st.topCamera && `${st.topCamera[0]}  ·  ${st.topCamera[1]}`);
  line("Busiest month", st.busiestMonth && `${st.busiestMonth[0]}  ·  ${st.busiestMonth[1]}`);
  if (st.streak > 1) line("Longest streak", `${st.streak} days in a row`);
  if (st.liked) line("Hearted", `${st.liked}`);
  text("Made on my phone with Pixi", W / 2, H - 80, 34, "rgba(255,255,255,.4)", 500, "center");
}

/** "My roll in review": a shareable 9:16 card of favourites and numbers, for the whole roll or just this year. */
export function Recap({ shots, onClose, onExport, onShare }: {
  shots: RollShot[];
  onClose: () => void;
  onExport: (blobs: Blob[], ext: string) => Promise<void>;
  onShare: (blobs: Blob[], ext: string) => Promise<void>;
}) {
  const year = new Date(Math.max(...shots.map((s) => s.created))).getFullYear();
  const [range, setRange] = useState<"year" | "all">(() => (shots.filter((s) => new Date(s.created).getFullYear() === year).length >= 3 ? "year" : "all"));
  const [busy, setBusy] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const subset = useMemo(() => (range === "year" ? shots.filter((s) => new Date(s.created).getFullYear() === year) : shots), [range, shots, year]);
  const title = range === "year" ? `My ${year} in film` : "My roll in review";
  useEffect(() => { if (cv.current && subset.length) void drawCard(cv.current, subset, title); }, [subset, title]);

  const make = async () => { const c = document.createElement("canvas"); await drawCard(c, subset, title); return layoutToBlob(c, "image/jpeg", 0.92); };
  const run = async (what: "save" | "share") => {
    if (busy || !subset.length) return;
    setBusy(true);
    try { const b = await make(); await (what === "save" ? onExport([b], "jpg") : onShare([b], "jpg")); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black" role="dialog" aria-label="Roll recap">
      <header className="safe-t flex shrink-0 items-center justify-between px-4 pb-2 pt-3">
        <h2 className="text-[1.5rem] font-bold tracking-[-0.02em]">Recap</h2>
        <button onClick={() => { tap(); onClose(); }} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge"><I n="close" className="h-[18px] w-[18px]" w={2.2} /></button>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-2">
        <canvas ref={cv} data-pixi="recap-card" className="max-h-full max-w-full rounded-2xl" style={{ aspectRatio: `${W} / ${H}` }} />
      </div>
      <div className="shrink-0 space-y-3 px-4 pb-4">
        <div className="flex justify-center gap-2" role="group" aria-label="Period">
          {(["year", "all"] as const).map((r) => (
            <button key={r} onClick={() => { tap(); setRange(r); }} aria-pressed={range === r}
              className={`rounded-full px-4 py-2 text-[0.8125rem] font-medium ${range === r ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/75 hw-edge"}`}>{r === "year" ? `${year}` : "All time"}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <motion.button whileTap={press} transition={snappy} onClick={() => run("share")} disabled={busy} aria-label="Share recap" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--hw-chip)] hw-edge disabled:opacity-40"><I n="share" className="h-5 w-5" /></motion.button>
          <motion.button whileTap={press} transition={snappy} onClick={() => run("save")} disabled={busy} className="flex-1 rounded-2xl bg-white py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-40">Save card</motion.button>
        </div>
      </div>
    </div>
  );
}
