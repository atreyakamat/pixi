"use client";
import { useEffect, useState } from "react";

/**
 * Draws a long row or grid a page at a time: the count starts at one page and grows as the element given
 * the second value as its `ref` comes near the screen. Put that on something after the last item.
 * Returns [how many to draw, ref for the end marker, whether there are more].
 */
export function useGrow(total: number, page: number, margin = "600px"): [number, (el: HTMLElement | null) => void, boolean] {
  const [n, setN] = useState(page);
  const [end, setEnd] = useState<HTMLElement | null>(null);
  const more = total > n;
  useEffect(() => {
    if (!end || !more) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setN((v) => v + page); }, { rootMargin: margin });
    io.observe(end);
    return () => io.disconnect();
  }, [end, more, n, page, margin]);
  return [Math.min(n, total), setEnd, more];
}
