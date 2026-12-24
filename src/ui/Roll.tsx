"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { I } from "./icons";
import { useObjectUrl, useObjectUrls } from "./useObjectUrl";
import { fade, morph, press, snappy, tap } from "./motion";
import { bytesLabel, copyText, onThisDay, shotMeta } from "./meta";
import { Sheet } from "./Sheet";
import { PAPER, stickerSheets, type Paper, type StickerShape } from "./compose";
import { Recap } from "./Recap";
import { useBack } from "./back";

export interface RollShot {
  id: string; url: string; kind: "photo" | "video"; ext: string; blob: Blob; created: number; exported?: boolean;
  camera?: string; look?: string; film?: string; geo?: { lat: number; lon: number }; liked?: boolean;
}

/** "15.4909° N, 73.8278° E" — a rough fix, never a place name or a map, so nothing has to leave the phone to show it. */
function coordLabel(geo: { lat: number; lon: number }) {
  const part = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
  return `${part(geo.lat, "N", "S")}, ${part(geo.lon, "E", "W")}`;
}

const dayOf = (t: number) => {
  const d = new Date(t), now = new Date();
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, now)) return "Today";
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (same(d, y)) return "Yesterday";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};

/** How many tiles the grid draws at first, and how many more each time the end comes near. */
const PAGE = 120;

export interface BinnedShot { id: string; kind: "photo" | "video"; blob: Blob; thumb?: Blob; created: number; binned: number }

export function Roll({ shots, trash, onShare, onSave, onDelete, onCamera, onImport, onMakeStrip, onRestore, onDrop, onEmptyBin, onClip, onLike, onExportPages, onSharePages, onRestyle, onEdit, onBlend, sealed, rollCount, onDevelop, backedUp, backupTick }: {
  /** Web cloud backup: is this shot safely in the vault? `backupTick` changes when that answer might have. */
  backedUp?: (id: string) => boolean; backupTick?: number;
  shots: RollShot[]; trash: BinnedShot[];
  /** Save or share the recap card. */
  onExportPages: (blobs: Blob[], ext: string) => Promise<void>; onSharePages: (blobs: Blob[], ext: string) => Promise<void>;
  onShare: (s: RollShot) => void; onSave: (s: RollShot) => void; onDelete: (s: RollShot) => void;
  onCamera: () => void; onImport: (files: FileList | null) => void; onMakeStrip: (ids: string[]) => void;
  onRestore: (id: string) => void; onDrop: (id: string) => void; onEmptyBin: () => void;
  /** Makes a short clip of the photo developing. Absent where the browser cannot record video. */
  onClip?: (s: RollShot) => void;
  /** Hearts or un-hearts a shot. Local only — nothing about a like leaves the phone. */
  onLike: (s: RollShot) => void;
  /** Opens the restyle sheet for a photo. */
  onRestyle?: (s: RollShot) => void;
  /** Crop, straighten and adjust in the editor. */
  onEdit?: (s: RollShot) => void;
  /** Lays two photos over each other as one double exposure. */
  onBlend?: (a: RollShot, b: RollShot) => void;
  /** Shots still sealed on the roll in the camera, and how far through that roll it is. */
  sealed?: Set<string>; rollCount?: { n: number; size: number } | null; onDevelop?: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [bin, setBin] = useState(false);
  // Keyed to the shot it belongs to, so switching photos starts with the panel closed without an effect.
  const [infoFor, setInfoFor] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [dims, setDims] = useState<{ id: string; w: number; h: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("all");
  const [recap, setRecap] = useState(false);
  const [print, setPrint] = useState(false);
  const [paper, setPaper] = useState<Paper>("a4");
  const [shape, setShape] = useState<StickerShape>("rounded");
  const [cut, setCut] = useState(true);
  const [making, setMaking] = useState(false);
  const memories = useMemo(() => onThisDay(shots), [shots]);
  useBack(print, () => setPrint(false));
  useBack(recap, () => setRecap(false));
  // Pinch to zoom in the viewer. While zoomed, one finger pans and the sideways swipe is paused.
  const [zs, setZs] = useState({ id: "", s: 1, x: 0, y: 0, live: false });
  // A zoom belongs to the shot it was made on, so opening another one starts at 1x.
  const zoom = zs.id === open ? zs : { id: open ?? "", s: 1, x: 0, y: 0, live: false };
  const setZoom = (f: (z: typeof zoom) => Partial<typeof zoom>) => setZs((p) => { const z = p.id === open ? p : { id: open ?? "", s: 1, x: 0, y: 0, live: false }; return { ...z, ...f(z), id: open ?? "" }; });
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const pan = useRef<{ x: number; y: number } | null>(null);
  const touched = useRef(false);
  const dist = (t: React.TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) { pinch.current = { d: dist(e.touches), s: zoom.s }; touched.current = true; setZoom(() => ({ live: true })); }
    else if (e.touches.length === 1 && zoom.s > 1) { pan.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; setZoom(() => ({ live: true })); }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinch.current) {
      const s = Math.min(5, Math.max(1, (pinch.current.s * dist(e.touches)) / pinch.current.d));
      setZoom(() => (s === 1 ? { s, x: 0, y: 0 } : { s }));
    } else if (e.touches.length === 1 && pan.current && zoom.s > 1) {
      const dx = e.touches[0].clientX - pan.current.x, dy = e.touches[0].clientY - pan.current.y;
      pan.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      setZoom((z) => { const lim = (z.s - 1) * 200; return { x: Math.max(-lim, Math.min(lim, z.x + dx)), y: Math.max(-lim, Math.min(lim, z.y + dy)) }; });
    }
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) pinch.current = null;
    if (e.touches.length === 0) { pan.current = null; setZoom(() => ({ live: false })); window.setTimeout(() => { touched.current = false; }, 80); }
  };
  const lastTap = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);

  // Previews for the bin exist only while it is open and are revoked when it closes.
  const binUrls = useObjectUrls(bin ? trash : null, (t) => t.thumb ?? t.blob);
  const toggle = (id: string) => { tap(); setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id])); };
  const stopPicking = () => { setPicking(false); setChosen([]); };
  useBack(picking, stopPicking);
  useBack(open !== null, () => setOpen(null));
  const cur = shots.find((s) => s.id === open);
  // Search and filters only choose what the grid shows; the roll itself is untouched.
  const topLooks = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of shots) if (s.look) m.set(s.look, (m.get(s.look) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
  }, [shots]);
  const view = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return shots.filter((s) => {
      if (chip === "liked" && !s.liked) return false;
      if (chip === "photo" && s.kind !== "photo") return false;
      if (chip === "video" && s.kind !== "video") return false;
      if (chip.startsWith("look:") && s.look !== chip.slice(5)) return false;
      if (!needle) return true;
      const d = new Date(s.created);
      const hay = [s.look, s.film, s.camera, s.kind, s.ext, d.toLocaleDateString(undefined, { month: "long", year: "numeric", day: "numeric", weekday: "long" })].join(" ").toLowerCase();
      return needle.split(/\s+/).every((w) => hay.includes(w));
    });
  }, [shots, q, chip]);
  const filtering = q.trim() !== "" || chip !== "all";
  /** What the viewer pages through: the filtered set, unless the open photo is outside it. */
  const list = (cur && !view.includes(cur) ? shots : view).filter((s) => !sealed?.has(s.id));

  // The grid holds small previews; the viewer loads the real photo only while it is open.
  const full = useObjectUrl(cur?.blob, cur?.id);
  const idx = cur ? list.indexOf(cur) : -1;
  const info = !!cur && infoFor === cur.id;
  const toggleInfo = () => { tap(); setInfoFor((v) => (cur && v !== cur.id ? cur.id : null)); };

  const likeNow = (s: RollShot) => { tap(); onLike(s); };
  const onImageTap = (s: RollShot) => {
    const now = Date.now();
    if (now - lastTap.current < 320) {
      if (!s.liked) likeNow(s);
      setBurst(now);
      window.setTimeout(() => setBurst((b) => (b === now ? 0 : b)), 650);
    }
    lastTap.current = now;
  };

  // Only draw what is near the screen: a roll of thousands would otherwise make every tap slow.
  const [drawn, setDrawn] = useState(PAGE);
  const moreRef = useRef<HTMLButtonElement>(null);
  const more = view.length > drawn;
  useEffect(() => {
    const el = moreRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setDrawn((n) => n + PAGE); }, { rootMargin: "900px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, drawn]);

  // The small preview shows at once; the full photo replaces it only after it has decoded, so it never blinks.
  const [sharp, setSharp] = useState("");
  const isPhoto = cur?.kind === "photo";
  useEffect(() => {
    if (!full || !isPhoto) return;
    let alive = true;
    const img = new Image();
    img.src = full;
    void img.decode().catch(() => {}).then(() => { if (alive) setSharp(full); });
    return () => { alive = false; };
  }, [full, isPhoto]);
  const ready = !!full && sharp === full;

  const groups: { day: string; items: RollShot[] }[] = [];
  for (const s of view.slice(0, drawn)) {
    const day = dayOf(s.created);
    if (groups[groups.length - 1]?.day !== day) groups.push({ day, items: [] });
    groups[groups.length - 1].items.push(s);
  }

  if (shots.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-10 text-center">
        <h2 className="t-title2">Your roll is empty</h2>
        <p className="t-body max-w-[17rem] text-white/50">Everything you shoot lands here and stays on this phone.</p>
        <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onCamera(); }} className="t-headline mt-2 rounded-full bg-white px-7 py-3.5 text-black">Take a photo</motion.button>
        <button onClick={() => fileRef.current?.click()} className="t-subhead mt-1 py-2 text-white/65 underline-offset-4 active:underline">or add from your phone</button>
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { onImport(e.target.files); e.target.value = ""; }} />
      </div>
    );
  }

  return (
    <>
      <header className="safe-t flex items-end justify-between px-4 pb-3 pt-3">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-[-0.02em]">Roll</h1>
          <p className="text-[0.8125rem] text-white/60">{picking ? `${chosen.length} selected` : filtering ? `${view.length} of ${shots.length}` : `${shots.length} ${shots.length === 1 ? "shot" : "shots"}`}</p>
        </div>
        <div className="flex items-center gap-2 pb-1">
          {!picking && shots.length >= 3 && (
            <button onClick={() => { tap(); setRecap(true); }} aria-label="Roll recap" className="h-9 rounded-full bg-[var(--hw-chip)] hw-edge px-3 text-[0.8125rem] font-medium">Recap</button>
          )}
          {!picking && (
            <button onClick={() => { tap(); fileRef.current?.click(); }} aria-label="Add photos or videos from your phone"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge"><I n="plus" className="h-[18px] w-[18px]" /></button>
          )}
          <button onClick={() => { tap(); if (picking) stopPicking(); else setPicking(true); }} className="text-[0.9375rem] font-medium text-[var(--accent)]">{picking ? "Cancel" : "Select"}</button>
        </div>
      </header>
      <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { onImport(e.target.files); e.target.value = ""; }} />

      {shots.length >= 6 && !picking && (
        <div className="px-4 pb-3">
          <label className="flex h-10 items-center gap-2 rounded-xl bg-white/[0.07] px-3">
            <I n="search" className="h-[16px] w-[16px] shrink-0 text-white/60" />
            <input aria-label="Search your roll" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search looks, cameras, dates" enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none placeholder:text-white/55" />
            {q && <button onClick={() => setQ("")} aria-label="Clear search" className="text-white/65"><I n="close" className="h-[14px] w-[14px]" w={2.4} /></button>}
          </label>
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto" style={{ scrollbarWidth: "none" }} role="group" aria-label="Filter your roll">
            {([["all", "All"], ["liked", "Hearted"], ["photo", "Photos"], ["video", "Videos"], ...topLooks.map((l) => [`look:${l}`, l] as const)] as const).map(([v, label]) => (
              <button key={v} onClick={() => { tap(); setChip(v); }} aria-pressed={chip === v}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.75rem] font-medium ${chip === v ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/75 hw-edge"}`}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {rollCount && (
        <section className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-2xl bg-white/[0.07] p-3" aria-label="Film roll">
          <div className="min-w-0">
            <p className="text-[0.875rem] font-semibold">Film roll · {rollCount.n} of {rollCount.size} exposed</p>
            <p className="text-[0.75rem] text-white/65">{rollCount.n >= rollCount.size ? "The roll is finished. Develop it to see your shots." : "Shots stay sealed until you develop the roll."}</p>
          </div>
          {onDevelop && rollCount.n > 0 && <button onClick={() => { tap(); onDevelop(); }} className="shrink-0 rounded-full bg-white px-3.5 py-2 text-[0.8125rem] font-semibold text-black">Develop</button>}
        </section>
      )}
      {memories.length > 0 && !picking && !filtering && (
        <section className="px-4 pb-4" aria-label="On this day">
          <h2 className="pb-2 text-[0.8125rem] font-semibold text-white/55">On this day</h2>
          <div className="flex gap-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {memories.map((m) => (
              <div key={m.year} className="shrink-0">
                <div className="flex gap-1.5">
                  {m.shots.slice(0, 4).map((s) => (
                     
                    <button key={s.id} onClick={() => { tap(); setOpen(s.id); }} aria-label={`Open photo from ${m.year}`} className="h-[84px] w-[64px] overflow-hidden rounded-xl bg-white/[0.07]"><img src={s.url} alt="" className="h-full w-full object-cover" /></button>
                  ))}
                </div>
                <p className="pt-1 text-[0.6875rem] text-white/65">{new Date().getFullYear() - m.year} {new Date().getFullYear() - m.year === 1 ? "year" : "years"} ago</p>
              </div>
            ))}
          </div>
        </section>
      )}
      {filtering && view.length === 0 && (
        <div className="px-8 py-16 text-center">
          <p className="text-[0.9375rem] text-white/55">Nothing matches.</p>
          <button onClick={() => { tap(); setQ(""); setChip("all"); }} className="mt-3 text-[0.875rem] font-medium text-[var(--accent)]">Clear search</button>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.day} className="pb-5">
          <h2 className="px-4 pb-1.5 text-[0.8125rem] font-semibold text-white/50">{g.day}</h2>
          <div className="grid grid-cols-3 gap-[3px]">
            {g.items.map((s, i) => (
              <motion.button key={s.id} layoutId={`shot-${s.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ opacity: { delay: Math.min(i, 9) * 0.02, duration: 0.25 }, layout: morph }}
                onClick={() => (picking ? toggle(s.id) : sealed?.has(s.id) ? tap() : (tap(), setOpen(s.id)))} aria-label={picking ? `Select ${s.kind}` : `Open ${s.kind} from ${g.day}`} aria-pressed={picking ? chosen.includes(s.id) : undefined}
                className="relative aspect-square overflow-hidden bg-white/[0.04]">
                {sealed?.has(s.id)
                  ? <span aria-label="Sealed on the film roll" className="flex h-full w-full items-center justify-center bg-[#16120d] text-[0.6875rem] font-semibold uppercase tracking-wide text-white/55">Sealed</span>
                  : s.kind === "photo"
                  ? <img src={s.url} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
                  : <video src={s.url} muted playsInline className="h-full w-full object-cover" />}
                {s.kind === "video" && <span className="absolute bottom-1 right-1.5 text-[0.6875rem] font-semibold drop-shadow">VIDEO</span>}
                {!picking && backupTick !== undefined && backedUp?.(s.id) && <span title="Backed up" aria-label="Backed up" className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-white"><I n="check" className="h-2.5 w-2.5" w={3.2} /></span>}
                {s.liked && !picking && <I n="heart" filled className="absolute bottom-1 left-1.5 h-3.5 w-3.5 text-[var(--hw-red)] drop-shadow" />}
                {picking && (
                  <span className={`absolute inset-0 transition-colors ${chosen.includes(s.id) ? "bg-black/35" : ""}`}>
                    <span className={`absolute bottom-1.5 right-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] ${chosen.includes(s.id) ? "border-[var(--accent)] bg-[var(--accent)] text-black" : "border-white/80 bg-black/25"}`}>
                      {chosen.includes(s.id) && <I n="check" className="h-3.5 w-3.5" w={3} />}
                    </span>
                  </span>
                )}
              </motion.button>
            ))}
          </div>
        </section>
      ))}

      {more && (
        <button ref={moreRef} onClick={() => setDrawn((n) => n + PAGE)} className="w-full py-4 text-[0.875rem] font-medium text-[var(--accent)]">Show more</button>
      )}

      {trash.length > 0 && !picking && (
        <section className="px-4 pb-24 pt-1">
          <button onClick={() => { tap(); setBin((b) => !b); }} aria-expanded={bin} className="flex w-full items-center justify-between rounded-xl bg-white/[0.05] px-4 py-3 text-left">
            <span>
              <span className="block text-[0.9375rem] font-medium">Recently deleted</span>
              <span className="block text-[0.75rem] text-white/60">{trash.length} {trash.length === 1 ? "shot" : "shots"} · kept for 30 days</span>
            </span>
            <I n="chevR" className={`h-[18px] w-[18px] text-white/55 transition-transform ${bin ? "rotate-90" : ""}`} />
          </button>
          <AnimatePresence initial={false}>
            {bin && (
              <motion.div key="bin" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={fade} className="overflow-hidden">
                <div className="grid grid-cols-3 gap-[3px] pt-[3px]">
                  {trash.map((t) => (
                    <div key={t.id} className="relative aspect-square overflow-hidden bg-white/[0.04]">
                      <img src={binUrls[t.id]} alt="" className="h-full w-full object-cover opacity-55" />
                      <div className="absolute inset-x-0 bottom-0 flex">
                        <button onClick={() => { tap(); onRestore(t.id); }} className="flex-1 bg-black/70 py-1.5 text-[0.6875rem] font-semibold">Put back</button>
                        <button onClick={() => { tap(); onDrop(t.id); }} aria-label="Delete for good" className="bg-black/70 px-2 py-1.5 text-[0.6875rem] font-semibold text-[var(--hw-red)]">✕</button>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={() => { tap(); onEmptyBin(); setBin(false); }} className="mt-2 w-full rounded-xl bg-white/[0.05] py-2.5 text-[0.8125rem] font-medium text-[var(--hw-red)]">Empty the bin</button>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

      <AnimatePresence>
        {picking && chosen.length > 0 && (
          <motion.div key="bar" initial={{ y: 70 }} animate={{ y: 0 }} exit={{ y: 70 }} transition={snappy}
            className="fixed inset-x-0 bottom-[66px] z-30 mx-auto flex w-full max-w-md gap-2 px-4 pb-2">
            {onBlend && chosen.length === 2 && chosen.every((id) => shots.find((x) => x.id === id)?.kind === "photo") && (
              <button aria-label="Blend as a double exposure" onClick={() => { const a = shots.find((x) => x.id === chosen[0]), b = shots.find((x) => x.id === chosen[1]); if (a && b) onBlend(a, b); stopPicking(); }}
                className="h-[50px] rounded-2xl bg-[var(--hw-chip)] px-4 text-[0.875rem] font-semibold hw-edge">Blend</button>
            )}
            {chosen.some((id) => shots.find((x) => x.id === id)?.kind === "photo") && (
              <button aria-label="Print as stickers" onClick={() => { tap(); setPrint(true); }} className="h-[50px] rounded-2xl bg-[var(--hw-chip)] px-4 text-[0.875rem] font-semibold hw-edge">Stickers</button>
            )}
            <button onClick={() => { onMakeStrip(chosen); stopPicking(); }} className="flex-1 rounded-2xl bg-white py-3.5 text-[0.9375rem] font-semibold text-black shadow-[0_8px_30px_rgba(0,0,0,.7)]">
              Build with {chosen.length}
            </button>
            <button aria-label="Delete selected" onClick={() => { chosen.forEach((id) => { const s2 = shots.find((x) => x.id === id); if (s2) onDelete(s2); }); stopPicking(); }}
              className="flex h-[50px] w-[50px] items-center justify-center rounded-2xl bg-[var(--hw-chip)] text-[var(--hw-red)] hw-edge"><I n="trash" className="h-[19px] w-[19px]" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {cur && (
          <motion.div key="viewer" className="fixed inset-0 z-[60] flex flex-col bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
            <div className="safe-t flex items-center justify-between px-3 pt-2">
              <motion.button whileTap={press} transition={snappy} aria-label="Close" onClick={() => setOpen(null)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge"><I n="close" className="h-[19px] w-[19px]" /></motion.button>
              <span className="text-[0.8125rem] tabular-nums text-white/65">{idx + 1} of {list.length}</span>
              <motion.button whileTap={press} transition={snappy} onClick={() => likeNow(cur)} aria-label={cur.liked ? "Unlike" : "Like"} aria-pressed={!!cur.liked}
                className={`flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge ${cur.liked ? "text-[var(--hw-red)]" : ""}`}>
                <I n="heart" filled={!!cur.liked} className="h-[19px] w-[19px]" />
              </motion.button>
            </div>

            {/* Drag this handle down (or tap it) to see what made the shot: look, film, camera, roughly where. */}
            <motion.div drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.5} dragMomentum={false}
              onDragEnd={(_, i) => { if (Math.abs(i.offset.y) > 18) toggleInfo(); }}
              onClick={toggleInfo} aria-expanded={info} aria-label="Shot details"
              className="flex cursor-grab touch-none justify-center py-1.5 active:cursor-grabbing">
              <span className="flex items-center gap-1 rounded-full bg-[var(--hw-chip)] hw-edge px-3 py-1">
                <I n="chevD" className={`h-3 w-3 text-white/50 transition-transform ${info ? "rotate-180" : ""}`} w={2.4} />
                <span className="text-[0.6875rem] font-medium text-white/50">Details</span>
              </span>
            </motion.div>

            <AnimatePresence initial={false}>
              {info && (
                <motion.div key="info" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={fade} className="overflow-hidden px-4">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl bg-white/[0.06] p-3.5 pb-3">
                    <InfoRow icon="looks" label="Look" value={cur.look ?? "Default"} />
                    <InfoRow icon="film" label="Film" value={cur.film ?? "None"} />
                    <InfoRow icon="camera" label="Camera" value={cur.camera ?? "—"} />
                    <InfoRow icon="pin" label="Taken near" value={cur.geo ? coordLabel(cur.geo) : "Off"} />
                    <InfoRow icon="info" label="Taken" value={new Date(cur.created).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} />
                    <InfoRow icon="image" label="File" value={`${cur.ext.toUpperCase()} · ${bytesLabel(cur.blob.size)}`} />
                    {dims?.id === cur.id && <InfoRow icon="ratio" label="Size" value={`${dims.w} × ${dims.h}`} />}
                    <button onClick={async () => { tap(); const ok = await copyText(JSON.stringify(shotMeta(cur, dims?.id === cur.id ? dims : undefined), null, 2)); setCopied(ok); setTimeout(() => setCopied(false), 1800); }}
                      className="col-span-2 rounded-xl bg-white/[0.08] py-2 text-[0.8125rem] font-medium text-white/80">{copied ? "Copied" : "Copy details"}</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* The tile grows into this and shrinks back on close; swipe sideways for the next shot, down to close, double-tap to like. */}
            <motion.div layoutId={`shot-${cur.id}`} transition={morph} className="relative min-h-0 flex-1 overflow-hidden" style={{ touchAction: "none" }} drag={zoom.s === 1} dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }} dragElastic={0.45}
              onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}
              onClick={() => { if (!touched.current && zoom.s === 1) onImageTap(cur); }}
              onDragEnd={(_, i) => {
                if (touched.current || zoom.s > 1) return;
                if (i.offset.y > 110 && Math.abs(i.offset.y) > Math.abs(i.offset.x)) { tap(); setOpen(null); }
                else if (i.offset.x < -70 && list[idx + 1]) { tap(); setOpen(list[idx + 1].id); }
                else if (i.offset.x > 70 && list[idx - 1]) { tap(); setOpen(list[idx - 1].id); }
              }}>
              {cur.kind === "photo"
                ? <img key={cur.id} src={ready ? full : cur.url} alt="" className="h-full w-full object-contain" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})`, transition: zoom.live ? "none" : "transform .18s ease-out" }} onLoad={(e) => { if (ready) setDims({ id: cur.id, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }); }} />
                : full && <video src={full} controls autoPlay loop playsInline className="h-full w-full object-contain" />}
              <AnimatePresence>
                {burst !== 0 && (
                  <motion.div key={burst} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: [0.5, 1.15, 1], opacity: [0, 1, 1] }} exit={{ opacity: 0, scale: 1.25 }}
                    transition={{ duration: 0.55, times: [0, 0.55, 1] }} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <I n="heart" filled className="h-24 w-24 text-white drop-shadow-[0_4px_24px_rgba(0,0,0,.55)]" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <div className="flex items-center justify-center gap-2.5 px-4 pb-5 pt-4 safe-b">
              <motion.button whileTap={press} transition={snappy} onClick={() => onSave(cur)} aria-label={cur.exported ? "Saved to your phone. Save again" : "Save to your phone"} className="flex min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-white px-3 py-3.5 text-[0.9375rem] font-semibold text-black">
                <I n={cur.exported ? "check" : "save"} className="h-[18px] w-[18px] shrink-0" /> <span className="truncate">{cur.exported ? "Saved" : "Save"}</span>
              </motion.button>
              {onEdit && cur.kind === "photo" && (
                <motion.button whileTap={press} transition={snappy} aria-label="Edit this photo" title="Edit" onClick={() => onEdit(cur)} className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-[var(--hw-chip)] hw-edge"><I n="sliders" className="h-[19px] w-[19px]" /></motion.button>
              )}
              {onRestyle && cur.kind === "photo" && (
                <motion.button whileTap={press} transition={snappy} aria-label="Change the look of this photo" title="Change the look" onClick={() => onRestyle(cur)} className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-[var(--hw-chip)] hw-edge"><I n="wand" className="h-[19px] w-[19px]" /></motion.button>
              )}
              {onClip && cur.kind === "photo" && (
                <motion.button whileTap={press} transition={snappy} aria-label="Make a develop clip" title="Develop clip" onClick={() => onClip(cur)} className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-[var(--hw-chip)] hw-edge"><I n="film" className="h-[19px] w-[19px]" /></motion.button>
              )}
              <motion.button whileTap={press} transition={snappy} aria-label="Share" onClick={() => onShare(cur)} className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-[var(--hw-chip)] hw-edge"><I n="share" className="h-[19px] w-[19px]" /></motion.button>
              <motion.button whileTap={press} transition={snappy} aria-label="Delete" onClick={() => { const next = list[idx + 1] ?? list[idx - 1]; onDelete(cur); setOpen(next?.id ?? null); }}
                className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-[var(--hw-chip)] hw-edge text-[var(--hw-red)]"><I n="trash" className="h-[19px] w-[19px]" /></motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Sheet over open={print} onClose={() => setPrint(false)} title="Sticker sheet">
        <div className="space-y-4 px-4">
          <p className="text-[0.8125rem] text-white/55">{chosen.filter((id) => shots.find((x) => x.id === id)?.kind === "photo").length} photos, cut-ready at 300 dpi. Print at 100% with no scaling.</p>
          <div className="flex gap-2" role="group" aria-label="Paper">
            {(Object.keys(PAPER) as Paper[]).map((k) => <button key={k} aria-pressed={paper === k} onClick={() => setPaper(k)} className={`rounded-full px-3.5 py-2 text-[0.8125rem] font-medium ${paper === k ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/80 hw-edge"}`}>{PAPER[k].label}</button>)}
          </div>
          <div className="flex gap-2" role="group" aria-label="Shape">
            {([["rounded", "Rounded"], ["circle", "Circle"]] as const).map(([k, l]) => <button key={k} aria-pressed={shape === k} onClick={() => setShape(k)} className={`rounded-full px-3.5 py-2 text-[0.8125rem] font-medium ${shape === k ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/80 hw-edge"}`}>{l}</button>)}
            <button aria-pressed={cut} onClick={() => setCut(!cut)} className={`rounded-full px-3.5 py-2 text-[0.8125rem] font-medium ${cut ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/80 hw-edge"}`}>Cut lines</button>
          </div>
          <button disabled={making} onClick={async () => {
            setMaking(true);
            try {
              const blobs = chosen.map((id) => shots.find((x) => x.id === id)).filter((x): x is RollShot => !!x && x.kind === "photo").map((x) => x.blob);
              const pages = await stickerSheets(blobs, { paper, shape, cutLine: cut });
              setPrint(false); stopPicking();
              await onSharePages(pages, "png");
            } finally { setMaking(false); }
          }} className="w-full rounded-2xl bg-white py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-40">{making ? "Making sheets…" : "Make sticker sheets"}</button>
        </div>
      </Sheet>
      {recap && <Recap shots={shots.filter((s) => !sealed?.has(s.id))} onClose={() => setRecap(false)} onExport={async (b, e) => { await onExportPages(b, e); setRecap(false); }} onShare={onSharePages} />}
    </>
  );
}

function InfoRow({ icon, label, value }: { icon: "looks" | "film" | "camera" | "pin" | "info" | "image" | "ratio"; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08]"><I n={icon} className="h-[15px] w-[15px] text-white/55" /></span>
      <span className="min-w-0">
        <span className="block text-[0.6875rem] text-white/60">{label}</span>
        <span className="block truncate text-[0.8125rem] font-medium">{value}</span>
      </span>
    </div>
  );
}
