"use client";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CameraIcon } from "./CameraIcon";
import type { CameraDef } from "./cameras";
import { detent } from "./feel";

const W = 70, GAP = 14, STEP = W + GAP;
/** How many cameras either side of the marker are drawn. The rest are empty slots of the same width. */
const REACH = 7;

/**
 * Swipe the shelf of cameras. The one under the marker is live; neighbours shrink and dim. Each camera
 * that passes the marker is felt and heard as one notch. Only the ones near the marker are drawn, and
 * the shelf doesn't redraw when something else on the camera screen changes.
 */
export const CameraCarousel = memo(function CameraCarousel({ items, value, onPick }: { items: CameraDef[]; value: string; onPick: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const self = useRef(false);
  const raf = useRef(0);
  const idxOf = (id: string) => Math.max(0, items.findIndex((c) => c.preset.id === id));
  const [mid, setMid] = useState(() => idxOf(value));
  const under = useRef(mid);

  const paint = () => {
    const el = ref.current; if (!el) return;
    const c = el.scrollLeft / STEP, kids = el.children;
    for (let i = Math.max(0, Math.floor(c) - 3); i <= Math.min(kids.length - 1, Math.ceil(c) + 3); i++) {
      const d = Math.min(1, Math.abs(i - c)), k = kids[i] as HTMLElement;
      k.style.transform = `scale(${1 - d * 0.26})`;
      k.style.opacity = String(1 - d * 0.62);
    }
    const at = Math.max(0, Math.min(items.length - 1, Math.round(c)));
    if (at !== under.current) { under.current = at; if (!self.current) detent(); }
    setMid((m) => (Math.abs(m - at) >= 3 ? at : m));
  };

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const want = idxOf(value) * STEP;
    if (Math.abs(el.scrollLeft - want) < 3) { paint(); return; }
    self.current = true;
    // A long way off, jump: gliding past eighty cameras is slow and draws every one of them.
    el.scrollTo({ left: want, behavior: Math.abs(el.scrollLeft - want) > STEP * 8 ? "auto" : "smooth" });
    const t = setTimeout(() => { self.current = false; paint(); }, 420);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, items.length]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- initial scroll position only
  useLayoutEffect(() => { const el = ref.current; if (el) { el.scrollLeft = idxOf(value) * STEP; paint(); } }, []);
  useEffect(() => () => { cancelAnimationFrame(raf.current); if (settle.current) clearTimeout(settle.current); }, []);

  const onScroll = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(paint);
    if (self.current) return;
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = ref.current; if (!el) return;
      const i = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollLeft / STEP)));
      if (items[i] && items[i].preset.id !== value) onPick(items[i].preset.id);
    }, 90);
  };

  return (
    <div className="relative">
      <div ref={ref} onScroll={onScroll} className="flex snap-x snap-mandatory items-center overflow-x-auto"
        style={{ gap: GAP, paddingLeft: `calc(50% - ${W / 2}px)`, paddingRight: `calc(50% - ${W / 2}px)`, scrollbarWidth: "none", WebkitMaskImage: "linear-gradient(90deg,transparent,#000 15%,#000 85%,transparent)" }}>
        {items.map((c, i) => (
          <button key={c.preset.id} aria-label={`${c.brand} ${c.model}`} onClick={() => { if (c.preset.id !== value) { detent(); onPick(c.preset.id); } }}
            className="h-[50px] shrink-0 snap-center" style={{ width: W, opacity: 0.4 }}>
            {Math.abs(i - mid) <= REACH && <CameraIcon body={c.body} color={c.color} />}
          </button>
        ))}
      </div>
    </div>
  );
});
