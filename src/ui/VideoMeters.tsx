"use client";
import { useEffect, useRef, useState } from "react";
import { analyse } from "./videoPro";

/** Live histogram and zebra stripes read off the preview canvas a few times a second. */
export function VideoMeters({ source, histo, zebra, active }: { source: React.RefObject<HTMLCanvasElement | null>; histo: boolean; zebra: boolean; active: boolean }) {
  const zRef = useRef<HTMLCanvasElement>(null);
  const [m, setM] = useState<{ bins: number[]; clip: number; dark: number } | null>(null);
  useEffect(() => {
    if (!active || (!histo && !zebra)) return;
    const small = document.createElement("canvas");
    small.width = 96; small.height = 128;
    const g = small.getContext("2d", { willReadFrequently: true })!;
    const id = setInterval(() => {
      const src = source.current;
      if (!src || !src.width) return;
      g.drawImage(src, 0, 0, 96, 128);
      const img = g.getImageData(0, 0, 96, 128);
      if (histo) setM(analyse(img.data));
      const z = zRef.current;
      if (zebra && z) {
        const zg = z.getContext("2d")!;
        const out = zg.createImageData(96, 128);
        for (let y = 0; y < 128; y++) for (let x = 0; x < 96; x++) {
          const i = (y * 96 + x) * 4;
          const l = (0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]) / 255;
          if (l > 0.95 && ((x + y) & 3) < 2) { out.data[i] = 255; out.data[i + 1] = 255; out.data[i + 2] = 255; out.data[i + 3] = 170; }
        }
        zg.putImageData(out, 0, 0);
      }
    }, 220);
    return () => clearInterval(id);
  }, [source, histo, zebra, active]);
  return (
    <>
      {zebra && <canvas ref={zRef} width={96} height={128} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} />}
      {histo && m && (
        <div role="img" aria-label={`Histogram. ${m.clip > 0.02 ? "Highlights are clipping." : m.dark > 0.3 ? "Large dark area." : "Exposure looks balanced."}`}
          className="pointer-events-none absolute bottom-3 left-3 w-[92px] rounded-lg bg-black/55 p-1.5 backdrop-blur-md">
          <svg viewBox="0 0 64 24" className="h-[34px] w-full">
            {m.bins.map((b, i) => <rect key={i} x={i} y={24 - b * 24} width={0.9} height={b * 24} fill={i > 60 ? "#ff6b5e" : "rgba(255,255,255,.85)"} />)}
          </svg>
        </div>
      )}
    </>
  );
}
