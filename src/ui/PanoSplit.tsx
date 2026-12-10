"use client";
/* eslint-disable @next/next/no-img-element -- previews are object urls */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { layoutToBlob } from "./layouts";
import { I } from "./icons";
import { press, snappy, tap } from "./motion";
import { ext, mime, type Settings } from "./settings";
import type { BuildSource } from "./BuildStudio";
import { useBack } from "./back";

/** Slice sizes Instagram takes in a feed (1:1, 4:5) and in a story (9:16). */
const RATIOS = [
  { id: "45", label: "4:5", w: 1080, h: 1350 },
  { id: "11", label: "1:1", w: 1080, h: 1080 },
  { id: "916", label: "9:16", w: 1080, h: 1920 },
] as const;
type RatioId = (typeof RATIOS)[number]["id"];

const MIN = 2, MAX = 10;

/** One photo, cut into 2–10 slices that swipe together as a seamless carousel. */
export function PanoSplit({ photos, settings, onClose, onExport, onShare, download }: {
  /** The web page saves by downloading, so the button says so. */
  download?: boolean;
  photos: BuildSource[];
  settings: Settings;
  onClose: () => void;
  onExport: (blobs: Blob[], extension: string) => Promise<void>;
  onShare: (blobs: Blob[], extension: string) => Promise<void>;
}) {
  useBack(true, onClose);
  const [local, setLocal] = useState<BuildSource[]>([]);
  const all = useMemo(() => [...local, ...photos], [local, photos]);
  const [pick, setPick] = useState<string | null>(all[0]?.id ?? null);
  const [ratio, setRatio] = useState<RatioId>("45");
  const [count, setCount] = useState(0); // 0 = work it out from the photo's shape
  const [pos, setPos] = useState(0.5);
  const [feed, setFeed] = useState(false);
  const [busy, setBusy] = useState("");
  const [bad, setBad] = useState(false);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);

  const r = RATIOS.find((x) => x.id === ratio)!;
  const src = all.find((p) => p.id === pick) ?? null;

  useEffect(() => {
    let dead = false;
    if (!src) return;
    void createImageBitmap(src.blob).then((b) => { if (dead) b.close(); else { setBad(false); setBmp((old) => { old?.close(); return b; }); } }).catch(() => { if (!dead) { setBad(true); setBmp((old) => { old?.close(); return null; }); } });
    return () => { dead = true; };
  }, [src]);
  useEffect(() => () => { bmp?.close(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, [bmp]);

  // As many slices as the photo's own shape asks for, unless the person chooses a number.
  const auto = bmp ? Math.min(MAX, Math.max(MIN, Math.round(bmp.width / bmp.height / (r.w / r.h)))) : 3;
  const n = count || auto;
  const W = n * r.w, H = r.h;

  /** Draws slice k (or the whole run when k is -1) at a scale, with the photo covering the full canvas. */
  const paint = useCallback((c: HTMLCanvasElement, k: number, scale: number, lines: boolean) => {
    if (!bmp) return;
    const sw = Math.round(r.w * scale), sh = Math.round(r.h * scale);
    c.width = k < 0 ? sw * n : sw; c.height = sh;
    const g = c.getContext("2d"); if (!g) return;
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    const cover = Math.max((sw * n) / bmp.width, sh / bmp.height);
    const dw = bmp.width * cover, dh = bmp.height * cover;
    const ox = (sw * n - dw) * pos, oy = (sh - dh) * pos;
    g.drawImage(bmp, ox - (k < 0 ? 0 : k * sw), oy, dw, dh);
    if (lines && k < 0) {
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = Math.max(1, 2 * scale); g.setLineDash([10 * scale, 8 * scale]);
      for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(i * sw, 0); g.lineTo(i * sw, sh); g.stroke(); }
    }
  }, [bmp, n, r, pos]);

  const whole = useRef<HTMLCanvasElement>(null);
  const slices = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => {
    if (!bmp) return;
    if (!feed && whole.current) paint(whole.current, -1, 0.22, true);
    if (feed) slices.current.forEach((c, k) => { if (c && k < n) paint(c, k, 0.3, false); });
  }, [bmp, feed, n, paint]);

  const run = async (what: "export" | "share") => {
    if (!bmp) return;
    setBusy("Cutting…");
    try {
      const out: Blob[] = [];
      const c = document.createElement("canvas");
      for (let k = 0; k < n; k++) {
        setBusy(`Slice ${k + 1} of ${n}…`);
        paint(c, k, 1, false);
        out.push(await layoutToBlob(c, mime(settings), settings.quality));
      }
      await (what === "export" ? onExport(out, ext(settings)) : onShare(out, ext(settings)));
    } catch { setBusy("That didn't finish. Try fewer slices."); await new Promise((r) => setTimeout(r, 1800)); }
    finally { setBusy(""); }
  };

  const addLocal = (files: FileList | null) => {
    const f = files?.[0]; if (!f) return;
    const url = URL.createObjectURL(f); urls.current.push(url);
    const item: BuildSource = { id: `pano-${Date.now()}`, url, blob: f, kind: "photo" };
    setLocal((l) => [item, ...l]); setPick(item.id); setCount(0);
  };

  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[0.8125rem] font-medium ${on ? "bg-white text-black" : "bg-white/[0.08] text-white/80"}`;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black" role="dialog" aria-label="Split a panorama">
      <header className="safe-t flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-3">
        <div className="min-w-0">
          <h2 className="text-[1.5rem] font-bold leading-none tracking-[-0.02em]">Split a panorama</h2>
          <p className="mt-1 truncate text-[0.75rem] text-white/40">{n} slices · {r.w}×{r.h} each · swipes as one picture</p>
        </div>
        <button onClick={() => { tap(); onClose(); }} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.09]"><I n="close" className="h-[18px] w-[18px]" w={2.2} /></button>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-3 px-4 py-2">
        {bad ? (
          <p className="text-center text-[0.875rem] text-white/60">Pixi couldn&apos;t open that photo. Try a JPEG or PNG, or pick another one.</p>
        ) : !src ? (
          <p className="text-center text-[0.875rem] text-white/45">Pick a photo from your roll, or bring one in from your phone.</p>
        ) : feed ? (
          // Feed preview: what the post looks like as it is swiped through, one slice per snap.
          <div data-pixi="pano-feed" className="flex snap-x snap-mandatory overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {Array.from({ length: n }, (_, k) => (
              <canvas key={k} ref={(el) => { slices.current[k] = el; }} className="max-h-[48dvh] shrink-0 snap-center" style={{ aspectRatio: `${r.w} / ${r.h}` }} />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            <canvas ref={whole} data-pixi="pano-whole" className="mx-auto max-h-[44dvh] min-w-full object-contain" style={{ aspectRatio: `${W} / ${H}` }} />
          </div>
        )}
        {busy && <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/75 px-4 py-2 text-[0.8125rem] font-medium backdrop-blur">{busy}</span>}
      </div>

      <div className="shrink-0 space-y-3 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
          <button onClick={() => fileRef.current?.click()} className="flex h-[64px] w-[52px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-white/[0.07] text-[0.6875rem] text-white/70"><I n="plus" className="h-5 w-5" />Phone</button>
          {all.slice(0, 40).map((p) => (
            <button key={p.id} onClick={() => { tap(); setPick(p.id); setCount(0); }} aria-label="Use this photo"
              className={`h-[64px] w-[52px] shrink-0 overflow-hidden rounded-xl ${p.id === pick ? "shadow-[0_0_0_2px_var(--accent)]" : "opacity-70"}`}>
              <img src={p.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { addLocal(e.target.files); e.target.value = ""; }} />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
          {RATIOS.map((x) => <button key={x.id} onClick={() => { tap(); setRatio(x.id); setCount(0); }} aria-pressed={ratio === x.id} className={chip(ratio === x.id)}>{x.label}</button>)}
          <span className="mx-1 h-5 w-px shrink-0 bg-white/15" />
          <button onClick={() => { tap(); setCount(Math.max(MIN, n - 1)); }} aria-label="Fewer slices" disabled={n <= MIN} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-lg disabled:opacity-30">−</button>
          <span className="lcd w-[4.5rem] shrink-0 whitespace-nowrap text-center text-[0.8125rem] tabular-nums">{n} slices</span>
          <button onClick={() => { tap(); setCount(Math.min(MAX, n + 1)); }} aria-label="More slices" disabled={n >= MAX} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-lg disabled:opacity-30">+</button>
          <button onClick={() => { tap(); setFeed((f) => !f); }} aria-pressed={feed} className={chip(feed)}>Feed preview</button>
        </div>

        <label className="flex items-center gap-3 px-4 text-[0.6875rem] text-white/55">
          <span className="w-[50px]">Position</span>
          <input aria-label="Position" type="range" min={0} max={1} step={0.01} value={pos} onChange={(e) => setPos(+e.target.value)} className="flex-1 accent-[var(--accent)]" />
        </label>

        <div className="flex gap-2 px-4">
          <motion.button whileTap={press} transition={snappy} onClick={() => run("share")} disabled={!bmp || !!busy} aria-label="Share slices"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.09] disabled:opacity-40"><I n="share" className="h-5 w-5" /></motion.button>
          <motion.button whileTap={press} transition={snappy} onClick={() => run("export")} disabled={!bmp || !!busy}
            className="flex-1 rounded-2xl bg-white py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-35">
            {download ? `Download ${n} slices` : `Save ${n} slices${settings.saveMode === "auto" ? " to roll and phone" : " to roll"}`}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
