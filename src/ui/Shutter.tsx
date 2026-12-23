"use client";
import { motion } from "framer-motion";
import { snappy } from "./motion";

/**
 * One button, three states: photo, idle video, recording. The ring never moves; only the core does.
 * Quiet hardware: a dark machined ring around a cream core, with a small amber dot like a power light.
 */
export function Shutter({ video, recording, busy, onPress }: { video: boolean; recording: boolean; busy?: boolean; onPress: () => void }) {
  return (
    <motion.button
      aria-label={video ? (recording ? "Stop recording" : "Start recording") : "Take photo"}
      disabled={busy}
      onClick={onPress}
      whileTap={{ scale: 0.92 }}
      transition={snappy}
      className="relative flex h-[78px] w-[78px] items-center justify-center rounded-full disabled:opacity-40"
      style={{ background: "linear-gradient(145deg,#4d4038,#1e1916)", boxShadow: "0 2px 10px rgba(0,0,0,.5), inset 0 0 0 1px rgba(244,236,224,.14)" }}
    >
      <motion.span
        initial={false}
        className="flex items-center justify-center"
        animate={
          recording ? { width: 28, height: 28, borderRadius: 7, backgroundColor: "#d4574a" }
            : video ? { width: 60, height: 60, borderRadius: 30, backgroundColor: "#d4574a" }
              : { width: 62, height: 62, borderRadius: 31, backgroundColor: "#f4ece0" }
        }
        transition={snappy}
      >
        {!video && !recording && <span aria-hidden className="h-[9px] w-[9px] rounded-full bg-[var(--accent)]" />}
      </motion.span>
    </motion.button>
  );
}
