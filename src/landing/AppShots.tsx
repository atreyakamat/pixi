"use client";
import { motion } from "framer-motion";
import { reveal } from "@/ui/motion";

/** Phone-sized screenshots of the web build, taken with scripts/app-shots.mjs. Retake them when the UI changes. */
const SHOTS: { src: string; title: string; note: string }[] = [
  { src: "/shots/viewfinder.webp", title: "Shoot", note: "The look is live in the viewfinder" },
  { src: "/shots/looks.webp", title: "Pick", note: "Every look previewed on a real photo" },
  { src: "/shots/roll.webp", title: "Keep", note: "Your roll stays on your phone" },
  { src: "/shots/carousel.webp", title: "Make", note: "Carousels sized for your feed" },
];

export function AppShots() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
      {SHOTS.map((s, i) => (
        <motion.figure key={s.src} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ ...reveal, delay: i * 0.08 }}>
          <div className="rounded-[1.9rem] bg-[#161618] p-1.5 shadow-[0_30px_80px_rgba(0,0,0,.6),inset_0_0_0_1.5px_#2c2c30]">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export asset */}
            <img src={s.src} alt={`${s.title}: a screenshot of the Pixi app`} loading="lazy" width={600} height={1298} className="block h-auto w-full rounded-[1.5rem] bg-black" />
          </div>
          <figcaption className="mt-4 text-center">
            <div className="text-[0.9375rem] font-semibold">{s.title}</div>
            <div className="mt-0.5 text-[0.75rem] text-white/45">{s.note}</div>
          </figcaption>
        </motion.figure>
      ))}
    </div>
  );
}
