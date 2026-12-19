"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { I } from "./icons";
import { tap } from "./motion";
import { useBack } from "./back";
import { layoutToBlob } from "./layouts";
import { shareOrSave } from "./native";
import { applyLook } from "./applyLook";
import type { Preset } from "@/engine/types";
import { ext as extOf, mime, type Settings } from "./settings";
import type { BuildSource } from "./BuildStudio";
import {
  ARRANGEMENTS, BACKGROUNDS, FONTS, MAX_PAGES, MIN_PAGES, RATIOS, arrange, blankDoc, docSize, drawScroll, itemBox, newId, recordReel, renderPage,
  type ArrangeId, type FontId, type Item, type PicMap, type RatioId, type ScrollDoc, type SeamKind, type ShapeId,
} from "./scroll";

const PREVIEW_H = 440;
const MAX_PHOTOS = 40;

/**
 * Scroll canvas: arrange photos, text and shapes on one long canvas that is cut into carousel pages,
 * so a picture can run across the seam from one page to the next. Saves the pages as images, or
 * records a vertical reel that pans across them through a film burn.
 */
export function ScrollCanvas({ photos, looks = [], settings, onClose, onExport, onShare, download }: {
  photos: BuildSource[];
  /** Looks that can be put on every photo at once. */
  looks?: { id: string; name: string; preset: Preset }[];
  settings: Settings;
  onClose: () => void;
  onExport: (blobs: Blob[], extension: string) => Promise<void>;
  onShare: (blobs: Blob[], extension: string) => Promise<void>;
  /** The web page saves by downloading, so the buttons say so. */
  download?: boolean;
}) {
  useBack(true, onClose);
  const [doc, setDoc] = useState<ScrollDoc>(() => blankDoc());
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"photos" | "style" | "edit" | "reel">("photos");
  const [local, setLocal] = useState<BuildSource[]>([]);
  const [tray, setTray] = useState<string[]>([]); // ids chosen for the canvas, in order
  const [ver, setVer] = useState(0);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [hold, setHold] = useState(1.2);
  const [music, setMusic] = useState<{ name: string; data: ArrayBuffer } | null>(null);
  const musicRef = useRef<HTMLInputElement>(null);
  const [arr, setArr] = useState<ArrangeId | null>(null);
  const [lookId, setLookId] = useState<string | null>(null);
  const [snap, setSnap] = useState<{ x?: number; y?: number } | undefined>();
  const pics = useRef<PicMap>(new Map());
  const srcs = useRef(new Map<string, BuildSource>());
  const lookRef = useRef<Preset | null>(null);
  const ptrs = useRef(new Map<string, { x: number; y: number }>());
  const pinch = useRef<{ d: number; a: number; item: Item } | null>(null);
  const bmps = useRef<ImageBitmap[]>([]);
  const urls = useRef<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [hist, setHist] = useState<string[]>([]);
  const canUndo = hist.length > 0;

  const all = useMemo(() => [...local, ...photos.filter((p) => p.kind === "photo")], [local, photos]);
  const { w: W, h: H } = docSize(doc);
  const ps = PREVIEW_H / H;

  const push = () => setHist((h) => [...h.slice(-39), JSON.stringify(doc)]);
  const undo = () => { const s = hist[hist.length - 1]; if (!s) return; setDoc(JSON.parse(s) as ScrollDoc); setHist((h) => h.slice(0, -1)); setSel(null); };
  const edit = (fn: (d: ScrollDoc) => ScrollDoc) => { push(); setDoc(fn); };
  const patch = (id: string, p: Partial<Item>, record = false) => {
    if (record) push();
    setDoc((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? ({ ...i, ...p } as Item) : i)) }));
  };

  useEffect(() => () => { bmps.current.forEach((b) => b.close()); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  /** Decodes a photo, through the chosen look if there is one. */
  const make = useCallback(async (src: BuildSource) => {
    const preset = lookRef.current;
    const b = preset ? await applyLook(src.blob, preset, 1600) : await createImageBitmap(src.blob);
    bmps.current.push(b);
    return { src: b as CanvasImageSource, w: b.width, h: b.height };
  }, []);
  const load = useCallback(async (src: BuildSource) => {
    const have = pics.current.get(src.id);
    if (have) return have;
    const info = await make(src);
    srcs.current.set(src.id, src);
    pics.current.set(src.id, info);
    return info;
  }, [make]);

  const chooseLook = async (l: { id: string; preset: Preset } | null) => {
    setLookId(l?.id ?? null);
    lookRef.current = l?.preset ?? null;
    setBusy("Applying look…");
    try {
      for (const [id, src] of srcs.current) {
        const old = pics.current.get(id);
        pics.current.set(id, await make(src));
        (old?.src as ImageBitmap | undefined)?.close?.();
      }
      setVer((v) => v + 1);
    } catch { setNote("That look couldn't be applied"); }
    finally { setBusy(""); }
  };

  // Draw the whole canvas into the editor view whenever anything changes.
  const raf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const c = cvs.current; if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(W * ps * dpr); c.height = Math.round(H * ps * dpr);
      drawScroll(c.getContext("2d")!, doc, pics.current, { x: 0, y: 0, w: W, h: H }, ps * dpr, { guides: true, selected: sel, snap });
    });
    return () => cancelAnimationFrame(raf.current);
  }, [doc, sel, ver, W, H, ps, snap]);

  const toggleTray = async (src: BuildSource) => {
    if (tray.includes(src.id)) { setTray((t) => t.filter((x) => x !== src.id)); return; }
    if (tray.length >= MAX_PHOTOS) { setNote(`Up to ${MAX_PHOTOS} photos`); return; }
    try { await load(src); setTray((t) => [...t, src.id]); } catch { setNote("That photo couldn't be opened"); }
  };

  const addLocal = async (files: FileList | null) => {
    const list = Array.from(files ?? []).slice(0, MAX_PHOTOS);
    const next: BuildSource[] = [];
    for (const f of list) {
      const url = URL.createObjectURL(f); urls.current.push(url);
      const s: BuildSource = { id: `sc-${Date.now()}-${next.length}`, url, blob: f, kind: "photo" };
      try { await load(s); next.push(s); } catch { /* skipped: not an image */ }
    }
    if (!next.length) { setNote("None of those could be read. JPEG, PNG and WebP work."); return; }
    setLocal((l) => [...next, ...l]);
    setTray((t) => [...t, ...next.map((s) => s.id)].slice(0, MAX_PHOTOS));
  };

  const run = (kind: ArrangeId, ids: string[] = tray) => {
    const refs = ids.map((id) => pics.current.get(id) && { id, w: pics.current.get(id)!.w, h: pics.current.get(id)!.h }).filter(Boolean) as { id: string; w: number; h: number }[];
    if (!refs.length) { setNote("Pick some photos first"); return; }
    setArr(kind); edit((d) => arrange(d, kind, refs)); setSel(null); setVer((v) => v + 1);
  };

  const reorder = (fn: (t: string[]) => string[]) => { const next = fn(tray); setTray(next); if (arr) run(arr, next); };
  const shuffle = (t: string[]) => { const a = [...t]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ------------------------------------------------------------ pointer: drag an item, or pan the canvas
  const drag = useRef<{ mode: "move" | "pan"; id?: string; dx: number; dy: number; sx: number; sl: number } | null>(null);
  const toDoc = (e: { clientX: number; clientY: number }) => {
    const r = cvs.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / ps, y: (e.clientY - r.top) / ps };
  };
  const hit = (p: { x: number; y: number }): Item | null => {
    const g = cvs.current!.getContext("2d")!;
    for (let i = doc.items.length - 1; i >= 0; i--) {
      const it = doc.items[i];
      if (it.k === "shape" && it.id.startsWith("fs-")) continue; // the film strip's holes aren't meant to be grabbed
      const b = itemBox(it, pics.current, g);
      const a = (-it.rot * Math.PI) / 180, dx = p.x - it.x, dy = p.y - it.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= b.w / 2 + 10 && Math.abs(ly) <= b.h / 2 + 10) return it;
    }
    return null;
  };
  const cur = doc.items.find((i) => i.id === sel) ?? null;
  const SNAP = 18;
  const snapTo = (x: number, y: number) => {
    const pw = RATIOS[doc.ratio].w;
    let sx: number | undefined, sy: number | undefined;
    for (let k = 0; k <= doc.pages * 2; k++) { const c = (k * pw) / 2; if (Math.abs(x - c) < SNAP) { sx = c; break; } } // seams and page centres
    if (Math.abs(y - H / 2) < SNAP) sy = H / 2;
    return { x: sx ?? x, y: sy ?? y, guide: sx !== undefined || sy !== undefined ? { x: sx, y: sy } : undefined };
  };
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    ptrs.current.set(String(e.pointerId), { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 2 && cur) { // a second finger turns the drag into a pinch on the selected item
      const [a, b] = [...ptrs.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), item: cur };
      drag.current = null; push(); return;
    }
    const p = toDoc(e), it = hit(p);
    if (it) { push(); setSel(it.id); setTab((t) => (t === "photos" ? "edit" : t)); drag.current = { mode: "move", id: it.id, dx: it.x - p.x, dy: it.y - p.y, sx: 0, sl: 0 }; }
    else { setSel(null); drag.current = { mode: "pan", dx: 0, dy: 0, sx: e.clientX, sl: box.current?.scrollLeft ?? 0 }; }
  };
  const move = (e: React.PointerEvent) => {
    if (ptrs.current.has(String(e.pointerId))) ptrs.current.set(String(e.pointerId), { x: e.clientX, y: e.clientY });
    const pz = pinch.current;
    if (pz && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()];
      const k = (Math.hypot(a.x - b.x, a.y - b.y) || 1) / pz.d;
      const rot = Math.round(pz.item.rot + ((Math.atan2(b.y - a.y, b.x - a.x) - pz.a) * 180) / Math.PI);
      const it = pz.item;
      const grow: Partial<Item> = it.k === "photo" ? { w: Math.min(2400, Math.max(120, it.w * k)), rot } : it.k === "text" ? { size: Math.min(240, Math.max(20, it.size * k)), rot } : { w: Math.min(1600, Math.max(30, it.w * k)), h: it.shape === "line" ? it.h : Math.max(30, it.h * k), rot };
      patch(it.id, grow);
      return;
    }
    const d = drag.current; if (!d) return;
    if (d.mode === "pan") { if (box.current) box.current.scrollLeft = d.sl - (e.clientX - d.sx); return; }
    const p = toDoc(e);
    const s = snapTo(p.x + d.dx, p.y + d.dy);
    setSnap(s.guide);
    setDoc((st) => ({ ...st, items: st.items.map((i) => (i.id === d.id ? { ...i, x: Math.round(s.x), y: Math.round(s.y) } : i)) }));
  };
  const up = (e: React.PointerEvent) => {
    ptrs.current.delete(String(e.pointerId));
    if (ptrs.current.size < 2) pinch.current = null;
    drag.current = null; setSnap(undefined);
  };

  /** Swaps a photo's place with the next photo to its left or right, to change the running order. */
  const swap = (dir: -1 | 1) => {
    if (!cur || cur.k !== "photo") return;
    const ph = doc.items.filter((i): i is Extract<Item, { k: "photo" }> => i.k === "photo").sort((a, b) => a.x - b.x);
    const at = ph.findIndex((i) => i.id === cur.id), other = ph[at + dir];
    if (!other) return;
    edit((d) => ({ ...d, items: d.items.map((i) => (i.id === cur.id ? { ...i, x: other.x, y: other.y } : i.id === other.id ? { ...i, x: cur.x, y: cur.y } : i)) }));
  };


  const addText = () => {
    const it: Item = { id: newId(), k: "text", t: "your text", x: W / 2, y: H * 0.88, rot: 0, size: 72, color: "#FFFFFF", font: "sans" };
    edit((d) => ({ ...d, items: [...d.items, it] })); setSel(it.id); setTab("edit");
  };
  const addShape = (shape: ShapeId) => {
    const it: Item = { id: newId(), k: "shape", shape, x: W / 2, y: H / 2, rot: 0, w: shape === "line" ? 520 : 220, h: shape === "line" ? 8 : 220, color: "#FFC447", opacity: 0.95 };
    edit((d) => ({ ...d, items: [...d.items, it] })); setSel(it.id); setTab("edit");
  };
  const remove = () => { if (!sel) return; edit((d) => ({ ...d, items: d.items.filter((i) => i.id !== sel) })); setSel(null); };
  const front = () => { if (!sel) return; edit((d) => ({ ...d, items: [...d.items.filter((i) => i.id !== sel), ...d.items.filter((i) => i.id === sel)] })); };
  const setPages = (n: number) => edit((d) => ({ ...d, pages: Math.min(MAX_PAGES, Math.max(MIN_PAGES, n)) }));
  const setRatio = (r: RatioId) => edit((d) => {
    // Items keep their place relative to the page, so changing the shape doesn't strand anything off the canvas.
    const k = RATIOS[r].h / RATIOS[d.ratio].h;
    return { ...d, ratio: r, items: d.items.map((i) => ({ ...i, y: i.y * k })) };
  });

  // ------------------------------------------------------------ export
  const pages = async () => {
    const out: Blob[] = [];
    const c = document.createElement("canvas");
    for (let p = 0; p < doc.pages; p++) {
      setBusy(`Page ${p + 1} of ${doc.pages}…`);
      renderPage(c, doc, pics.current, p, 1);
      out.push(await layoutToBlob(c, mime(settings), settings.quality));
    }
    return out;
  };
  const save = async (what: "export" | "share") => {
    if (!doc.items.some((i) => i.k === "photo")) { setNote("Arrange some photos first"); return; }
    try { const out = await pages(); await (what === "export" ? onExport(out, extOf(settings)) : onShare(out, extOf(settings))); }
    catch { setNote("That didn't finish. Try fewer pages."); }
    finally { setBusy(""); }
  };
  const reel = async () => {
    if (!doc.items.some((i) => i.k === "photo")) { setNote("Arrange some photos first"); return; }
    setSel(null);
    try {
      setBusy("Making the reel…");
      const r = await recordReel(doc, pics.current, { fps, hold, music: music?.data, onProgress: (p) => setBusy(`Making the reel… ${Math.round(p * 100)}%`) });
      setBusy("Saving…");
      await shareOrSave(r.blob, `pixi-reel.${r.ext}`);
      setNote(r.silent ? "Reel ready, but this device can't add music" : r.mode === "live" ? "Reel ready (recorded live, so frames can drop)" : "Reel ready");
    } catch { setNote("This device couldn't record the reel."); }
    finally { setBusy(""); }
  };

  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[0.8125rem] font-medium ${on ? "bg-white text-black" : "bg-white/[0.08] text-white/80"}`;
  const slider = (label: string, v: number, min: number, max: number, step: number, set: (n: number) => void, record = true) => (
    <label className="flex items-center gap-3 px-4 text-[0.6875rem] text-white/55">
      <span className="w-[58px]">{label}</span>
      <input aria-label={label} type="range" min={min} max={max} step={step} value={v} className="flex-1 accent-[var(--accent)]"
        onPointerDown={() => { if (record) push(); }} onChange={(e) => set(+e.target.value)} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black" role="dialog" aria-label="Scroll canvas">
      <header className="safe-t flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-3">
        <div className="min-w-0">
          <h2 className="text-[1.5rem] font-bold leading-none tracking-[-0.02em]">Scroll canvas</h2>
          <p className="mt-1 truncate text-[0.75rem] text-white/40">{doc.pages} pages · {RATIOS[doc.ratio].w}×{RATIOS[doc.ratio].h} each · pictures run across the seams</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button onClick={() => { tap(); undo(); }} disabled={!canUndo} aria-label="Undo" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.09] disabled:opacity-30"><I n="undo" className="h-[18px] w-[18px]" /></button>
          <button onClick={() => { tap(); onClose(); }} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.09]"><I n="close" className="h-[18px] w-[18px]" w={2.2} /></button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center">
        <div ref={box} className="w-full overflow-x-auto px-4" style={{ scrollbarWidth: "none" }} data-pixi="scroll-box">
          <canvas ref={cvs} data-pixi="scroll-canvas" aria-label="Canvas. Drag a picture to move it, drag the background to scroll."
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            className="block rounded-lg" style={{ width: W * ps, height: PREVIEW_H, touchAction: "none", maxWidth: "none" }} />
        </div>
        {busy && <span aria-live="polite" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/75 px-4 py-2 text-[0.8125rem] font-medium backdrop-blur">{busy}</span>}
      </div>

      <div className="shrink-0 space-y-3 pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }} role="tablist">
          {([["photos", "Photos"], ["style", "Style"], ["edit", "Edit"], ["reel", "Reel"]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { tap(); setTab(k); }} className={chip(tab === k)}>{l}</button>
          ))}
          {note && <span aria-live="polite" className="ml-1 truncate text-[0.75rem] text-white/50">{note}</span>}
        </div>

        {tab === "photos" && (
          <>
            <div className="flex items-center gap-2 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              <button onClick={() => fileRef.current?.click()} className="flex h-[64px] w-[52px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-white/[0.07] text-[0.6875rem] text-white/70"><I n="plus" className="h-5 w-5" />Add</button>
              {all.slice(0, 60).map((p) => (
                <button key={p.id} onClick={() => { tap(); void toggleTray(p); }} aria-pressed={tray.includes(p.id)} aria-label="Use this photo"
                  className={`relative h-[64px] w-[52px] shrink-0 overflow-hidden rounded-xl ${tray.includes(p.id) ? "shadow-[0_0_0_2px_var(--accent)]" : "opacity-70"}`}>
                  <img src={p.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                  {tray.includes(p.id) && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[0.625rem] font-bold text-black">{tray.indexOf(p.id) + 1}</span>}
                </button>
              ))}
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addLocal(e.target.files); e.target.value = ""; }} />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              {ARRANGEMENTS.map((a) => <button key={a.id} onClick={() => { tap(); run(a.id); }} aria-pressed={arr === a.id} title={a.blurb} className={chip(arr === a.id)}>{a.name}</button>)}
            </div>
            {tray.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
                <span className="shrink-0 text-[0.6875rem] text-white/45">Order</span>
                <button onClick={() => { tap(); reorder((t) => [...t].reverse()); }} className={chip(false)}>Reverse</button>
                <button onClick={() => { tap(); reorder(shuffle); }} className={chip(false)}>Shuffle</button>
              </div>
            )}
            {looks.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
                <span className="shrink-0 text-[0.6875rem] text-white/45">Look</span>
                <button onClick={() => { tap(); void chooseLook(null); }} aria-pressed={lookId === null} className={chip(lookId === null)}>None</button>
                {looks.slice(0, 80).map((l) => <button key={l.id} onClick={() => { tap(); void chooseLook(l); }} aria-pressed={lookId === l.id} className={chip(lookId === l.id)}>{l.name}</button>)}
              </div>
            )}
            <p className="px-4 text-[0.75rem] text-white/40">{arr ? ARRANGEMENTS.find((a) => a.id === arr)?.blurb : "Pick photos, then choose how they sit on the canvas. Drag any of them to fine-tune."}</p>
          </>
        )}

        {tab === "style" && (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              {(Object.keys(RATIOS) as RatioId[]).map((r) => <button key={r} onClick={() => { tap(); setRatio(r); }} aria-pressed={doc.ratio === r} className={chip(doc.ratio === r)}>{RATIOS[r].label}</button>)}
              <span className="mx-1 h-5 w-px shrink-0 bg-white/15" />
              <button onClick={() => { tap(); setPages(doc.pages - 1); }} aria-label="Fewer pages" disabled={doc.pages <= MIN_PAGES} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-lg disabled:opacity-30">−</button>
              <span className="lcd w-[4.5rem] shrink-0 whitespace-nowrap text-center text-[0.8125rem] tabular-nums">{doc.pages} pages</span>
              <button onClick={() => { tap(); setPages(doc.pages + 1); }} aria-label="More pages" disabled={doc.pages >= MAX_PAGES} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-lg disabled:opacity-30">+</button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              {BACKGROUNDS.map((b) => (
                <button key={b.name} onClick={() => { tap(); edit((d) => ({ ...d, bg: b.bg })); }} aria-label={`Background ${b.name}`} aria-pressed={doc.bg.join() === b.bg.join()}
                  className={`h-9 w-14 shrink-0 rounded-lg ${doc.bg.join() === b.bg.join() ? "ring-2 ring-white" : "ring-1 ring-white/15"}`}
                  style={{ background: b.bg.length > 1 ? `linear-gradient(90deg, ${b.bg.join(",")})` : b.bg[0] }} />
              ))}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              <span className="shrink-0 text-[0.6875rem] text-white/45">At each seam</span>
              {([["none", "Nothing"], ["burn", "Film burn"], ["leak", "Light leak"]] as [SeamKind, string][]).map(([k, l]) => (
                <button key={k} onClick={() => { tap(); edit((d) => ({ ...d, seam: k })); }} aria-pressed={doc.seam === k} className={chip(doc.seam === k)}>{l}</button>
              ))}
            </div>
            {doc.seam !== "none" && slider("Strength", doc.seamAmt, 0.1, 1, 0.01, (n) => setDoc((d) => ({ ...d, seamAmt: n })))}
            {slider("Grain", doc.grain, 0, 0.2, 0.01, (n) => setDoc((d) => ({ ...d, grain: n })))}
          </>
        )}

        {tab === "edit" && (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              <button onClick={() => { tap(); addText(); }} className={chip(false)}>+ Text</button>
              {(["circle", "ring", "rect", "line", "sparkle"] as ShapeId[]).map((s) => <button key={s} onClick={() => { tap(); addShape(s); }} className={chip(false)}>+ {s[0].toUpperCase() + s.slice(1)}</button>)}
            </div>
            {!cur ? <p className="px-4 text-[0.75rem] text-white/40">Tap something on the canvas to edit it, or add text and shapes above.</p> : (
              <>
                {cur.k === "text" && (
                  <div className="flex items-center gap-2 px-4">
                    <input aria-label="Text" value={cur.t} onFocus={push} onChange={(e) => patch(cur.id, { t: e.target.value })} className="min-w-0 flex-1 rounded-xl bg-white/[0.07] px-3 py-2 text-[0.9375rem] outline-none" />
                    <input aria-label="Colour" type="color" value={cur.color} onChange={(e) => patch(cur.id, { color: e.target.value })} className="h-9 w-9 shrink-0 rounded-lg bg-transparent" />
                    <select aria-label="Font" value={cur.font} onChange={(e) => patch(cur.id, { font: e.target.value as FontId }, true)} className="shrink-0 rounded-xl bg-white/[0.07] px-2 py-2 text-[0.8125rem]">
                      {(Object.keys(FONTS) as FontId[]).map((f) => <option key={f} value={f} className="bg-[#17171a]">{f}</option>)}
                    </select>
                  </div>
                )}
                {cur.k === "text" && slider("Size", cur.size, 24, 220, 1, (n) => patch(cur.id, { size: n }))}
                {cur.k === "photo" && slider("Size", cur.w, 160, 2200, 10, (n) => patch(cur.id, { w: n }))}
                {cur.k === "shape" && slider("Size", cur.w, 40, 1400, 10, (n) => patch(cur.id, { w: n, h: cur.shape === "line" ? cur.h : n * (cur.h / cur.w) }))}
                {slider("Rotate", cur.rot, -180, 180, 1, (n) => patch(cur.id, { rot: n }))}
                {cur.k === "photo" && slider("Corners", cur.radius, 0, 160, 2, (n) => patch(cur.id, { radius: n }))}
                <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
                  {cur.k === "photo" && <button onClick={() => { tap(); swap(-1); }} aria-label="Swap with the photo on the left" className={chip(false)}>← Swap</button>}
                  {cur.k === "photo" && <button onClick={() => { tap(); swap(1); }} aria-label="Swap with the photo on the right" className={chip(false)}>Swap →</button>}
                  {cur.k === "photo" && <button onClick={() => { tap(); patch(cur.id, { border: cur.border ? 0 : 22, polaroid: false }, true); }} aria-pressed={cur.border > 0} className={chip(cur.border > 0)}>Border</button>}
                  {cur.k === "photo" && <button onClick={() => { tap(); patch(cur.id, { polaroid: !cur.polaroid, border: 0 }, true); }} aria-pressed={cur.polaroid} className={chip(cur.polaroid)}>Polaroid</button>}
                  {cur.k === "photo" && <button onClick={() => { tap(); patch(cur.id, { shadow: !cur.shadow }, true); }} aria-pressed={cur.shadow} className={chip(cur.shadow)}>Shadow</button>}
                  {cur.k === "shape" && <input aria-label="Colour" type="color" value={cur.color} onChange={(e) => patch(cur.id, { color: e.target.value })} className="h-9 w-9 shrink-0 rounded-lg bg-transparent" />}
                  <button onClick={() => { tap(); front(); }} className={chip(false)}>Bring to front</button>
                  <button onClick={() => { tap(); remove(); }} aria-label="Delete" className={`${chip(false)} text-red-300`}>Delete</button>
                </div>
              </>
            )}
          </>
        )}

        {tab === "reel" && (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
              <span className="shrink-0 text-[0.6875rem] text-white/45">Frame rate</span>
              {([24, 30, 60] as const).map((f) => <button key={f} onClick={() => { tap(); setFps(f); }} aria-pressed={fps === f} className={chip(fps === f)}>{f} fps</button>)}
            </div>
            {slider("Per photo", hold, 0.6, 3, 0.1, setHold, false)}
            <div className="flex items-center gap-2 px-4">
              <button onClick={() => musicRef.current?.click()} className={chip(!!music)}>{music ? "Change music" : "Add music"}</button>
              {music && <><span className="min-w-0 flex-1 truncate text-[0.75rem] text-white/50">{music.name}</span><button onClick={() => setMusic(null)} aria-label="Remove music" className="text-[0.75rem] text-white/50 underline">Remove</button></>}
              <input ref={musicRef} type="file" accept="audio/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; if (f.size > 40e6) { setNote("Pick a file under 40 MB"); return; } setMusic({ name: f.name, data: await f.arrayBuffer() }); }} />
            </div>
            <p className="px-4 text-[0.75rem] leading-relaxed text-white/40">A vertical 9:16 video that rests on each page and crosses to the next through a film burn. About {Math.round(doc.pages * hold + (doc.pages - 1) * 0.7)} seconds.</p>
            <div className="px-4">
              <button onClick={() => void reel()} disabled={!!busy} className="w-full rounded-2xl bg-white/[0.1] py-3.5 text-[0.9375rem] font-semibold disabled:opacity-35">Make vertical reel</button>
            </div>
          </>
        )}

        <div className="flex gap-2 px-4">
          <button onClick={() => void save("share")} disabled={!!busy} aria-label="Share pages" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.09] disabled:opacity-40"><I n="share" className="h-5 w-5" /></button>
          <button onClick={() => void save("export")} disabled={!!busy} className="flex-1 rounded-2xl bg-white py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-35">
            {download ? `Download ${doc.pages} pages` : `Save ${doc.pages} pages${settings.saveMode === "auto" ? " to roll and phone" : " to roll"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
