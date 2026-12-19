"use client";
import { motion } from "framer-motion";
import { I } from "./icons";
import { press, snappy, tap } from "./motion";

/**
 * For phones that expose only their main camera to apps. Opens the phone's own camera app, where the wide and
 * telephoto lenses are available, then brings the photo back into Pixi to apply the look. Costs the live
 * preview for that shot, but it is the only way to reach lenses the phone keeps to itself.
 */
export function SystemCamera({ onPhoto }: { onPhoto: (f: File | undefined) => void }) {
  return (
    <motion.label whileTap={press} transition={snappy} onClick={() => tap()} aria-label="Shoot with the phone camera for wide or telephoto"
      className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--hw-chip)] px-3.5 text-[0.8125rem] font-medium text-white/80 hw-edge">
      <I n="camera" className="h-[17px] w-[17px]" />Wide / Tele
      <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
    </motion.label>
  );
}
