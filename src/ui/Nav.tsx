"use client";
import { motion } from "framer-motion";
import { I, type IconName } from "./icons";
import { smooth, tap } from "./motion";
import { useLang } from "./i18n";

export type View = "home" | "edit" | "carousels" | "camera" | "looks" | "builder" | "roll" | "share" | "build" | "settings" | "profile" | "learn";
const TABS: [View, string, IconName][] = [
  ["home", "Home", "home"],
  ["camera", "Camera", "camera"],
  ["looks", "Looks", "looks"],
  ["roll", "Roll", "roll"],
  ["build", "Build", "build"],
];

/** Left to right, then deeper: a screen opened from another one lies to its right, and back comes from the left. */
const ORDER: Record<View, number> = { home: 0, camera: 1, looks: 2, roll: 3, build: 4, edit: 5, carousels: 5, builder: 6, share: 6, learn: 6, profile: 6, settings: 7 };
export const screenOrder = (v: View) => ORDER[v];

/** Which tab should light up for a screen that is not itself a tab. */
const GROUP: Record<string, View> = { builder: "looks", share: "looks", settings: "looks", profile: "looks", edit: "home", carousels: "build" };

export function Nav({ view, onChange, disabled }: { view: View; onChange: (v: View) => void; disabled?: boolean }) {
  const active = GROUP[view] ?? view;
  const { t } = useLang();
  return (
    <nav aria-label="Main" className="relative z-30 flex shrink-0 justify-center border-t border-[var(--hw-line)] bg-[var(--hw-base)] px-3 pt-1.5 safe-b">
      {TABS.map(([v, label, icon]) => {
        const on = active === v;
        return (
          <button key={v} aria-current={on ? "page" : undefined} disabled={disabled} onClick={() => { tap(); onChange(v); }}
            className="flex flex-1 flex-col items-center gap-[3px] pb-1.5 pt-1 disabled:opacity-40">
            <motion.span animate={{ scale: on ? 1 : 0.94 }} transition={smooth} className={on ? "text-[var(--accent)]" : "text-white/60"}>
              <I n={icon} className="h-[23px] w-[23px]" w={1.7} />
            </motion.span>
            <span className={`text-[0.6875rem] font-medium ${on ? "text-[var(--accent)]" : "text-white/60"}`}>{t(label)}</span>
          </button>
        );
      })}
    </nav>
  );
}
