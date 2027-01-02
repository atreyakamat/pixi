"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, animate, motion, useReducedMotion, type AnimationPlaybackControls } from "framer-motion";
import { I, type IconName } from "./icons";
import { knob } from "./hw";
import { fade, press, snappy, tap } from "./motion";
import { detent } from "./feel";
import { bytesLabel, copyText, shotMeta } from "./meta";
import { useBack } from "./back";
import type { RollShot } from "./Roll";

const GAP = 18;
const SPRING = { type: "spring", stiffness: 380, damping: 38, mass: 0.9 } as const;

/** "15.4909° N, 73.8278° E" — a rough fix, never a place name or a map, so nothing has to leave the phone to show it. */
function coordLabel(geo: { lat: number; lon: number }) {
  const part = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
  return `${part(geo.lat, "N", "S")}, ${part(geo.lon, "E", "W")}`;
}

/** The grid tile of a shot, which the photo grows out of and shrinks back into. */
const tileOf = (id: string) => document.querySelector<HTMLElement>(`[data-shot="${CSS.escape(id)}"]`);

/**
 * One photo, full screen. Swipe sideways and the next one comes along with the finger; pull down to put
 * it away; pinch to look closer; double-tap to heart.
 *
 * While a finger is down nothing here goes through React: the picture is moved directly, so it stays
 * under the finger however large the roll behind it is.
 */
export function Viewer({ list, id, onShow, onClose, onLike, onSave, onShare, onDelete, onEdit, onRestyle, onClip }: {
  list: RollShot[]; id: string; onShow: (id: string) => void; onClose: () => void;
  onLike: (s: RollShot) => void; onSave: (s: RollShot) => void; onShare: (s: RollShot) => void; onDelete: (s: RollShot) => void;
  onEdit?: (s: RollShot) => void; onRestyle?: (s: RollShot) => void; onClip?: (s: RollShot) => void;
}) {
  const idx = Math.max(0, list.findIndex((s) => s.id === id));
  const cur = list[idx];
  const still = useReducedMotion();
  // Lives beside the screens rather than inside one, so a screen sliding in can't carry it along.
  const host = useSyncExternalStore(() => () => {}, () => document.querySelector<HTMLElement>(".pixi-app") ?? document.body, () => null);

  const root = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const chrome = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const slides = useRef(new Map<string, HTMLDivElement>());
  const live = useRef({ idx, n: list.length, step: 0, x: 0, zoom: { s: 1, x: 0, y: 0 }, closing: false });
  const run = useRef<AnimationPlaybackControls | null>(null);

  const [infoFor, setInfoFor] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [dims, setDims] = useState<Record<string, { w: number; h: number }>>({});
  const [copied, setCopied] = useState(false);
  const info = infoFor === cur?.id;

  const setX = useCallback((x: number) => {
    live.current.x = x;
    if (track.current) track.current.style.transform = `translate3d(${x}px,0,0)`;
  }, []);
  const slide = () => slides.current.get(list[live.current.idx]?.id ?? "");
  const setZoom = (s: number, x: number, y: number) => {
    live.current.zoom = { s, x, y };
    const el = slide(); if (el) el.style.transform = s === 1 && !x && !y ? "" : `translate3d(${x}px,${y}px,0) scale(${s})`;
  };
  /** Pull-down: the photo follows, the dark behind it thins and the buttons step aside. */
  const setPull = (x: number, y: number) => {
    const k = Math.min(1, Math.abs(y) / 420), el = slide();
    if (el) el.style.transform = y || x ? `translate3d(${x}px,${y}px,0) scale(${1 - k * 0.22})` : "";
    if (back.current) back.current.style.opacity = String(1 - k * 0.75);
    for (const e of [chrome.current, foot.current]) if (e) e.style.opacity = String(1 - Math.min(1, k * 3));
  };

  // Keep the track on the right photo: on arrival, on rotation, and when one is deleted.
  useLayoutEffect(() => {
    const st = stage.current; if (!st) return;
    const place = () => { live.current.step = st.clientWidth + GAP; setX(-live.current.idx * live.current.step); };
    live.current.n = list.length;
    if (live.current.idx !== idx || !live.current.step) {
      const moved = Math.abs(live.current.x + idx * live.current.step) < 2;
      live.current.idx = idx;
      live.current.zoom = { s: 1, x: 0, y: 0 };
      if (!moved || !live.current.step) { run.current?.stop(); place(); }
    }
    const ro = new ResizeObserver(() => { if (st.clientWidth + GAP !== live.current.step) place(); });
    ro.observe(st);
    return () => ro.disconnect();
  }, [idx, list.length, host, setX]);

  /** Where the tile sits, as the transform and crop that would put the full photo exactly over it. */
  const overTile = (shotId: string) => {
    const tile = tileOf(shotId), box = stage.current?.getBoundingClientRect();
    if (!tile || !box) return null;
    tile.scrollIntoView({ block: "nearest" });
    const r = tile.getBoundingClientRect(), img = tile.querySelector("img");
    if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return null;
    const ratio = img?.naturalWidth ? img.naturalWidth / img.naturalHeight : 3 / 4;
    const w = Math.min(box.width, box.height * ratio), h = w / ratio, k = Math.max(r.width / w, r.height / h);
    const cropX = (box.width - r.width / k) / 2, cropY = (box.height - r.height / k) / 2;
    return {
      transform: `translate3d(${r.left + r.width / 2 - box.left - box.width / 2}px,${r.top + r.height / 2 - box.top - box.height / 2}px,0) scale(${k})`,
      clipPath: `inset(${cropY}px ${cropX}px)`,
    };
  };

  // The photo grows out of its tile.
  useLayoutEffect(() => {
    const el = slides.current.get(id), from = still ? null : overTile(id);
    back.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    for (const e of [chrome.current, foot.current]) e?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 90, easing: "ease-out", fill: "backwards" });
    if (el && from) el.animate([from, { transform: "none", clipPath: "inset(0px 0px)" }], { duration: 300, easing: "cubic-bezier(.2,.85,.2,1)" });
    else stage.current?.animate([{ opacity: 0, transform: "scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- arrival only
  }, [host]);

  const close = useCallback(() => {
    const l = live.current;
    if (l.closing) return;
    l.closing = true;
    run.current?.stop();
    const shot = list[l.idx], el = slides.current.get(shot?.id ?? ""), to = still || !shot ? null : overTile(shot.id);
    const opts = { duration: 230, easing: "cubic-bezier(.3,.7,.2,1)", fill: "forwards" as const };
    for (const e of [back.current, chrome.current, foot.current]) e?.animate([{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], opts);
    const a = el && to
      ? el.animate([{ transform: el.style.transform || "none", clipPath: "inset(0px 0px)" }, to], opts)
      : stage.current?.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: 160 });
    if (a) void a.finished.then(onClose, onClose); else onClose();
  }, [list, onClose, still]);
  useBack(true, close);

  const go = useCallback((to: number, v = 0) => {
    const l = live.current, next = Math.max(0, Math.min(l.n - 1, to)), moved = next !== l.idx;
    if (moved) { setZoom(1, 0, 0); l.idx = next; detent(); }
    run.current?.stop();
    run.current = animate(l.x, -next * l.step, {
      ...(still ? { duration: 0.01 } : { ...SPRING, velocity: v }), onUpdate: setX,
      // React hears about it once the photo has arrived, so the hand-over never costs a frame mid-slide.
      onComplete: () => { if (moved && list[next]) onShow(list[next].id); },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, onShow, setX, still]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(live.current.idx + 1); else if (e.key === "ArrowLeft") go(live.current.idx - 1); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go]);

  // ---- fingers ----
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef({ mode: "" as "" | "page" | "pull" | "pan" | "pinch" | "dead", x0: 0, y0: 0, at: 0, from: 0, lx: 0, lt: 0, v: 0, vy: 0, ly: 0, d: 1, z: { s: 1, x: 0, y: 0 }, mx: 0, my: 0 });
  const lastTap = useRef(0);

  const mid = () => { const p = [...pts.current.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.max(1, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) }; };
  const onDown = (e: React.PointerEvent) => {
    if (live.current.closing || (e.pointerType === "mouse" && e.button !== 0)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current;
    if (pts.current.size === 2 && cur?.kind === "photo") {
      const m = mid();
      if (s.mode === "page") go(live.current.idx);
      if (s.mode === "pull") setPull(0, 0);
      Object.assign(s, { mode: "pinch", d: m.d, mx: m.x, my: m.y, z: { ...live.current.zoom } });
      return;
    }
    if (pts.current.size > 1) return;
    // A second swipe before the first has landed: let the list catch up so the photo after next is there too.
    const due = list[live.current.idx];
    if (due && due.id !== id) onShow(due.id);
    // Catching a photo mid-slide takes hold of it where it is.
    run.current?.stop();
    Object.assign(s, { mode: "", x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, lt: e.timeStamp, at: e.timeStamp, v: 0, vy: 0, from: live.current.x, z: { ...live.current.zoom } });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current, l = live.current, box = stage.current!.getBoundingClientRect();
    if (s.mode === "pinch" && pts.current.size >= 2) {
      const m = mid(), z = Math.max(0.85, Math.min(6, s.z.s * (m.d / s.d))), k = z / s.z.s;
      const cx = s.mx - box.left - box.width / 2, cy = s.my - box.top - box.height / 2;
      // The point between the fingers stays between the fingers.
      setZoom(z, cx - (cx - s.z.x) * k + (m.x - s.mx), cy - (cy - s.z.y) * k + (m.y - s.my));
      return;
    }
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
    if (!s.mode) {
      if (Math.hypot(dx, dy) < 7) return;
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      s.mode = l.zoom.s > 1.02 ? "pan" : Math.abs(dx) > Math.abs(dy) ? "page" : "pull";
    }
    const dt = Math.max(1, e.timeStamp - s.lt);
    s.v = s.v * 0.6 + ((e.clientX - s.lx) / dt) * 0.4; s.vy = s.vy * 0.6 + ((e.clientY - s.ly) / dt) * 0.4;
    s.lx = e.clientX; s.ly = e.clientY; s.lt = e.timeStamp;
    if (s.mode === "page") {
      let x = s.from + dx;
      const min = -(l.n - 1) * l.step;
      if (x > 0) x *= 0.32; else if (x < min) x = min + (x - min) * 0.32;
      setX(x);
    } else if (s.mode === "pull") setPull(dx * 0.6, dy > 0 ? dy : dy * 0.25);
    else if (s.mode === "pan") setZoom(l.zoom.s, s.z.x + dx, s.z.y + dy);
  };
  const settleZoom = () => {
    const z = live.current.zoom, box = stage.current!.getBoundingClientRect();
    const s1 = Math.max(1, Math.min(5, z.s)), limX = ((s1 - 1) * box.width) / 2, limY = ((s1 - 1) * box.height) / 2;
    const x1 = s1 === 1 ? 0 : Math.max(-limX, Math.min(limX, z.x)), y1 = s1 === 1 ? 0 : Math.max(-limY, Math.min(limY, z.y));
    if (s1 === z.s && x1 === z.x && y1 === z.y) return;
    run.current = animate(0, 1, { duration: still ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1], onUpdate: (k) => setZoom(z.s + (s1 - z.s) * k, z.x + (x1 - z.x) * k, z.y + (y1 - z.y) * k) });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return;
    const s = g.current, l = live.current, mode = s.mode;
    if (mode === "pinch") { if (pts.current.size === 0) s.mode = ""; else s.mode = "dead"; if (pts.current.size < 2) settleZoom(); return; }
    if (pts.current.size) return;
    s.mode = "";
    if (mode === "page") {
      const moved = l.x + l.idx * l.step, flick = Math.abs(s.v) > 0.35 && e.timeStamp - s.lt < 80;
      const by = flick ? (s.v < 0 ? 1 : -1) : Math.abs(moved) > l.step * 0.32 ? (moved < 0 ? 1 : -1) : 0;
      go(l.idx + by, s.v * 1000);
    } else if (mode === "pull") {
      const dy = e.clientY - s.y0;
      if (e.type !== "pointercancel" && (dy > 110 || (dy > 30 && s.vy > 0.6))) { tap(); close(); return; }
      if (dy < -60 && !info) { tap(); setInfoFor(cur?.id ?? null); }
      const dx = (e.clientX - s.x0) * 0.6, y0 = dy > 0 ? dy : dy * 0.25;
      run.current = animate(1, 0, { ...SPRING, onUpdate: (k) => setPull(dx * k, y0 * k) });
    } else if (mode === "pan") settleZoom();
    else if (!mode && e.type === "pointerup" && cur) {
      const now = Date.now();
      if (now - lastTap.current < 320) {
        lastTap.current = 0;
        if (!cur.liked) { tap(); onLike(cur); }
        setBurst(now);
        window.setTimeout(() => setBurst((b) => (b === now ? 0 : b)), 650);
      } else lastTap.current = now;
      if (Math.abs(l.x + l.idx * l.step) > 1) go(l.idx);
    }
  };

  if (!host || !cur) return null;
  const near = [idx - 2, idx - 1, idx, idx + 1, idx + 2].filter((i) => list[i]);
  const acts: { label: string; name: string; icon: IconName; run: () => void; tone?: "main" | "red" }[] = [
    { label: cur.exported ? "Saved" : "Save", name: cur.exported ? "Saved to your phone. Save again" : "Save to your phone", icon: cur.exported ? "check" : "save", run: () => onSave(cur), tone: "main" },
    ...(onEdit && cur.kind === "photo" ? [{ label: "Edit", name: "Edit this photo", icon: "sliders" as const, run: () => onEdit(cur) }] : []),
    ...(onRestyle && cur.kind === "photo" ? [{ label: "Look", name: "Change the look of this photo", icon: "wand" as const, run: () => onRestyle(cur) }] : []),
    { label: "Share", name: "Share", icon: "share", run: () => onShare(cur) },
    ...(onClip && cur.kind === "photo" ? [{ label: "Clip", name: "Make a develop clip", icon: "film" as const, run: () => onClip(cur) }] : []),
    { label: "Delete", name: "Delete", icon: "trash", run: () => onDelete(cur), tone: "red" },
  ];

  return createPortal(
    <div ref={root} role="dialog" aria-label={`${cur.kind === "photo" ? "Photo" : "Video"} ${idx + 1} of ${list.length}`} className="fixed inset-0 z-[60] mx-auto flex max-w-md flex-col text-white">
      <div ref={back} className="absolute inset-0 bg-black" />
      <div ref={chrome} className="relative z-10">
        <div className="safe-t flex items-center justify-between px-3 pt-2">
          <motion.button whileTap={press} transition={snappy} aria-label="Close" onClick={() => { tap(); close(); }} className={`${knob()} h-10 w-10`}><I n="close" className="h-[19px] w-[19px]" /></motion.button>
          <span className="text-[0.8125rem] tabular-nums text-white/65">{idx + 1} of {list.length}</span>
          <motion.button whileTap={press} transition={snappy} onClick={() => { tap(); onLike(cur); }} aria-label={cur.liked ? "Unlike" : "Like"} aria-pressed={!!cur.liked}
            className={`${knob()} h-10 w-10 ${cur.liked ? "text-[var(--hw-red)]" : ""}`}>
            <I n="heart" filled={!!cur.liked} className="h-[19px] w-[19px]" />
          </motion.button>
        </div>
        {/* Swipe the photo up, or tap this, to see what made the shot: look, film, camera, roughly where. */}
        <button onClick={() => { tap(); setInfoFor(info ? null : cur.id); }} aria-expanded={info} aria-label="Shot details" className="mx-auto flex justify-center px-3 py-1.5">
          <span className="flex items-center gap-1 rounded-full bg-[var(--hw-chip)] hw-edge px-3 py-1">
            <I n="chevD" className={`h-3 w-3 text-white/50 transition-transform ${info ? "rotate-180" : ""}`} w={2.4} />
            <span className="text-[0.6875rem] font-medium text-white/60">{cur.look ?? "Details"}</span>
          </span>
        </button>
        <AnimatePresence initial={false}>
          {info && (
            <motion.div key="info" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={fade} className="absolute inset-x-0 top-full px-4">
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 rounded-2xl bg-[var(--hw-sheet)] p-3.5 pb-3 shadow-[0_18px_40px_rgba(0,0,0,.55)] hw-edge">
                <InfoRow icon="looks" label="Look" value={cur.look ?? "Default"} />
                <InfoRow icon="film" label="Film" value={cur.film ?? "None"} />
                <InfoRow icon="camera" label="Camera" value={cur.camera ?? "—"} />
                <InfoRow icon="pin" label="Taken near" value={cur.geo ? coordLabel(cur.geo) : "Off"} />
                <InfoRow icon="info" label="Taken" value={new Date(cur.created).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} />
                <InfoRow icon="image" label="File" value={`${cur.ext.toUpperCase()} · ${bytesLabel(cur.blob.size)}`} />
                {dims[cur.id] && <InfoRow icon="ratio" label="Size" value={`${dims[cur.id].w} × ${dims[cur.id].h}`} />}
                <button onClick={async () => { tap(); const ok = await copyText(JSON.stringify(shotMeta(cur, dims[cur.id]), null, 2)); setCopied(ok); setTimeout(() => setCopied(false), 1800); }}
                  className="col-span-2 rounded-xl bg-white/[0.08] py-2 text-[0.8125rem] font-medium text-white/80">{copied ? "Copied" : "Copy details"}</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div ref={stage} className="relative min-h-0 flex-1" style={{ touchAction: "none" }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div ref={track} className="absolute inset-0" style={{ willChange: "transform" }}>
          {near.map((i) => (
            <div key={list[i].id} className="absolute inset-y-0 w-full" style={{ left: `calc(${i} * (100% + ${GAP}px))` }}>
              <div ref={(el) => { if (el) slides.current.set(list[i].id, el); else slides.current.delete(list[i].id); }} className="h-full w-full">
                <Slide shot={list[i]} away={Math.abs(i - idx)} onSize={(w, h) => setDims((d) => ({ ...d, [list[i].id]: { w, h } }))} />
              </div>
            </div>
          ))}
        </div>
        <AnimatePresence>
          {burst !== 0 && (
            <motion.div key={burst} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: [0.5, 1.15, 1], opacity: [0, 1, 1] }} exit={{ opacity: 0, scale: 1.25 }}
              transition={{ duration: 0.55, times: [0, 0.55, 1] }} className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <I n="heart" filled className="h-24 w-24 text-white drop-shadow-[0_4px_24px_rgba(0,0,0,.55)]" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div ref={foot} className="relative z-10 flex items-start justify-around gap-1 px-3 pb-4 pt-4 safe-b">
        {acts.map((a) => (
          <motion.button key={a.label === "Saved" ? "Save" : a.label} whileTap={press} transition={snappy} aria-label={a.name} onClick={() => { tap(); a.run(); }} className="flex w-[56px] flex-col items-center gap-1.5">
            <span className={`${knob(a.tone === "main")} h-12 w-12 ${a.tone === "red" ? "text-[var(--hw-red)]" : ""}`}><I n={a.icon} className="h-[20px] w-[20px]" w={1.9} /></span>
            <span className="t-caption2 text-white/75">{a.label}</span>
          </motion.button>
        ))}
      </div>
    </div>,
    host,
  );
}

/** One photo on the track. The small preview shows at once; the full one replaces it after it has decoded, so it never blinks. */
function Slide({ shot, away, onSize }: { shot: RollShot; /** How many photos from the one on screen. */ away: number; onSize: (w: number, h: number) => void }) {
  const [full, setFull] = useState<string | null>(null);
  const size = useRef(onSize);
  useEffect(() => { size.current = onSize; });
  const { blob, kind } = shot;
  const here = away === 0, wanted = away < 2;
  useEffect(() => {
    if (!wanted) return;
    let alive = true, url = "";
    // The photo on screen first; its neighbours once things are quiet.
    const t = setTimeout(() => {
      url = URL.createObjectURL(blob);
      if (kind !== "photo") { setFull(url); return; }
      const img = new Image();
      img.src = url;
      void img.decode().then(() => { if (alive) { setFull(url); size.current(img.naturalWidth, img.naturalHeight); } }).catch(() => { if (alive) setFull(url); });
    }, here ? 0 : 320);
    return () => { alive = false; clearTimeout(t); if (url) { URL.revokeObjectURL(url); setFull(null); } };
    // `here` only sets the order things load in; a photo already loaded stays loaded when it becomes the one on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob, kind, wanted]);
  if (kind === "video") return full ? <video key={String(here)} src={full} controls={here} autoPlay={here} loop playsInline muted={!here} preload="metadata" className="h-full w-full object-contain" /> : null;
  return <img src={full ?? shot.url} alt="" draggable={false} className="h-full w-full object-contain" />;
}

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08]"><I n={icon} className="h-[15px] w-[15px] text-white/55" /></span>
      <span className="min-w-0">
        <span className="block text-[0.6875rem] text-white/60">{label}</span>
        <span className="block truncate text-[0.8125rem] font-medium">{value}</span>
      </span>
    </div>
  );
}
