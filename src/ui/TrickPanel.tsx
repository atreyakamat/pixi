"use client";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { I, type IconName } from "./icons";
import { chip, knob } from "./hw";
import { press, sheet, snappy, tap } from "./motion";
import { useBack } from "./back";

export type Trick = { id: string; label: string; icon: IconName; on: boolean; note: string; act: () => void; disabled?: boolean };
export type TrickLink = { label: string; icon: IconName; act: () => void };

/**
 * The trick panel: every camera setting in one place, one tap from the shutter. It rises over the look
 * picker and stops just above the shutter, so you can change something and shoot without closing it.
 * Tap outside, drag the handle down, press back or tap the handle to put it away.
 */
export function TrickPanel({ open, onClose, tricks, lenses, zoom, onZoom, intensity, onIntensity, links, extra }: {
  open: boolean; onClose: () => void;
  tricks: Trick[];
  /** The phone's lenses and the digital zoom steps; left out when the camera is not live. */
  lenses?: { items: { id: string; label: string }[]; value: string; onPick: (id: string) => void };
  zoom?: number; onZoom?: (z: number) => void;
  intensity: number; onIntensity: (v: number) => void;
  links: TrickLink[];
  extra?: React.ReactNode;
}) {
  useBack(open, onClose);
  const drag = useDragControls();
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="catch" aria-hidden className="fixed inset-0 z-[25]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div key="panel" role="dialog" aria-label="Camera controls" data-pixi="trick-panel"
            className="absolute inset-x-2 z-[26] flex flex-col gap-4 rounded-[28px] bg-[var(--hw-sheet)] px-4 pb-4 pt-1.5 hw-edge"
            style={{ bottom: "calc(env(safe-area-inset-bottom) + 96px)", boxShadow: "inset 0 0 0 1px var(--hw-line), 0 -10px 30px rgba(0,0,0,.55)" }}
            initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={sheet}
            drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, i) => { if (i.offset.y > 60 || i.velocity.y > 600) onClose(); }}>
            <button onClick={() => { tap(); onClose(); }} onPointerDown={(e) => drag.start(e)} aria-label="Hide camera controls" className="flex h-6 w-16 touch-none items-center justify-center self-center">
              <span className="h-[5px] w-9 rounded-full bg-white/35" />
            </button>

            <div className="flex justify-between">
              {tricks.map((t) => (
                <motion.button key={t.id} aria-label={`${t.label}: ${t.note}`} aria-pressed={t.on} disabled={t.disabled} whileTap={press} transition={snappy}
                  onClick={() => { tap(); t.act(); }}
                  className="flex w-[60px] flex-col items-center gap-1.5 disabled:opacity-40">
                  <span className={`${knob(t.on)} h-12 w-12`}><I n={t.icon} className="h-[21px] w-[21px]" w={1.8} /></span>
                  <span className="t-caption2 text-white/80">{t.label}</span>
                  <span className={`hw-lcd -mt-1 text-[0.625rem] ${t.on ? "" : "opacity-55"}`}>{t.note.toUpperCase()}</span>
                </motion.button>
              ))}
            </div>

            {(lenses || onZoom) && (
              <div className="flex justify-center">
                <div className="flex items-center gap-0.5 rounded-full bg-[var(--hw-chip)] p-1 hw-edge">
                  {lenses?.items.map((l) => (
                    <button key={l.id} onClick={() => { tap(); lenses.onPick(l.id); }} aria-pressed={lenses.value === l.id}
                      className={`t-caption1 rounded-full px-3 py-1.5 font-semibold transition-colors ${lenses.value === l.id ? "bg-[var(--accent)] text-black" : "text-white/75"}`}>{l.label}</button>
                  ))}
                  {lenses && onZoom && <span className="mx-0.5 h-3.5 w-px bg-white/15" />}
                  {onZoom && [1, 2, 3].map((z) => {
                    const on = Math.abs((zoom ?? 1) - z) < 0.15;
                    return <button key={z} onClick={() => { tap(); onZoom(z); }} aria-pressed={on} aria-label={`Zoom ${z} times`}
                      className={`t-caption1 rounded-full px-3 py-1.5 font-semibold tabular-nums transition-colors ${on ? "bg-[var(--accent)] text-black" : "text-white/75"}`}>{z}×</button>;
                  })}
                </div>
              </div>
            )}

            <label className="flex items-center gap-3 px-1">
              <span className="t-caption2 w-[58px] text-white/55">Strength</span>
              <input aria-label="Look strength" type="range" min={0} max={1} step={0.01} value={intensity} onChange={(e) => onIntensity(+e.target.value)} className="min-w-0 flex-1 accent-[var(--accent)]" />
              <span className="hw-lcd w-10 text-right text-[0.6875rem]">{Math.round(intensity * 100)}%</span>
            </label>

            <ScrollRow>
              {links.map((l) => (
                <button key={l.label} onClick={() => { tap(); l.act(); }} className={`${chip(false)} flex items-center gap-1.5`}>
                  <I n={l.icon} className="h-[15px] w-[15px]" />{l.label}
                </button>
              ))}
              {extra}
            </ScrollRow>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/** A row that scrolls sideways when it is wider than the panel. */
function ScrollRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4" style={{ scrollbarWidth: "none" }}>
      {children}
    </div>
  );
}
