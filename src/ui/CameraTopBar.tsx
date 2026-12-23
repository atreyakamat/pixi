"use client";
import { motion } from "framer-motion";
import { I } from "./icons";
import { knob } from "./hw";
import { press, snappy, tap } from "./motion";

/**
 * The camera's top bar: the way out to the looks, flash, an amber LCD readout of what the camera is doing,
 * and the trick panel. Everything is a solid button, so it reads over any picture without a blur.
 */
export function CameraTopBar({ onHome, onLooks, flashOn, onFlash, readout, readoutLabel, rec, timerSec, tricksOpen, onTricks, disabled }: {
  /** Back to the home screen's four modes. */
  onHome?: () => void;
  onLooks: () => void;
  flashOn: boolean; onFlash: () => void;
  /** What the LCD shows, e.g. "PHOTO 3:4", "00:12", "2 OF 4". */
  readout: string; readoutLabel?: string;
  rec?: boolean;
  timerSec: number;
  tricksOpen: boolean; onTricks: () => void;
  disabled?: boolean;
}) {
  return (
    <header className="safe-t relative z-20 shrink-0">
      <div className="grid h-[56px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3">
        <div className="flex items-center gap-2">
          {onHome && (
            <motion.button whileTap={press} transition={snappy} disabled={disabled} onClick={() => { tap(); onHome(); }} aria-label="Home"
              className={`${knob()} h-11 w-11 disabled:opacity-40`}>
              <I n="home" className="h-5 w-5" />
            </motion.button>
          )}
          <motion.button whileTap={press} transition={snappy} disabled={disabled} onClick={() => { tap(); onLooks(); }} aria-label="All looks"
            className={`${knob()} h-11 w-11 disabled:opacity-40`}>
            <I n="looks" className="h-5 w-5" />
          </motion.button>
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onFlash(); }} aria-label={`Flash ${flashOn ? "on" : "off"}`} aria-pressed={flashOn}
            className={`${knob(flashOn)} h-11 w-11`}>
            <I n="bolt" className="h-5 w-5" w={2} />
          </motion.button>
        </div>

        <div className="flex min-w-0 justify-center">
          <span
            className="hw-lcd flex h-9 max-w-full items-center gap-2 whitespace-nowrap rounded-full bg-[var(--hw-chip)] px-3.5 text-[0.75rem] font-semibold hw-edge">
            {rec && <motion.span aria-hidden animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 1.4, repeat: Infinity }} className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--hw-red)]" />}
            <span className="truncate" aria-hidden={!!readoutLabel}>{readout}</span>
            {readoutLabel && <span className="sr-only">{readoutLabel}</span>}
            {timerSec > 0 && <span className="flex items-center gap-0.5 border-l border-white/15 pl-2"><I n="timer" className="h-3.5 w-3.5" w={2} />{timerSec}S</span>}
          </span>
        </div>

        <div className="flex">
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onTricks(); }} aria-label={tricksOpen ? "Hide camera controls" : "Show camera controls"} aria-expanded={tricksOpen}
            className={`${knob(tricksOpen)} h-11 w-11`}>
            <I n="sliders" className="h-5 w-5" />
          </motion.button>
        </div>
      </div>
    </header>
  );
}
