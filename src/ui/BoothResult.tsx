"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { I } from "./icons";
import { chip } from "./hw";
import { press, snappy, tap } from "./motion";
import { renderLayout, type Layout } from "./layouts";

/**
 * What the booth hands you after four shots: the strip slides out of the slot like a real print, and you
 * can retake any one photo, keep it as a strip, or keep it as a looping clip. Leaving keeps the strip,
 * so nothing taken in the booth is ever lost.
 */
export function BoothResult({ frames, layout, canClip, busy, onRetake, onKeep, onClip, onDiscard }: {
  frames: ImageBitmap[];
  layout: Layout;
  canClip: boolean;
  busy: boolean;
  onRetake: (i: number) => void;
  onKeep: () => void;
  onClip: () => void;
  onDiscard: () => void;
}) {
  const strip = useRef<HTMLCanvasElement>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  const still = useReducedMotion();

  useEffect(() => {
    if (!strip.current) return;
    renderLayout(strip.current, { template: layout, scale: 1, photos: frames.map((f) => ({ src: f, w: f.width, h: f.height })) });
  }, [frames, layout]);

  return (
    <motion.div className="fixed inset-0 z-[85] mx-auto flex max-w-md flex-col bg-[var(--hw-base)] text-white safe-t safe-b"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <header className="flex h-[56px] shrink-0 items-center gap-2 px-3">
        <span className="hw-lcd rounded-full bg-[var(--hw-chip)] px-3 py-1.5 text-[0.75rem] hw-edge">PRINTED</span>
        <span className="flex-1" />
        <button onClick={() => { tap(); if (sure) onDiscard(); else setSure(true); }} disabled={busy}
          className={`h-10 rounded-full px-3.5 text-[0.8125rem] font-medium hw-edge disabled:opacity-40 ${sure ? "bg-[var(--hw-red)] text-white" : "bg-[var(--hw-chip)]"}`}>{sure ? "Tap again to throw away" : "Start over"}</button>
      </header>

      {/* The print slot: a dark bar the strip slides down out of. */}
      <div className="relative mx-auto mt-1 h-3 w-[70%] rounded-full bg-black shadow-[inset_0_2px_6px_rgba(0,0,0,.9)]" aria-hidden />
      <div className="relative flex min-h-0 flex-1 justify-center overflow-hidden px-6">
        <motion.div initial={still ? false : { y: "-102%" }} animate={{ y: 0 }} transition={{ duration: 1.8, ease: [0.22, 0.8, 0.3, 1] }} className="h-full pt-1">
          <canvas ref={strip} role="img" aria-label="Your photo booth strip" className="block h-full max-h-full w-auto rounded-sm shadow-2xl" />
        </motion.div>
      </div>

      <div className="shrink-0 space-y-3 px-4 pb-4 pt-3">
        <div>
          <p className="pb-2 text-[0.75rem] text-white/50">{pick === null ? "Tap a photo to retake just that one." : `Photo ${pick + 1} selected.`}</p>
          <div className="flex gap-2">
            {frames.map((f, i) => <Thumb key={i} bmp={f} on={pick === i} label={`Photo ${i + 1}`} onPick={() => { tap(); setPick(pick === i ? null : i); }} />)}
            {pick !== null && (
              <button onClick={() => { tap(); onRetake(pick); }} disabled={busy} className={`${chip(true)} self-center disabled:opacity-40`}>Retake {pick + 1}</button>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onKeep(); }} disabled={busy}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-50">
            <I n="save" className="h-[18px] w-[18px]" />{busy ? "Saving…" : "Keep the strip"}
          </motion.button>
          {canClip && (
            <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onClip(); }} disabled={busy}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--hw-chip)] px-4 py-3.5 text-[0.9375rem] font-semibold hw-edge disabled:opacity-50">
              <I n="film" className="h-[18px] w-[18px]" />Loop clip
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function Thumb({ bmp, on, label, onPick }: { bmp: ImageBitmap; on: boolean; label: string; onPick: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const k = 120 / Math.max(bmp.width, bmp.height);
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  }, [bmp]);
  return (
    <button onClick={onPick} aria-pressed={on} aria-label={label} className={`h-[60px] w-[60px] overflow-hidden rounded-xl ring-2 ${on ? "ring-[var(--accent)]" : "ring-transparent"}`}>
      <canvas ref={cv} className="h-full w-full object-cover" />
    </button>
  );
}
