"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { sheet as sheetT } from "./motion";
import { useBack } from "./back";

/**
 * `steady`: a fixed height, so a sheet with tabs does not grow and shrink as the tab changes; the content scrolls inside it.
 * `resetKey`: when it changes (the tab), the content scrolls back to the top.
 * `over` lifts the sheet above full-screen viewers such as the Roll photo viewer.
 */
export function Sheet({ open, onClose, title, children, steady = false, resetKey, over }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; steady?: boolean; resetKey?: string; over?: boolean }) {
  useBack(open, onClose);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [resetKey]);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="bd" className={`fixed inset-0 ${over ? "z-[70]" : "z-50"} bg-black/50 backdrop-blur-[2px]`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={sheetT} onClick={onClose} />
          <motion.div key="sh" role="dialog" aria-label={title}
            className={`fixed inset-x-0 bottom-0 ${over ? "z-[71]" : "z-[51]"} mx-auto flex ${steady ? "h-[min(76dvh,640px)]" : "max-h-[76dvh]"} w-full max-w-md flex-col rounded-t-[28px] bg-[#131316] safe-b`}
            style={{ boxShadow: "0 -1px 0 rgba(255,255,255,.09), 0 -24px 60px rgba(0,0,0,.6)" }}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={sheetT}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.55 }}
            onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 700) onClose(); }}>
            <div className="flex shrink-0 flex-col items-center pt-2.5">
              <span className="h-[5px] w-9 rounded-full bg-white/18" />
              <h2 className="pb-2.5 pt-3 text-[0.8125rem] font-semibold text-white/50">{title}</h2>
            </div>
            <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-5">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
