"use client";
import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * One place that answers "back". Anything that sits on top of the screen (a sheet, the photo viewer, a dialog) registers while it is open;
 * back, the Android back button and Escape close the top-most one. With nothing open, the app goes back to the camera, and only then does Android leave.
 */
const stack: (() => void)[] = [];

export function useBack(active: boolean, close: () => void) {
  const ref = useRef(close);
  useEffect(() => { ref.current = close; });
  useEffect(() => {
    if (!active) return;
    const h = () => ref.current();
    stack.push(h);
    return () => { const i = stack.lastIndexOf(h); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}

/** Runs the top-most handler. False when nothing was open. */
export function handleBack(): boolean {
  const h = stack[stack.length - 1];
  if (!h) return false;
  h();
  return true;
}

/** Wires Escape (web) and the Android back button to the stack. `atRoot` says whether the app is already on its home screen. */
export function useBackButton(atRoot: boolean, goHome: () => void) {
  const state = useRef({ atRoot, goHome });
  useEffect(() => { state.current = { atRoot, goHome }; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && handleBack()) e.preventDefault(); };
    window.addEventListener("keydown", onKey);
    let remove: (() => void) | undefined; let gone = false;
    if (Capacitor.isNativePlatform()) {
      void import("@capacitor/app").then(({ App }) => {
        if (gone) return;
        void App.addListener("backButton", () => {
          if (handleBack()) return;
          if (!state.current.atRoot) { state.current.goHome(); return; }
          void App.exitApp();
        }).then((l) => { if (gone) void l.remove(); else remove = () => { void l.remove(); }; });
      }).catch(() => { /* no app plugin: the system default applies */ });
    }
    return () => { gone = true; window.removeEventListener("keydown", onKey); remove?.(); };
  }, []);
}
