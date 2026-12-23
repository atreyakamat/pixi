"use client";
 
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Preset } from "@/engine/types";
import { FILMS } from "@/presets/films";
import { I } from "./icons";
import { snappy, press, tap, fade } from "./motion";
import { withFilm, type CameraDef } from "./cameras";
import { thumbFor } from "./thumbs";
import { FEATURED } from "@/presets/rank";

type Tab = "best" | "looks" | "films" | "mine";

/** One preview tile. Renders its picture when it scrolls into view, so a long shelf costs nothing until it is seen. */
function Tile({ preset, tag, label, sub, on, onPick, root }: { preset: Preset | null; tag: string; label: string; sub?: string; on: boolean; onPick: () => void; root: React.RefObject<HTMLDivElement | null> }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !preset) return;
    let dead = false;
    const io = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      io.disconnect();
      void thumbFor(preset, tag).then((u) => { if (!dead) setSrc(u); }).catch(() => {});
    }, { root: root.current, rootMargin: "0px 240px" });
    io.observe(el);
    return () => { dead = true; io.disconnect(); };
  }, [preset, tag, root]);
  return (
    <button ref={ref} onClick={() => { tap(); onPick(); }} aria-pressed={on} aria-label={label} className="w-[62px] shrink-0 text-left">
      <span className={`block h-[78px] w-[62px] overflow-hidden rounded-[12px] bg-white/[0.08] transition-shadow ${on ? "shadow-[0_0_0_2px_#fff]" : ""}`}>
        {preset ? (src ? <img src={src} alt="" className="h-full w-full object-cover" /> : null)
          : <span className="flex h-full w-full flex-col items-center justify-center text-[0.6875rem] text-white/50"><span className="text-lg">∅</span>None</span>}
      </span>
      <span className={`mt-1 block truncate text-[0.625rem] ${on ? "font-semibold text-white" : "text-white/55"}`}>{label}</span>
      {sub ? <span className="block truncate text-[0.5625rem] text-white/50">{sub}</span> : null}
    </button>
  );
}

/**
 * A tray that slides up from the bottom of the screen, below the viewfinder: change look or film in one tap and see it live, without leaving the camera. Nothing is drawn over the picture.
 * Previews are rendered on the chosen sample photo. "Layers" and "New look" open the Builder.
 */
export function QuickTray({ open, onClose, cams, camId, onCam, baseCam, filmId, onFilm, favs, intensity, onIntensity, onLayers, onNew }: {
  open: boolean; onClose: () => void;
  cams: CameraDef[]; camId: string; onCam: (id: string) => void;
  baseCam: CameraDef; filmId: string | null; onFilm: (id: string | null) => void;
  favs: string[]; intensity: number; onIntensity: (v: number) => void;
  onLayers: () => void; onNew: () => void;
}) {
  const mine = useMemo(() => cams.filter((c) => c.row === "Mine"), [cams]);
  const looks = useMemo(() => {
    const rest = cams.filter((c) => c.row !== "Mine");
    const fav = new Set(favs);
    return [...rest.filter((c) => fav.has(c.preset.id)), ...rest.filter((c) => !fav.has(c.preset.id))];
  }, [cams, favs]);
  const best = useMemo(() => FEATURED.map((id) => cams.find((c) => c.preset.id === id)).filter((c): c is CameraDef => !!c), [cams]);
  const [tab, setTab] = useState<Tab>("best");
  const scroller = useRef<HTMLDivElement>(null);
  const seg = (t: Tab, label: string) => (
    <button key={t} onClick={() => { tap(); setTab(t); }} aria-pressed={tab === t}
      className={`rounded-full px-3 py-1 text-[0.75rem] font-semibold transition-colors ${tab === t ? "bg-[var(--accent)] text-black" : "text-white/65"}`}>{label}</button>
  );
  const list = tab === "mine" ? mine : tab === "best" ? best : looks;

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="tray" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={snappy}
          className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 rounded-[20px] bg-[var(--hw-sheet)] pb-2.5 pt-2 shadow-[0_-8px_30px_rgba(0,0,0,0.5),inset_0_0_0_1px_var(--hw-line)]" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-1.5 px-3 pb-2">
            <div className="flex gap-0.5 rounded-full bg-white/[0.08] p-0.5">{seg("best", "Best")}{seg("looks", "All")}{seg("films", "Films")}{seg("mine", "Mine")}</div>
            <div className="flex-1" />
            <button onClick={() => { tap(); onLayers(); }} className="flex items-center gap-1 rounded-full bg-white/[0.1] px-2.5 py-1 text-[0.75rem] font-medium"><I n="sliders" className="h-3.5 w-3.5" />Layers</button>
            <button onClick={() => { tap(); onClose(); }} aria-label="Close quick looks" className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.1]"><I n="close" className="h-3.5 w-3.5" w={2.2} /></button>
          </div>

          <div ref={scroller} className="flex gap-2.5 overflow-x-auto px-3" style={{ scrollbarWidth: "none" }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade} className="flex gap-2.5">
                {tab === "films" ? (
                  <>
                    <Tile key="none" preset={null} tag="" label="No film" on={filmId === null} onPick={() => onFilm(null)} root={scroller} />
                    {FILMS.map((f) => (
                      <Tile key={f.id} preset={withFilm(baseCam.preset, f)} tag={`film:${f.id}`} label={f.name} sub={f.maker} on={filmId === f.id} onPick={() => onFilm(f.id)} root={scroller} />
                    ))}
                  </>
                ) : (
                  <>
                    {tab === "mine" && (
                      <button onClick={() => { tap(); onNew(); }} className="w-[62px] shrink-0 text-left" aria-label="New look">
                        <span className="flex h-[78px] w-[62px] flex-col items-center justify-center gap-1 rounded-[12px] border border-dashed border-white/25 text-[0.6875rem] text-white/60"><I n="plus" className="h-5 w-5" />New</span>
                        <span className="mt-1 block truncate text-[0.625rem] text-white/55">Build one</span>
                      </button>
                    )}
                    {tab === "mine" && mine.length === 0 && <p className="self-center pr-4 text-[0.75rem] text-white/65">Looks you save show up here.</p>}
                    {list.map((c) => (
                      <Tile key={c.preset.id} preset={c.preset} tag="" label={c.preset.name} sub={c.brand} on={c.preset.id === camId} onPick={() => onCam(c.preset.id)} root={scroller} />
                    ))}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <label className="mt-2.5 flex items-center gap-3 px-3 text-[0.6875rem] text-white/55">
            <span className="w-[50px]">Strength</span>
            <input aria-label="Strength" type="range" min={0} max={1} step={0.01} value={intensity} onChange={(e) => onIntensity(+e.target.value)} className="flex-1 accent-[var(--accent)]" />
            <span className="w-8 text-right tabular-nums">{Math.round(intensity * 100)}%</span>
          </label>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The button that opens the tray. Lives in the controls under the viewfinder, never over the picture. */
export function QuickToggle({ onOpen }: { onOpen: () => void }) {
  return (
    <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onOpen(); }} aria-label="Quick looks"
      className="flex h-9 items-center gap-1.5 rounded-full bg-[var(--hw-chip)] hw-edge px-3 text-[0.8125rem] font-semibold">
      <I n="looks" className="h-[17px] w-[17px]" />Looks
    </motion.button>
  );
}
