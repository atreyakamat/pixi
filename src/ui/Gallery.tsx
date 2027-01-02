"use client";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Preset } from "@/engine/types";
import { thumbFor, thumbNow } from "./thumbs";
import { getSample, onSample, setSample } from "./samplePhoto";
import { PHOTOS, photoUrl } from "@/landing/photos";
import { I } from "./icons";
import { chip, knob } from "./hw";
import { fade, press, smooth, snappy, tap } from "./motion";
import { useBack } from "./back";
import { GROUPS } from "./cameras";

export interface GalleryItem { preset: Preset; maker: string; mine: boolean; group?: string }

/** How many looks are drawn at first, and how many more each time the end comes near. */
const PAGE = 24;

interface Act { pick: (id: string) => void; fav: (id: string) => void; edit?: (id: string) => void; hold: (src: string, it: GalleryItem) => void }

/** One look. Plain elements and CSS only, and drawn again only when something about this look changes: there are 150 of these. */
const Tile = memo(function Tile({ it, sample, selected, fav, act, canEdit }: { it: GalleryItem; sample: number; selected: boolean; fav: boolean; act: Act; canEdit: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = it.preset.id;
  const [got, setGot] = useState<{ sample: number; src: string } | null>(null);
  const src = got?.sample === sample ? got.src : thumbNow(it.preset);
  // Press and hold to see a look big before committing to it. A hold that turns into a scroll is
  // not a hold, so any movement cancels it.
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const stopHold = () => { if (hold.current) clearTimeout(hold.current); hold.current = null; };
  const startHold = () => {
    held.current = false;
    stopHold();
    hold.current = setTimeout(() => { if (src) { held.current = true; tap(12); act.hold(src, it); } }, 420);
  };
  useEffect(() => stopHold, []);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let dead = false;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      thumbFor(it.preset).then((u) => { if (!dead) setGot({ sample, src: u }); }).catch(() => {});
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => { dead = true; io.disconnect(); };
  }, [it.preset, sample]);

  return (
    <div ref={ref} className="tile-cv relative">
      <button
        onClick={() => { if (held.current) { held.current = false; return; } tap(); act.pick(id); }}
        onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold} onPointerMove={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={`Use ${it.preset.name}`}
        className="pixi-tile block w-full touch-manipulation select-none overflow-hidden rounded-[18px] bg-white/[0.05]">
        <span className="relative block aspect-[3/4] w-full">
          {src && <img src={src} alt="" draggable={false} className="pixi-fade h-full w-full object-cover" />}
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 to-transparent" />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 block p-2.5 text-left">
            <span className="block truncate text-[0.8125rem] font-semibold leading-tight">{it.preset.name}</span>
            <span className="block truncate text-[0.6875rem] text-white/65">{it.maker}</span>
          </span>
          <span className={`pointer-events-none absolute inset-0 rounded-[18px] transition-opacity ${selected ? "opacity-100" : "opacity-0"}`} style={{ boxShadow: "inset 0 0 0 2px var(--accent)" }} />
        </span>
      </button>
      <div className="absolute right-1.5 top-1.5 flex gap-1">
        {canEdit && (
          <button aria-label={`Edit ${it.preset.name}`} onClick={() => { tap(); act.edit?.(id); }}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--hw-veil)] text-white/90"><I n="pencil" className="h-[15px] w-[15px]" /></button>
        )}
        <button aria-label={fav ? "Remove from favourites" : "Add to favourites"} aria-pressed={fav} onClick={() => { tap(); act.fav(id); }}
          className={`flex h-8 w-8 items-center justify-center rounded-full bg-[var(--hw-veil)] ${fav ? "text-[var(--accent)]" : "text-white/70"}`}>
          <I n="star" filled={fav} className="h-[15px] w-[15px]" w={1.7} />
        </button>
      </div>
    </div>
  );
});

export function Gallery({ items, selectedId, favs, recentIds, onPick, onFav, onEdit, onNew, onShare, onSettings, onLearn, onProfile, avatar }: {
  items: GalleryItem[]; selectedId: string; favs: string[]; recentIds: string[];
  onPick: (id: string) => void; onFav: (id: string) => void; onShare: () => void; onSettings: () => void; onLearn: () => void;
  onProfile: () => void; avatar: string | null;
  /** The look builder. Absent unless Advanced is on in Settings. */
  onEdit?: (id: string) => void; onNew?: () => void;
}) {
  const [sample, setSampleState] = useState(getSample);
  useEffect(() => onSample(setSampleState), []);
  const [q, setQ] = useState("");
  const typed = useDeferredValue(q);
  // One row of choices: what's yours first, then the kinds of camera. The maker is a finer cut, kept behind the sliders button.
  const [tab, setTab] = useState("All");
  const [maker, setMaker] = useState("Any");
  const [more, setMore] = useState(false);
  const [peek, setPeek] = useState<{ src: string; name: string; maker: string } | null>(null);
  useBack(peek !== null, () => setPeek(null));
  const tabs = useMemo(() => ["All", ...(favs.length ? ["Favourites"] : []), ...(recentIds.length >= 3 ? ["Most used"] : []), ...(items.some((i) => i.mine) ? ["My Looks"] : []), ...GROUPS.filter((g) => items.some((i) => i.group === g))], [items, favs.length, recentIds.length]);
  const makers = useMemo(() => ["Any", ...new Set(items.filter((i) => !i.mine).map((i) => i.maker))], [items]);
  const list = useMemo(() => {
    const s = typed.trim().toLowerCase(), fav = new Set(favs), rank = new Map(recentIds.map((id, n) => [id, n]));
    const out = items.filter((i) => {
      if (tab === "Most used" ? !rank.has(i.preset.id) : tab === "Favourites" ? !fav.has(i.preset.id) : tab === "My Looks" ? !i.mine : tab !== "All" && i.group !== tab) return false;
      if (maker !== "Any" && i.maker !== maker) return false;
      return !s || [i.preset.name, i.preset.family, i.preset.blurb, i.maker].some((x) => x.toLowerCase().includes(s));
    });
    // The looks a person actually reaches for come first, so the shelf learns from use.
    if (tab === "Most used") out.sort((a, b) => rank.get(a.preset.id)! - rank.get(b.preset.id)!);
    return out;
  }, [items, typed, tab, maker, favs, recentIds]);

  // Only what is near the screen is drawn. A new filter starts from the first page again.
  const [drawn, setDrawn] = useState({ of: list, n: PAGE });
  const shown = drawn.of === list ? drawn.n : PAGE;
  const end = useRef<HTMLDivElement>(null);
  const left = list.length > shown;
  useEffect(() => {
    const el = end.current; if (!el || !left) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setDrawn({ of: list, n: shown + PAGE }); }, { rootMargin: "900px" });
    io.observe(el);
    return () => io.disconnect();
  }, [list, shown, left]);

  // The same handlers every time, so a tile only draws again when its own look changes.
  const latest = useRef({ onPick, onFav, onEdit });
  useEffect(() => { latest.current = { onPick, onFav, onEdit }; });
  const holdUp = useCallback((src: string, it: GalleryItem) => setPeek({ src, name: it.preset.name, maker: it.maker }), []);
  const act = useMemo<Act>(() => ({ pick: (id) => latest.current.onPick(id), fav: (id) => latest.current.onFav(id), edit: (id) => latest.current.onEdit?.(id), hold: holdUp }), [holdUp]);
  const fav = useMemo(() => new Set(favs), [favs]);
  const filtered = maker !== "Any";

  return (
    <section className="pb-6">
      <header className="safe-t flex items-center justify-between px-4 pb-2 pt-3">
        <h1 className="text-[1.75rem] font-bold tracking-[-0.02em]">Looks</h1>
        <div className="flex gap-2">
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onProfile(); }} aria-label="Your profile" className={`${knob()} h-10 w-10 overflow-hidden`}>
            {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <I n="user" className="h-[18px] w-[18px]" />}
          </motion.button>
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onLearn(); }} aria-label="Learn what Pixi can do" className={`${knob()} h-10 w-10`}><I n="info" className="h-[18px] w-[18px]" /></motion.button>
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onShare(); }} aria-label="Share and receive looks" className={`${knob()} h-10 w-10`}><I n="share" className="h-[18px] w-[18px]" /></motion.button>
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onSettings(); }} aria-label="Settings" className={`${knob()} h-10 w-10`}><I n="gear" className="h-[18px] w-[18px]" /></motion.button>
          {onNew && <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onNew(); }} aria-label="Create a new look" className={`${knob(true)} h-10 w-10`}><I n="plus" className="h-[18px] w-[18px]" w={2.2} /></motion.button>}
        </div>
      </header>

      <div className="flex gap-2 px-4 pb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white/[0.08] px-3">
          <I n="search" className="h-[17px] w-[17px] shrink-0 text-white/60" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search looks" aria-label="Search looks" className="min-w-0 flex-1 bg-transparent py-2.5 text-[0.9375rem] outline-none placeholder:text-white/55" />
          {q && <button onClick={() => setQ("")} aria-label="Clear search" className="text-white/60"><I n="close" className="h-4 w-4" /></button>}
        </div>
        <button onClick={() => { tap(); setMore((v) => !v); }} aria-expanded={more} aria-label="Preview photo and maker" className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl transition-colors ${more || filtered ? "bg-[var(--accent)] text-black" : "bg-white/[0.08] text-white/75"}`}><I n="sliders" className="h-[18px] w-[18px]" /></button>
      </div>

      <AnimatePresence initial={false}>
        {more && (
          <motion.div key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={fade} className="overflow-hidden">
            <p className="px-4 pb-1.5 text-[0.75rem] text-white/60">Show looks on</p>
            <div className="flex gap-2 overflow-x-auto px-4 py-0.5">
              {PHOTOS.map((ph, i) => (
                <button key={ph.file} onClick={() => { tap(); setSample(i); }} aria-label={`Preview looks on ${ph.title}`} aria-pressed={sample === i}
                  className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg transition-opacity ${sample === i ? "ring-2 ring-[var(--accent)]" : "opacity-60"}`}>
                  <img src={photoUrl(i)} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            <p className="px-4 pb-1.5 pt-3 text-[0.75rem] text-white/60">Made by</p>
            <div className="flex gap-2 overflow-x-auto px-4 pb-3">
              {makers.map((m) => <button key={m} aria-pressed={maker === m} onClick={() => { tap(); setMaker(m); }} className={chip(maker === m)}>{m}</button>)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div role="group" aria-label="Kind of look" className="flex gap-2 overflow-x-auto px-4 pb-4">
        {tabs.map((m) => <button key={m} aria-pressed={tab === m} onClick={() => { tap(); setTab(m); }} className={chip(tab === m)}>{m}</button>)}
      </div>

      {list.length === 0 ? (
        <div className="px-10 py-16 text-center">
          <p className="text-[0.9375rem] leading-relaxed text-white/60">{tab === "Favourites" ? "Tap the star on any look to keep it here." : "No looks match that."}</p>
          <button onClick={() => { tap(); setQ(""); setTab("All"); setMaker("Any"); }} className="mt-3 text-[0.9375rem] font-medium text-[var(--accent)]">Show all looks</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4">
          {list.slice(0, shown).map((it) => <Tile key={it.preset.id} it={it} sample={sample} selected={it.preset.id === selectedId} fav={fav.has(it.preset.id)} act={act} canEdit={!!onEdit} />)}
        </div>
      )}
      {left && <div ref={end} aria-hidden className="h-10" />}

      <AnimatePresence>
        {peek && (
          <motion.div key="peek" role="dialog" aria-label={`${peek.name} preview`}
            className="fixed inset-0 z-[65] flex flex-col items-center justify-center bg-black/95 px-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
            onClick={() => setPeek(null)}>
            <motion.img src={peek.src} alt="" initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} transition={smooth}
              className="max-h-[70vh] w-full max-w-[430px] rounded-[20px] object-contain shadow-[0_20px_60px_rgba(0,0,0,.8)]" />
            <div className="pt-4 text-center">
              <div className="text-[1.25rem] font-semibold">{peek.name}</div>
              <div className="text-[0.8125rem] text-white/65">{peek.maker}</div>
              <div className="pt-3 text-[0.75rem] text-white/50">Tap anywhere to close</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
