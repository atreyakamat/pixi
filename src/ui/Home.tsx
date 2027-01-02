"use client";
import { useRef, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { I, type IconName } from "./icons";
import { PixiMark } from "./Logo";
import { reveal, snappy, tap } from "./motion";
import type { RollShot } from "./Roll";
import { editDraftShot } from "./editState";
import { useGrow } from "./useGrow";

export type HomeMode = "camera" | "edit" | "carousels" | "booth";

const MODES: { id: HomeMode; title: string; hint: string; icon: IconName }[] = [
  { id: "camera", title: "Camera", hint: "Shoot through any look", icon: "camera" },
  { id: "edit", title: "Edit", hint: "Crop, adjust, add a look", icon: "sliders" },
  { id: "carousels", title: "Carousels", hint: "Strips, scrolls and slides", icon: "carousel" },
  { id: "booth", title: "Photo booth", hint: "Four shots, one strip", icon: "booth" },
];

/**
 * The front door: four big choices, the latest shots, and a way back into unfinished work.
 * Solid tiles in the Quiet hardware style; the only motion is a short rise on arrival and a press-down,
 * both off when the phone asks for reduced motion.
 */
/** Build saves a carousel as it is made, under this key (see BuildStudio). */
const BUILD_DRAFT_KEY = "pixi:build-draft:v1";
const hasBuildDraft = () => {
  try { return !!(JSON.parse(localStorage.getItem(BUILD_DRAFT_KEY) ?? "{}") as { touched?: boolean }).touched; } catch { return false; }
};
const onStorage = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };

export function Home({ shots, onPick, onOpenRoll, onOpenShot, onSettings, onContinue, onContinueEdit }: {
  shots: RollShot[];
  onPick: (m: HomeMode) => void;
  onOpenRoll: () => void;
  onOpenShot: (s: RollShot) => void;
  onSettings: () => void;
  onContinue: () => void;
  /** Reopens a photo whose edit was left unfinished. */
  onContinueEdit: (s: RollShot) => void;
}) {
  const still = useReducedMotion();
  // Read on the phone only; the prerendered page never shows the card, so the first paint matches.
  const draft = useSyncExternalStore(onStorage, hasBuildDraft, () => false);
  const editId = useSyncExternalStore(onStorage, editDraftShot, () => null);
  const editing = editId ? shots.find((s) => s.id === editId) : undefined;
  const recent = shots.filter((s) => s.kind === "photo").slice(0, 10);
  const rise = (n: number) => (still ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { ...reveal, delay: 0.04 * n } });

  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pb-6 pt-3 safe-t">
      <header className="flex items-center gap-3 py-2">
        <PixiMark size={30} />
        <span className="hw-lcd text-[0.75rem]">{String(shots.length).padStart(3, "0")} SHOTS</span>
        <span className="flex-1" />
        <button onClick={() => { tap(); onSettings(); }} aria-label="Settings" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge">
          <I n="gear" className="h-5 w-5" w={1.7} />
        </button>
      </header>

      <h1 className="t-title1 mt-3">What are we making?</h1>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {MODES.map((m, n) => (
          <motion.button key={m.id} {...rise(n)} whileTap={still ? undefined : { scale: 0.96 }}
            onClick={() => { tap(); onPick(m.id); }} aria-label={`Open ${m.title}`}
            className="flex aspect-[1/1.02] flex-col justify-between rounded-[22px] bg-[var(--hw-chip)] p-4 text-left hw-edge">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-[var(--accent)]">
              <I n={m.icon} className="h-6 w-6" w={1.7} />
            </span>
            <span>
              <span className="block text-[1.0625rem] font-semibold">{m.title}</span>
              <span className="mt-0.5 block text-[0.75rem] leading-snug text-white/50">{m.hint}</span>
            </span>
          </motion.button>
        ))}
      </div>

      {draft && (
        <motion.button {...rise(4)} onClick={() => { tap(); onContinue(); }}
          className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--hw-chip)] px-4 py-3 text-left hw-edge">
          <I n="carousel" className="h-5 w-5 text-[var(--accent)]" w={1.7} />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">Continue your carousel</span>
            <span className="block text-[0.75rem] text-white/50">Saved as you left it</span>
          </span>
          <I n="chevR" className="h-4 w-4 text-white/60" />
        </motion.button>
      )}

      {editing && (
        <motion.button {...rise(5)} onClick={() => { tap(); onContinueEdit(editing); }}
          className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--hw-chip)] px-3 py-2.5 text-left hw-edge">
          <img src={editing.url} alt="" className="h-11 w-9 rounded-md object-cover" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">Continue editing</span>
            <span className="block text-[0.75rem] text-white/50">Your changes are kept until you save</span>
          </span>
          <I n="chevR" className="h-4 w-4 text-white/60" />
        </motion.button>
      )}

      <section className="mt-6" aria-label="Latest shots">
        <div className="flex items-center justify-between pb-2">
          <h2 className="text-[0.8125rem] font-semibold uppercase tracking-wide text-white/50">Latest</h2>
          <button onClick={() => { tap(); onOpenRoll(); }} className="text-[0.8125rem] font-medium text-[var(--accent)]">See roll</button>
        </div>
        {recent.length
          ? <RecentStrip shots={recent} onOpen={onOpenShot} />
          : <p className="rounded-2xl bg-white/[0.03] px-4 py-5 text-[0.8125rem] text-white/65 hw-edge">Nothing yet. Every shot you take is saved automatically and shows up here.</p>}
      </section>
    </div>
  );
}

function RecentStrip({ shots, onOpen }: { shots: RollShot[]; onOpen: (s: RollShot) => void }) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div ref={row} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {shots.map((s) => (
        <button key={s.id} onClick={() => { tap(); onOpen(s); }} aria-label="Open this photo"
          className="h-[104px] w-[78px] shrink-0 overflow-hidden rounded-xl bg-white/[0.05] hw-edge">
          <img src={s.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        </button>
      ))}
    </div>
  );
}

/** Edit, step one: pick a photo from the roll or bring one in from the phone. */
export function EditPicker({ shots, onPick, onImport, onBack }: {
  shots: RollShot[];
  onPick: (s: RollShot) => void;
  onImport: (files: FileList | null) => void;
  onBack: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const photos = shots.filter((s) => s.kind === "photo");
  const [drawn, endRef, moreLeft] = useGrow(photos.length, 60);
  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-6 pt-3 safe-t">
      <header className="flex items-center gap-2 py-2">
        <button onClick={() => { tap(); onBack(); }} aria-label="Back to home" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge">
          <I n="chevL" className="h-5 w-5" />
        </button>
        <h1 className="t-title2 flex-1">Edit a photo</h1>
      </header>
      <motion.button whileTap={{ scale: 0.97 }} transition={snappy} onClick={() => { tap(); file.current?.click(); }}
        className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-[var(--accent)] px-4 py-3.5 text-left text-black">
        <I n="image" className="h-5 w-5" w={1.9} />
        <span className="flex-1 text-[0.9375rem] font-semibold">From your phone</span>
        <I n="plus" className="h-5 w-5" w={2} />
      </motion.button>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { onImport(e.target.files); e.target.value = ""; }} />
      <p className="mt-5 pb-2 text-[0.8125rem] font-semibold uppercase tracking-wide text-white/50">Or from your roll</p>
      {photos.length ? (
        <div className="grid grid-cols-3 gap-1.5">
          {photos.slice(0, drawn).map((s) => (
            <button key={s.id} onClick={() => { tap(); onPick(s); }} aria-label="Edit this photo" className="pixi-tile aspect-[3/4] overflow-hidden rounded-lg bg-white/[0.05]">
              <img src={s.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : <p className="text-[0.8125rem] text-white/65">Your roll is empty. Bring a photo in from your phone, or take one first.</p>}
      {moreLeft && <div ref={endRef} aria-hidden className="h-8" />}
    </div>
  );
}
