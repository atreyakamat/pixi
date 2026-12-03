"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { PRESETS } from "@/presets";
import { applyLook } from "@/ui/applyLook";
import { reveal } from "@/ui/motion";
import { PHOTOS, photoBlob, photoUrl, unsplashUrl } from "./photos";

/** One look per photo, picked to show the range: tape, ember, night, flash, beach, teal, haze, honey, warm. */
const LOOK_FOR = ["vh-sunset-tape", "gh-ember", "mn-night-streak", "dp-daylight", "cr-beach-day", "cr-deep-teal", "gh-milk-haze", "gh-honey-hour", "s8-warm"];

/**
 * Nine photographs, each put through a different look by the same engine the camera uses.
 * Each tile shows the untouched photo first and swaps to the rendered look when it is ready.
 */
export function PhotoWall() {
  const box = useRef<HTMLDivElement>(null);
  const [tiles, setTiles] = useState<(string | null)[]>(() => PHOTOS.map(() => null));

  useEffect(() => {
    let dead = false, started = false;
    const run = async () => {
      if (started) return; started = true;
      for (let i = 0; i < PHOTOS.length; i++) {
        try {
          const preset = PRESETS.find((p) => p.id === LOOK_FOR[i]) ?? null;
          const bmp = await applyLook(await photoBlob(i), preset, 640);
          const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
          c.getContext("2d")!.drawImage(bmp, 0, 0); bmp.close();
          const src = c.toDataURL("image/jpeg", 0.85);
          if (dead) return;
          setTiles((t) => t.map((x, k) => (k === i ? src : x)));
        } catch { /* no WebGL, or the photo failed: that tile keeps the original */ }
      }
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void run(); }, { rootMargin: "300px" });
    if (box.current) io.observe(box.current);
    return () => { dead = true; io.disconnect(); };
  }, []);

  return (
    <div ref={box} className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
      {PHOTOS.map((p, i) => {
        const look = PRESETS.find((x) => x.id === LOOK_FOR[i]);
        return (
          <motion.figure key={p.file} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ ...reveal, delay: (i % 3) * 0.07 }} className="relative overflow-hidden rounded-[1.25rem] bg-[#161618]">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL or a static export asset, nothing for next/image to optimise */}
            <img src={tiles[i] ?? photoUrl(i)} alt={`${p.title}, shown through the ${look?.name ?? "original"} look`} loading="lazy" className="block aspect-[2/3] w-full object-cover" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3.5 pb-3 pt-10 text-[0.75rem] font-semibold">{look?.name ?? "Original"}</figcaption>
          </motion.figure>
        );
      })}
    </div>
  );
}

/** Unsplash asks for credit, and these photographers have earned it. */
export function PhotoCredits() {
  return (
    <p className="text-[0.75rem] leading-[1.7] text-white/40">
      Sample photos on this page are from Unsplash, by{" "}
      {PHOTOS.map((p, i) => (
        <span key={p.file}>
          <a className="underline underline-offset-2 hover:text-white" href={unsplashUrl(i)} target="_blank" rel="noreferrer">{p.by}</a>
          {i < PHOTOS.length - 1 ? ", " : "."}
        </span>
      ))}
    </p>
  );
}
