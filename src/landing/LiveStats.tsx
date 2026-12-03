"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView } from "framer-motion";
import { reveal } from "@/ui/motion";
import { loadStats, type Kind, type Stats } from "./track";

function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, to, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { el.textContent = Math.round(v).toLocaleString(); } });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref}>0</span>;
}

const ITEMS: { kind: Kind; label: string }[] = [
  { kind: "apk_click", label: "app downloads" },
  { kind: "try_open", label: "cameras opened" },
  { kind: "carousel_open", label: "carousels started" },
];

/** Live totals from the counter. Renders nothing until there is something real to show, and nothing at all if the counter is unreachable. */
export function LiveStats() {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { void loadStats().then(setS); }, []);
  const shown = s ? ITEMS.filter((i) => (s.total[i.kind] ?? 0) > 0) : [];
  if (!s || shown.length === 0) return null;
  const weekViews = s.week.view ?? 0;
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={reveal} aria-label="Live numbers" className="mx-auto max-w-6xl px-6 pb-4">
      <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 rounded-[1.5rem] bg-white/[0.04] px-6 py-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.07)]">
        <span className="flex w-full items-center justify-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-white/45 sm:w-auto"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#30d158] opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#30d158]" /></span>Live</span>
        {shown.map((i) => (
          <div key={i.kind} className="text-center">
            <div className="text-[1.75rem] font-bold tabular-nums tracking-[-0.02em]"><Count to={s.total[i.kind] ?? 0} /></div>
            <div className="text-[0.75rem] text-white/45">{i.label}</div>
          </div>
        ))}
        {weekViews > 0 && <div className="text-center"><div className="text-[1.75rem] font-bold tabular-nums tracking-[-0.02em]"><Count to={weekViews} /></div><div className="text-[0.75rem] text-white/45">visits this week</div></div>}
      </div>
    </motion.section>
  );
}
