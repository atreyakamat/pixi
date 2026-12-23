"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { I } from "./icons";
import { reveal, snappy, tap } from "./motion";
import { renderLayout, type Layout, type LayoutPhoto } from "./layouts";
import { LAYOUTS } from "./layoutTemplates";
import { samplePhoto } from "./samplePhoto";

/** Carousel designs grouped the way people look for them. Ids that don't exist are skipped. */
const GROUPS: { title: string; note: string; ids: string[] }[] = [
  { title: "Cards and lists", note: "Recipes, days, ranks, receipts and more.", ids: ["ca-recipe", "ca-daylog", "ca-rank", "ca-receipt", "ca-lookbook", "ca-yearbook"] },
  { title: "Screens and sleeves", note: "Neon signs, old desktops, tapes, comics and broadcast bars.", ids: ["ca-neon", "ca-retrowin", "ca-vhs", "ca-comic", "ca-album", "ca-lowerthird"] },
  { title: "Paper and walls", note: "Chalkboards, blueprints, passes, calendars, letters and gallery frames.", ids: ["ca-chalk", "ca-blueprint", "ca-passport", "ca-calendar", "ca-gallery", "ca-letter", "ca-booth", "ca-stickerpack"] },
  { title: "Seamless scroll", note: "One photo runs across every page as you swipe.", ids: ["sc-tape", "sc-print", "sc-doodle", "ca-pano", "ca-filmroll"] },
  { title: "Scrapbook", note: "Paper, tape, doodles and handwriting.", ids: ["sb-scrapbook", "sb-journal", "sb-washi", "sb-torn", "sb-cork", "ca-stack", "ca-travel", "ca-stickers", "ca-ticket"] },
  { title: "Film and cameras", note: "Prints, slides and old camera screens.", ids: ["ca-instant", "ca-slide", "ca-digicam", "ca-camcorder", "ca-contact6", "ca-grainbw"] },
  { title: "Magazine", note: "Covers, zines and newsprint.", ids: ["ca-cover", "ca-editorial", "ca-zine", "ca-news", "ca-quote"] },
  { title: "Clean", note: "The photo first, almost nothing else.", ids: ["ca-full", "ca-minimal", "ca-glass", "ca-noir", "ca-pastel", "ca-sunset", "ca-post", "ca-square", "ca-story"] },
  { title: "Layouts", note: "Grids, splits and step-by-step pages.", ids: ["ca-dump", "ca-grid4", "ca-split", "ca-steps", "ca-beforeafter"] },
];

const byId = new Map(LAYOUTS.map((l) => [l.id, l]));
const seamless = (l: Layout) => l.slots.some((s) => s.pan);

/**
 * Carousels, step one: pick a design. Each tile is the design drawn with your newest photo (or the
 * sample photo), and seamless designs show two pages side by side so the run across the edge is visible.
 */
export function CarouselPicker({ photo, onPick, onScroll, onBack }: {
  /** The newest photo in the roll, to preview the designs with. */
  photo?: Blob;
  onPick: (layoutId: string) => void;
  /** The free scroll canvas: one long canvas cut into pages. */
  onScroll: () => void;
  onBack: () => void;
}) {
  const [src, setSrc] = useState<LayoutPhoto | null>(null);
  const still = useReducedMotion();

  useEffect(() => {
    let dead = false;
    void (async () => {
      let p: LayoutPhoto;
      if (photo) {
        const b = await createImageBitmap(photo, { resizeWidth: 640, resizeQuality: "medium", imageOrientation: "from-image" });
        p = { src: b, w: b.width, h: b.height };
      } else {
        const c = await samplePhoto(600, 800);
        p = { src: c, w: c.width, h: c.height };
      }
      if (dead) { (p.src as ImageBitmap).close?.(); return; }
      setSrc(p);
    })().catch(() => {});
    return () => { dead = true; };
  }, [photo]);
  useEffect(() => () => { if (src && "close" in src.src) src.src.close(); }, [src]);

  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-8 pt-3 safe-t">
      <header className="flex items-center gap-2 py-2">
        <button onClick={() => { tap(); onBack(); }} aria-label="Back to home" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge">
          <I n="chevL" className="h-5 w-5" />
        </button>
        <h1 className="t-title2 flex-1">Pick a carousel design</h1>
      </header>

      <motion.button whileTap={still ? undefined : { scale: 0.97 }} transition={snappy} onClick={() => { tap(); onScroll(); }}
        className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-[var(--hw-chip)] px-4 py-3.5 text-left hw-edge">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.06] text-[var(--accent)]"><I n="carousel" className="h-6 w-6" w={1.7} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold">Free scroll canvas</span>
          <span className="block text-[0.75rem] text-white/50">Place photos and text anywhere on one long canvas, then cut it into pages</span>
        </span>
        <I n="chevR" className="h-4 w-4 text-white/40" />
      </motion.button>

      <motion.button whileTap={still ? undefined : { scale: 0.97 }} transition={snappy}
        onClick={() => { tap(); const pool = GROUPS.flatMap((g) => g.ids).filter((id) => byId.has(id) && !byId.get(id)!.slots.some((sl) => sl.pan)); onPick(pool[Math.floor(Math.random() * pool.length)]); }}
        className="mt-2.5 flex w-full items-center gap-3 rounded-2xl bg-[var(--hw-chip)] px-4 py-3.5 text-left hw-edge">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.06] text-[var(--accent)]"><I n="wand" className="h-6 w-6" w={1.7} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold">Surprise me</span>
          <span className="block text-[0.75rem] text-white/50">Start from a random design. You can switch any time</span>
        </span>
        <I n="chevR" className="h-4 w-4 text-white/40" />
      </motion.button>

      {GROUPS.map((g, gi) => {
        const items = g.ids.map((id) => byId.get(id)).filter((l): l is Layout => !!l);
        if (!items.length) return null;
        return (
          <motion.section key={g.title} className="mt-6" aria-label={g.title}
            {...(still ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { ...reveal, delay: 0.04 * gi } })}>
            <h2 className="text-[0.9375rem] font-semibold">{g.title}</h2>
            <p className="pb-2 text-[0.75rem] text-white/45">{g.note}</p>
            <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {items.map((l) => <DesignTile key={l.id} layout={l} src={src} onPick={() => { tap(); onPick(l.id); }} />)}
            </div>
          </motion.section>
        );
      })}
    </div>
  );
}

/** One design, drawn only once it scrolls near the screen, so opening the picker stays instant. */
function DesignTile({ layout, src, onPick }: { layout: Layout; src: LayoutPhoto | null; onPick: () => void }) {
  const box = useRef<HTMLButtonElement>(null);
  const a = useRef<HTMLCanvasElement>(null);
  const b = useRef<HTMLCanvasElement>(null);
  const two = seamless(layout);

  useEffect(() => {
    const el = box.current;
    if (!el || !src) return;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const scale = 220 / layout.h;
      const draw = (cv: HTMLCanvasElement | null, index: number) => {
        if (!cv) return;
        try { renderLayout(cv, { template: layout, photos: [src], scale, slide: { index, total: two ? 2 : 1, caption: "" } }); } catch { /* a drawing failure leaves a blank tile */ }
      };
      draw(a.current, 1);
      if (two) draw(b.current, 2);
    }, { rootMargin: "160px" });
    io.observe(el);
    return () => io.disconnect();
  }, [layout, src, two]);

  return (
    <button ref={box} onClick={onPick} aria-label={`Use ${layout.name}`} className="flex shrink-0 flex-col items-start gap-1.5">
      <span className="flex h-[176px] overflow-hidden rounded-xl bg-white/[0.06] hw-edge">
        <canvas ref={a} className="h-full w-auto" />
        {two && <canvas ref={b} className="h-full w-auto" />}
      </span>
      <span className="max-w-[160px] truncate text-[0.75rem] text-white/70">{layout.name}</span>
    </button>
  );
}
