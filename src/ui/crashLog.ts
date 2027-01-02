/**
 * What went wrong, kept on this phone. When something fails, the message and where in the code it came
 * from are written down here (the last ten), and "Report a problem" includes them where the person can
 * read them first. Nothing is ever sent by itself. No photos, looks, names or places are written down.
 */
const KEY = "pixi:crashes:v1";
const KEEP = 10;

export interface Crash { at: string; where: string; what: string; stack: string }

const clean = (s: string) => s.replace(/(blob|data|content|file):[^\s)]*/g, "$1:…").slice(0, 600);

export function crashes(): Crash[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.slice(0, KEEP) : []; } catch { return []; }
}

export function noteCrash(where: string, err: unknown) {
  try {
    const e = err instanceof Error ? err : new Error(String(err));
    const entry: Crash = { at: new Date().toISOString(), where, what: clean(`${e.name}: ${e.message}`), stack: clean((e.stack ?? "").split("\n").slice(1, 6).map((l) => l.trim()).join(" | ")) };
    const list = crashes();
    // The same fault over and over (one per frame, say) is one entry.
    if (list[0]?.what === entry.what && list[0]?.where === where) list.shift();
    localStorage.setItem(KEY, JSON.stringify([entry, ...list].slice(0, KEEP)));
  } catch { /* nowhere to write it */ }
}

export function clearCrashes() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

/** Notes anything no one else caught. Call once; returns a way to stop. */
export function watchCrashes(): () => void {
  const onError = (e: ErrorEvent) => { if (e.error) noteCrash("app", e.error); };
  const onReject = (e: PromiseRejectionEvent) => {
    // Closing a share sheet or leaving mid-load also "rejects"; that isn't a fault.
    if ((e.reason as { name?: string } | null)?.name === "AbortError") return;
    noteCrash("background", e.reason);
  };
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onReject);
  return () => { window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onReject); };
}
