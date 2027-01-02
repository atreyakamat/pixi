"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Viewer } from "./Viewer";
import { AnimatePresence, motion } from "framer-motion";
import { I } from "./icons";
import { useObjectUrls } from "./useObjectUrl";
import { fade, press, snappy, tap } from "./motion";
import { onThisDay } from "./meta";
import { Sheet } from "./Sheet";
import { PAPER, stickerSheets, type Paper, type StickerShape } from "./compose";
import { Recap } from "./Recap";
import { useBack } from "./back";

export interface RollShot {
  id: string; url: string; kind: "photo" | "video"; ext: string; blob: Blob; created: number; exported?: boolean;
  camera?: string; look?: string; film?: string; geo?: { lat: number; lon: number }; liked?: boolean;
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

interface Day { day: string; items: RollShot[] }

/** The grid, drawn only when the photos in it change. Opening, pinching and swiping a photo leave it alone. */
const Grid = memo(function Grid({ groups, picking, chosen, sealed, backedUp, backupTick, onTile }: {
  groups: Day[]; picking: boolean; chosen: string[]; sealed?: Set<string>; backedUp?: (id: string) => boolean; backupTick?: number; onTile: (s: RollShot) => void;
}) {
  const on = new Set(chosen);
  return groups.map((g) => (
    <section key={g.day} className="pb-5">
      <h2 className="px-4 pb-1.5 text-[0.8125rem] font-semibold text-white/50">{g.day}</h2>
      <div className="grid grid-cols-3 gap-[3px]">
        {g.items.map((s) => (
          <button key={s.id} data-shot={s.id} onClick={() => onTile(s)} aria-label={picking ? `Select ${s.kind}` : `Open ${s.kind} from ${g.day}`} aria-pressed={picking ? on.has(s.id) : undefined}
            className="pixi-tile relative aspect-square overflow-hidden bg-white/[0.04]">
            {sealed?.has(s.id)
              ? <span aria-label="Sealed on the film roll" className="flex h-full w-full items-center justify-center bg-[#16120d] text-[0.6875rem] font-semibold uppercase tracking-wide text-white/55">Sealed</span>
              : s.kind === "photo"
                ? <img src={s.url} alt="" draggable={false} className={`h-full w-full object-cover transition-transform duration-200 ${on.has(s.id) ? "scale-[.86] rounded-lg" : ""}`} loading="lazy" decoding="async" />
                : <VideoTile src={s.url} />}
            {s.kind === "video" && <span className="absolute bottom-1 right-1.5 text-[0.6875rem] font-semibold drop-shadow">VIDEO</span>}
            {!picking && backupTick !== undefined && backedUp?.(s.id) && <span title="Backed up" aria-label="Backed up" className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-white"><I n="check" className="h-2.5 w-2.5" w={3.2} /></span>}
            {s.liked && !picking && <I n="heart" filled className="absolute bottom-1 left-1.5 h-3.5 w-3.5 text-[var(--hw-red)] drop-shadow" />}
            {picking && (
              <span className={`absolute bottom-1.5 right-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] ${on.has(s.id) ? "border-[var(--accent)] bg-[var(--accent)] text-black" : "border-white/80 bg-black/25"}`}>
                {on.has(s.id) && <I n="check" className="h-3.5 w-3.5" w={3} />}
              </span>
            )}
          </button>
        ))}
      </div>
    </section>
  ));
});

/** A video's first frame, loaded only once its tile is near the screen: a page of players at once stalls the scroll. */
function VideoTile({ src }: { src: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); setNear(true); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <span ref={box} className="block h-full w-full">{near && <video src={src} muted playsInline preload="metadata" className="h-full w-full object-cover" />}</span>;
}

export function Roll({ shots, openId, onOpened, trash, onShare, onSave, onDelete, onCamera, onImport, onMakeStrip, onRestore, onDrop, onEmptyBin, onClip, onLike, onExportPages, onSharePages, onRestyle, onEdit, onBlend, sealed, rollCount, onDevelop, backedUp, backupTick }: {
  /** Web cloud backup: is this shot safely in the vault? `backupTick` changes when that answer might have. */
  backedUp?: (id: string) => boolean; backupTick?: number;
  shots: RollShot[]; trash: BinnedShot[];
  /** Open on this photo. `onOpened` says it has been done, so coming back later opens the grid. */
  openId?: string | null; onOpened?: () => void;
  /** Save or share the recap card. */
  onExportPages: (blobs: Blob[], ext: string) => Promise<void>; onSharePages: (blobs: Blob[], ext: string) => Promise<void>;
  onShare: (s: RollShot) => void; onSave: (s: RollShot) => void; onDelete: (list: RollShot[]) => void;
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
  const [open, setOpen] = useState<string | null>(openId ?? null);
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [bin, setBin] = useState(false);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("all");
  const [recap, setRecap] = useState(false);
  const [print, setPrint] = useState(false);
  const [paper, setPaper] = useState<Paper>("a4");
  const [shape, setShape] = useState<StickerShape>("rounded");
  const [cut, setCut] = useState(true);
  const [making, setMaking] = useState(false);
  useEffect(() => { if (openId) onOpened?.(); }, [openId, onOpened]);
  const memories = useMemo(() => onThisDay(shots), [shots]);
  useBack(print, () => setPrint(false));
  useBack(recap, () => setRecap(false));
  const fileRef = useRef<HTMLInputElement>(null);

  // Previews for the bin exist only while it is open and are revoked when it closes.
  const binUrls = useObjectUrls(bin ? trash : null, (t) => t.thumb ?? t.blob);
  const toggle = (id: string) => { tap(); setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id])); };
  const stopPicking = () => { setPicking(false); setChosen([]); };
  useBack(picking, stopPicking);
  const closeViewer = useCallback(() => setOpen(null), []);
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
  const list = useMemo(() => (cur && !view.includes(cur) ? shots : view).filter((s) => !sealed?.has(s.id)), [cur, view, shots, sealed]);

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

  const groups = useMemo(() => {
    const out: Day[] = [];
    for (const s of view.slice(0, drawn)) {
      const day = dayOf(s.created);
      if (out[out.length - 1]?.day !== day) out.push({ day, items: [] });
      out[out.length - 1].items.push(s);
    }
    return out;
  }, [view, drawn]);
  // One handler for every tile, the same one each time, so the grid has no reason to draw itself again.
  const tile = useRef<(s: RollShot) => void>(() => {});
  useEffect(() => { tile.current = (s) => { if (picking) toggle(s.id); else { tap(); if (!sealed?.has(s.id)) setOpen(s.id); } }; });
  const onTile = useCallback((s: RollShot) => tile.current(s), []);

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

      <Grid groups={groups} picking={picking} chosen={chosen} sealed={sealed} backedUp={backedUp} backupTick={backupTick} onTile={onTile} />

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
            <button aria-label="Delete selected" onClick={() => { onDelete(shots.filter((x) => chosen.includes(x.id))); stopPicking(); }}
              className="flex h-[50px] w-[50px] items-center justify-center rounded-2xl bg-[var(--hw-chip)] text-[var(--hw-red)] hw-edge"><I n="trash" className="h-[19px] w-[19px]" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {cur && (
        <Viewer list={list} id={cur.id} onShow={setOpen} onClose={closeViewer} onLike={onLike} onSave={onSave} onShare={onShare} onEdit={onEdit} onRestyle={onRestyle} onClip={onClip}
          onDelete={(s) => { const i = list.indexOf(s), next = list[i + 1] ?? list[i - 1]; onDelete([s]); setOpen(next?.id ?? null); }} />
      )}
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
