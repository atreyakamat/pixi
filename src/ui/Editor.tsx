"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { I } from "./icons";
import { chip } from "./hw";
import { fade, press, snappy, tap } from "./motion";
import { useBack } from "./back";
import { applyLookOnto } from "./applyLook";
import { detent, nopeFeel, savedFeel } from "./feel";
import { useGrow } from "./useGrow";
import { LookTile } from "./Restyle";
import type { CameraDef } from "./cameras";
import type { RollShot } from "./Roll";
import {
  ADJUSTMENTS, BANDS, CURVE, NEW_EDIT, RATIOS, clearEditDraft, copyRecipe, cropFor, cut, editPreset, isUntouched, loadEditDraft, loadRecipe, orient, saveEditDraft,
  type AdjKey, type Band, type Crop, type Edit,
} from "./editState";
import type { Preset } from "@/engine/types";

type Tab = "crop" | "adjust" | "curve" | "colour" | "looks";
type Src = { id: string; bmp: ImageBitmap };
type Orient = { key: string; src: ImageBitmap; cv: HTMLCanvasElement };
/** The cropped picture, and a number that goes up each time it is cropped again. */
type Cut = { cv: HTMLCanvasElement | null; key: string; version: number };

const PREVIEW_SIDE = 1080;
const SAVE_SIDE = 4000;

/**
 * The photo editor: crop, turn, flip and straighten; tone sliders; a camera look on top.
 * The photo you start from is never changed. Saving makes a new photo, and the edit in progress is kept
 * on the phone until then, so leaving halfway loses nothing.
 */
export function Editor({ shot, cameras, quality, onClose, onSave, onSaveLook }: {
  shot: RollShot;
  cameras: CameraDef[];
  quality: number;
  onClose: () => void;
  onSave: (blob: Blob) => Promise<void>;
  /** Keeps the colour settings (not the crop) as one of your own looks, to shoot with or use on other photos. */
  onSaveLook?: (p: Preset) => void;
}) {
  const [edit, setEdit] = useState<Edit>(() => loadEditDraft(shot.id) ?? NEW_EDIT);
  const [resumed] = useState(() => !!loadEditDraft(shot.id));
  const [past, setPast] = useState<Edit[]>([]);
  const [future, setFuture] = useState<Edit[]>([]);
  const [tab, setTab] = useState<Tab>("adjust");
  const [adj, setAdj] = useState<AdjKey>("brightness");
  const [src, setSrc] = useState<Src | null>(null);
  const [comparing, setComparing] = useState(false);
  const [band, setBand] = useState<Band>("Orange");
  const [hasRecipe, setHasRecipe] = useState(() => !!loadRecipe());
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const view = useRef<HTMLCanvasElement>(null);
  const cutCv = useRef<Cut>({ cv: null, key: "", version: 0 });
  const original = useRef(false);
  const oriented = useRef<Orient | null>(null);
  const crop = useRef<Crop | null>(null);
  const preset = useRef<ReturnType<typeof editPreset>>(null);
  const inflight = useRef(false);
  const dirty = useRef(false);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useBack(true, onClose);

  // Decode once, the right way up.
  useEffect(() => {
    let dead = false;
    void createImageBitmap(shot.blob, { imageOrientation: "from-image" })
      .then((bmp) => { if (dead) bmp.close(); else setSrc({ id: shot.id, bmp }); })
      .catch(() => {});
    return () => { dead = true; };
  }, [shot.id, shot.blob]);
  useEffect(() => () => src?.bmp.close(), [src]);

  // Keep the edit on the phone as it changes.
  useEffect(() => {
    const t = setTimeout(() => saveEditDraft(shot.id, edit), 300);
    return () => clearTimeout(t);
  }, [edit, shot.id]);

  const look = useMemo(() => cameras.find((c) => c.preset.id === edit.look)?.preset ?? null, [cameras, edit.look]);

  // Preview. A slider changes only the tone, so the crop is made again only when the crop changed, and the
  // plain picture is never shown in between: that was a flicker on every step. Moves that arrive while the
  // GPU is busy are folded into one more render, so a fast drag never queues up.
  useEffect(() => {
    if (!src) return;
    const turned = `${edit.rot}|${edit.flip}`;
    if (oriented.current?.key !== turned || oriented.current.src !== src.bmp) {
      oriented.current = { key: turned, src: src.bmp, cv: orient(src.bmp, edit.rot, edit.flip, 1600) };
    }
    const ocv = oriented.current.cv, c = cutCv.current;
    const key = `${src.id}|${turned}|${edit.ratio}|${edit.angle}|${edit.zoom}|${edit.panX}|${edit.panY}`;
    const first = !c.cv;
    if (c.key !== key || first) {
      crop.current = cropFor(edit, ocv.width, ocv.height);
      c.cv = cut(ocv, crop.current, PREVIEW_SIDE, c.cv ?? undefined);
      c.key = key; c.version++;
    }
    preset.current = editPreset(edit, look);
    if (first || !preset.current) paint(view.current, c.cv);
    kick({ preset, cut: cutCv, inflight, dirty, view, original });
  }, [src, edit, look]);

  // Hold to compare: the same crop, sharp, without the edit.
  const showOriginal = (on: boolean) => {
    if (original.current === on) return;
    original.current = on; setComparing(on);
    if (on) { tap(); paint(view.current, cutCv.current.cv); }
    else if (preset.current) kick({ preset, cut: cutCv, inflight, dirty, view, original });
  };

  // History: a slider drag or a pan is one step, recorded when it starts.
  const mark = () => { setPast((p) => [...p.slice(-49), edit]); setFuture([]); };
  const change = (next: Edit, record = true) => { if (record) mark(); setEdit(next); };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    tap(); setFuture((f) => [edit, ...f]); setPast((p) => p.slice(0, -1)); setEdit(prev);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    tap(); setPast((p) => [...p, edit]); setFuture((f) => f.slice(1)); setEdit(next);
  };

  // The same function every time, so choosing a look redraws two tiles and not the whole row.
  const latest = useRef<(id: string) => void>(() => {});
  useEffect(() => { latest.current = (id) => change({ ...edit, look: id }); });
  const pickLook = useCallback((id: string) => latest.current(id), []);
  const [drawn, endRef, moreLeft] = useGrow(cameras.length, 14, "400px");

  const onDown = (e: React.PointerEvent) => {
    if (tab !== "crop") return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    mark();
    drag.current = { x: e.clientX, y: e.clientY, panX: edit.panX, panY: edit.panY };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current, c = crop.current, el = view.current;
    if (!d || !c || !el) return;
    const k = c.w / el.getBoundingClientRect().width;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    const cos = Math.cos(c.angle), sin = Math.sin(c.angle);
    // Dragging moves the picture with the finger, so the crop moves the other way.
    const ix = -(dx * cos - dy * sin) * k, iy = -(dx * sin + dy * cos) * k;
    const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
    change({ ...edit, panX: c.roomX > 0.5 ? clamp1(d.panX + ix / c.roomX) : edit.panX, panY: c.roomY > 0.5 ? clamp1(d.panY + iy / c.roomY) : edit.panY }, false);
  };
  const onUp = () => { drag.current = null; };

  const save = async () => {
    if (!src || busy) return;
    tap(); setBusy(true);
    try {
      const full = orient(src.bmp, edit.rot, edit.flip, SAVE_SIDE);
      const c = cropFor(edit, full.width, full.height);
      const out = cut(full, c, Math.min(SAVE_SIDE, Math.max(c.w, c.h)));
      const p = editPreset(edit, look);
      if (p) {
        const done = document.createElement("canvas");
        if (await applyLookOnto(done, out, 0, p, Math.max(out.width, out.height))) out.getContext("2d")!.drawImage(done, 0, 0, out.width, out.height);
        done.width = 0;
      }
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/jpeg", quality));
      if (!blob) throw new Error("encode");
      clearEditDraft();
      savedFeel();
      await onSave(blob);
    } catch { nopeFeel(); flash("That didn't save. Try again."); } finally { setBusy(false); }
  };

  const flash = (t: string) => { setNote(t); window.setTimeout(() => setNote((n) => (n === t ? null : n)), 2200); };
  const a = ADJUSTMENTS.find((x) => x.key === adj)!;
  const untouched = isUntouched(edit);

  return (
    <motion.div className="fixed inset-0 z-[80] mx-auto flex max-w-md flex-col bg-black text-white safe-t safe-b"
      initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={fade}>
      <header className="flex h-[56px] shrink-0 items-center gap-2 px-3">
        <button onClick={() => { tap(); onClose(); }} aria-label="Close the editor" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge">
          <I n="close" className="h-5 w-5" />
        </button>
        <button onClick={undo} disabled={!past.length} aria-label="Undo" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge disabled:opacity-35"><I n="undo" className="h-5 w-5" /></button>
        <button onClick={redo} disabled={!future.length} aria-label="Redo" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge disabled:opacity-35"><I n="redo" className="h-5 w-5" /></button>
        <span className="flex-1" />
        <button onPointerDown={() => showOriginal(true)} onPointerUp={() => showOriginal(false)} onPointerLeave={() => showOriginal(false)} onPointerCancel={() => showOriginal(false)}
          aria-label="Hold to see the original" disabled={untouched}
          className="h-10 rounded-full bg-[var(--hw-chip)] px-3.5 text-[0.8125rem] font-medium hw-edge disabled:opacity-35">Original</button>
        <motion.button whileTap={press} transition={snappy} onClick={() => { void save(); }} disabled={!src || busy || untouched}
          className="h-10 rounded-full bg-[var(--accent)] px-4 text-[0.875rem] font-semibold text-black disabled:opacity-40">{busy ? "Saving…" : "Save copy"}</motion.button>
      </header>

      <div className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden px-3"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="relative max-h-full max-w-full">
          <canvas ref={view} role="img" aria-label="Edited photo" className="block max-h-[calc(100dvh-300px)] max-w-full object-contain" />
          {tab === "crop" && <Thirds />}
          {comparing && <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-[var(--hw-veil)] px-3 py-1 text-[0.75rem] hw-edge">Original</span>}
        </div>
        {!src && <span className="hw-lcd absolute text-[0.75rem]">LOADING</span>}
        <AnimatePresence>
          {resumed && !past.length && !untouched && (
            <motion.span key="resumed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="pointer-events-none absolute top-2 rounded-full bg-[var(--hw-veil)] px-3 py-1 text-[0.75rem] hw-edge">Picked up where you left off</motion.span>
          )}
          {note && (
            <motion.span key="note" role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="pointer-events-none absolute bottom-2 rounded-full bg-[var(--hw-veil)] px-3 py-1 text-[0.75rem] hw-edge">{note}</motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 px-3 pb-2 pt-3" style={{ minHeight: 150 }}>
        {tab === "adjust" && (
          <div>
            <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-3 [scrollbar-width:none]">
              {ADJUSTMENTS.map((x) => (
                <button key={x.key} onClick={() => { tap(); setAdj(x.key); }} aria-pressed={adj === x.key} className={chip(adj === x.key)}>
                  {x.label}{edit.adj[x.key] !== 0 && adj !== x.key ? " •" : ""}
                </button>
              ))}
            </div>
            <Slider label={a.label} min={a.min} max={a.max} value={edit.adj[a.key]} onStart={mark}
              onChange={(v) => change({ ...edit, adj: { ...edit.adj, [a.key]: v } }, false)}
              onReset={() => change({ ...edit, adj: { ...edit.adj, [a.key]: 0 } })} />
            <div className="-mx-3 mt-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
              <button onClick={() => { tap(); copyRecipe(edit); setHasRecipe(true); flash("Edit copied. Open another photo and tap Paste edit."); }} disabled={untouched} className={`${chip(false)} disabled:opacity-35`}>Copy edit</button>
              <button onClick={() => { const r = loadRecipe(); if (!r) return; tap(); change({ ...edit, ...r }); flash("Edit pasted"); }} disabled={!hasRecipe} className={`${chip(false)} disabled:opacity-35`}>Paste edit</button>
              {onSaveLook && (
                <button onClick={() => { const p = editPreset({ ...NEW_EDIT, adj: edit.adj, curve: edit.curve, mix: edit.mix }, look); if (!p) return; tap(); onSaveLook({ ...p, name: look ? `${look.name} edit` : "My edit", blurb: "Saved from the editor." }); flash("Saved to My Looks"); }}
                  disabled={untouched} className={`${chip(false)} disabled:opacity-35`}>Save as my look</button>
              )}
            </div>
          </div>
        )}

        {tab === "curve" && (
          <div className="space-y-2">
            <CurvePreview curve={edit.curve} />
            {CURVE.map((k) => (
              <Slider key={k.key} label={k.label} min={-1} max={1} value={edit.curve[k.key]} onStart={mark} compact
                onChange={(v) => change({ ...edit, curve: { ...edit.curve, [k.key]: v } }, false)}
                onReset={() => change({ ...edit, curve: { ...edit.curve, [k.key]: 0 } })} />
            ))}
          </div>
        )}

        {tab === "colour" && (
          <div className="space-y-2">
            <div className="flex justify-between gap-1 pb-1" role="radiogroup" aria-label="Colour to change">
              {BANDS.map((b) => {
                const m = edit.mix[b.key], on = band === b.key, used = m.h !== 0 || m.s !== 0 || m.l !== 0;
                return (
                  <button key={b.key} role="radio" aria-checked={on} aria-label={b.key} onClick={() => { tap(); setBand(b.key); }}
                    className="flex h-9 w-9 items-center justify-center rounded-full">
                    <span className={`block h-7 w-7 rounded-full ${on ? "ring-2 ring-white ring-offset-2 ring-offset-black" : ""}`} style={{ background: b.swatch }}>
                      {used && !on ? <span className="mt-[22px] block h-1.5 w-1.5 translate-x-[11px] rounded-full bg-white" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            {(["h", "s", "l"] as const).map((k) => (
              <Slider key={k} label={`${band} ${k === "h" ? "hue" : k === "s" ? "saturation" : "brightness"}`} min={-1} max={1} value={edit.mix[band][k]} onStart={mark} compact
                onChange={(v) => change({ ...edit, mix: { ...edit.mix, [band]: { ...edit.mix[band], [k]: v } } }, false)}
                onReset={() => change({ ...edit, mix: { ...edit.mix, [band]: { ...edit.mix[band], [k]: 0 } } })} />
            ))}
          </div>
        )}

        {tab === "crop" && (
          <div className="space-y-3">
            <div className="-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
              <button onClick={() => { tap(); change({ ...edit, rot: (edit.rot + 1) % 4, panX: 0, panY: 0 }); }} className={chip(false)} aria-label="Turn a quarter right">
                <span className="flex items-center gap-1.5"><I n="flip" className="h-4 w-4" />Turn</span>
              </button>
              <button onClick={() => { tap(); change({ ...edit, flip: !edit.flip }); }} aria-pressed={edit.flip} className={chip(edit.flip)}>Mirror</button>
              {RATIOS.map((r) => (
                <button key={r.id} onClick={() => { tap(); change({ ...edit, ratio: r.id, panX: 0, panY: 0 }); }} aria-pressed={edit.ratio === r.id} className={chip(edit.ratio === r.id)}>{r.label}</button>
              ))}
            </div>
            <Slider label="Straighten" min={-15} max={15} step={0.1} unit="°" value={edit.angle} onStart={mark}
              onChange={(v) => change({ ...edit, angle: v }, false)} onReset={() => change({ ...edit, angle: 0 })} />
            <Slider label="Zoom" min={1} max={3} step={0.01} unit="×" rest={1} value={edit.zoom} onStart={mark}
              onChange={(v) => change({ ...edit, zoom: v }, false)} onReset={() => change({ ...edit, zoom: 1, panX: 0, panY: 0 })} />
            <p className="text-[0.6875rem] text-white/60">Drag the photo to move the crop.</p>
          </div>
        )}

        {tab === "looks" && (
          <div className="-mx-3 flex gap-2.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
            <button onClick={() => { tap(); change({ ...edit, look: null }); }} aria-pressed={!edit.look} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
              <span className={`flex h-[88px] w-[68px] items-center justify-center rounded-xl bg-white/[0.07] ring-2 ${edit.look ? "ring-transparent" : "ring-[var(--accent)]"}`}><I n="close" className="h-5 w-5 text-white/50" /></span>
              <span className="text-[0.6875rem] text-white/60">No look</span>
            </button>
            {cameras.slice(0, drawn).map((c) => (
              <LookTile key={c.preset.id} id={c.preset.id} src={shot.blob} preset={c.preset} label={c.preset.name} on={edit.look === c.preset.id} onPick={pickLook} />
            ))}
            {moreLeft && <span ref={endRef} className="w-10 shrink-0" />}
          </div>
        )}
      </div>

      <nav aria-label="Editor tools" className="flex shrink-0 justify-center gap-1 border-t border-[var(--hw-line)] px-3 pt-1.5">
        {([["crop", "Crop", "ratio"], ["adjust", "Adjust", "sliders"], ["curve", "Curve", "level"], ["colour", "Colour", "image"], ["looks", "Looks", "looks"]] as const).map(([k, label, icon]) => (
          <button key={k} onClick={() => { tap(); setTab(k); }} aria-current={tab === k ? "page" : undefined} className="flex flex-1 flex-col items-center gap-[3px] pb-1.5 pt-1">
            <I n={icon} className={`h-[22px] w-[22px] ${tab === k ? "text-[var(--accent)]" : "text-white/65"}`} w={1.7} />
            <span className={`text-[0.6875rem] font-medium ${tab === k ? "text-[var(--accent)]" : "text-white/65"}`}>{label}</span>
          </button>
        ))}
      </nav>
    </motion.div>
  );
}

type Refs<T> = { current: T };
interface GpuJob {
  preset: Refs<ReturnType<typeof editPreset>>; cut: Refs<Cut>; view: Refs<HTMLCanvasElement | null>;
  inflight: Refs<boolean>; dirty: Refs<boolean>; original: Refs<boolean>;
}

/** Runs the tone and look on the GPU; a change that lands mid-render triggers exactly one more render. */
function kick(j: GpuJob) {
  const p = j.preset.current, c = j.cut.current, view = j.view.current;
  if (!p || !c.cv || !view || j.original.current) return;
  if (j.inflight.current) { j.dirty.current = true; return; }
  j.inflight.current = true;
  void applyLookOnto(view, c.cv, c.version, p, Math.max(c.cv.width, c.cv.height), () => !!j.preset.current && !j.original.current)
    .finally(() => { j.inflight.current = false; if (j.dirty.current) { j.dirty.current = false; kick(j); } });
}

function paint(target: HTMLCanvasElement | null, img: HTMLCanvasElement | null) {
  if (!target || !img || target === img) return;
  if (target.width !== img.width || target.height !== img.height) { target.width = img.width; target.height = img.height; }
  target.getContext("2d")!.drawImage(img, 0, 0);
}

function Thirds() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 outline outline-1 outline-white/60">
      <span className="absolute inset-y-0 left-1/3 w-px bg-white/35" /><span className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
      <span className="absolute inset-x-0 top-1/3 h-px bg-white/35" /><span className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
    </div>
  );
}

function Slider({ label, min, max, step = 0.01, unit, rest = 0, value, onStart, onChange, onReset, compact }: {
  label: string; min: number; max: number; step?: number; unit?: string; rest?: number; value: number; compact?: boolean;
  onStart: () => void; onChange: (v: number) => void; onReset: () => void;
}) {
  const shown = unit ? `${value.toFixed(unit === "°" ? 1 : 2)}${unit}` : `${value > 0 ? "+" : ""}${Math.round(value * 100)}`;
  return (
    <div>
      <div className={`flex items-center justify-between ${compact ? "" : "pb-1"}`}>
        <span className="text-[0.8125rem] text-white/70">{label}</span>
        <button onClick={() => { tap(); onReset(); }} disabled={value === rest} aria-label={`Reset ${label}`}
          className="hw-lcd rounded-full bg-[var(--hw-chip)] px-2.5 py-0.5 text-[0.75rem] hw-edge disabled:opacity-60">{shown}</button>
      </div>
      <input aria-label={label} type="range" min={min} max={max} step={step} value={value}
        onPointerDown={onStart} onKeyDown={onStart}
        onChange={(e) => {
          // The resting point pulls a little and is felt on the way past, so "none" is easy to find again.
          const raw = +e.target.value, v = Math.abs(raw - rest) < (max - min) * 0.018 ? rest : raw;
          if (v !== value && (v === rest || (v - rest) * (value - rest) < 0)) detent();
          onChange(v);
        }}
        className="w-full" />
    </div>
  );
}

/** A small drawing of the tone curve, so the four sliders read as one shape. Same maths as the toneCurve layer. */
function CurvePreview({ curve }: { curve: Edit["curve"] }) {
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = i / 40, pin = Math.sqrt(Math.max(0, 4 * x * (1 - x))), g = 0.11;
    const b = (c: number) => Math.exp(-(((x - c) / g) ** 2));
    const y = Math.min(1, Math.max(0, x + 0.22 * pin * (curve.shadows * b(0.12) + curve.darks * b(0.37) + curve.lights * b(0.63) + curve.highlights * b(0.88))));
    pts.push(`${(x * 100).toFixed(1)},${(100 - y * 100).toFixed(1)}`);
  }
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="mx-auto block h-[56px] w-full rounded-lg bg-white/[0.05]">
      <line x1="0" y1="100" x2="100" y2="0" stroke="rgba(255,255,255,0.15)" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
      <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
