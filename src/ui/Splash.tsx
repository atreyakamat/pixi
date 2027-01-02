"use client";
import { useEffect, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PixiMark } from "./Logo";

const seenBefore = () => { try { return localStorage.getItem("pixi:onboarded") === "1"; } catch { return false; } };

/** The full opening is for the first time. After that it is a glance, because someone is trying to catch something. */
export function Splash({ show, onDone }: { show: boolean; onDone: () => void }) {
  const reduce = useReducedMotion();
  const again = useSyncExternalStore(() => () => {}, seenBefore, () => false);
  useEffect(() => { if (!show) return; const t = setTimeout(onDone, reduce ? 400 : again ? 620 : 1900); return () => clearTimeout(t); }, [show, onDone, reduce, again]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div key="splash" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black" exit={{ opacity: 0 }} transition={{ duration: again ? 0.22 : 0.35 }}>
          {again ? <PixiMark size={112} /> : <>
          <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} transition={{ duration: 1.6, ease: "easeOut" }}>
            <PixiMark size={112} animate={!reduce} />
          </motion.div>
          <motion.h1 className="mt-6 text-[1.75rem] font-bold" initial={{ opacity: 0, letterSpacing: "0.5em" }} animate={{ opacity: 1, letterSpacing: "0.12em" }} transition={{ delay: 1.0, duration: 0.7, ease: "easeOut" }}>PIXI</motion.h1>
          <motion.p className="mt-2 text-[0.8125rem] text-white/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.35 }}>retro cameras. on your phone.</motion.p>
          <motion.div className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.85, 0] }} transition={{ delay: 0.5, duration: 0.5, times: [0, 0.2, 0.3, 1] }} />
          </>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
