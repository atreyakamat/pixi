/**
 * Anonymous counters for the landing site only (web build). Two RPCs on a Supabase project, nothing else:
 * `pixi_track(kind)` adds one to today's total and `pixi_stats()` reads the totals back.
 * No cookies, no identifiers, no IP stored. Does nothing outside the web build, so the Android app sends nothing.
 * If the env vars are missing or the project is unreachable, everything here quietly does nothing.
 */
export type Kind = "view" | "try_open" | "apk_click" | "carousel_open";
export interface Stats { total: Partial<Record<Kind, number>>; week: Partial<Record<Kind, number>> }

const URL_ = process.env.NEXT_PUBLIC_PIXI_STATS_URL;
const KEY = process.env.NEXT_PUBLIC_PIXI_STATS_KEY;
const live = () => process.env.NEXT_PUBLIC_PIXI_TARGET === "web" && !!URL_ && !!KEY;

const call = (fn: string, body: object, keepalive = false) =>
  fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST", keepalive, headers: { apikey: KEY!, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });

/** Count an event. `once` makes it a once-per-browser-session count, so a refresh does not inflate it. */
export function track(kind: Kind, once = false) {
  if (!live()) return;
  try {
    if (once) {
      const k = `pixi:t:${kind}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    }
  } catch { /* private mode: count it anyway */ }
  void call("pixi_track", { kind }, true).catch(() => {});
}

export async function loadStats(): Promise<Stats | null> {
  if (!live()) return null;
  try {
    const r = await call("pixi_stats", {});
    return r.ok ? ((await r.json()) as Stats) : null;
  } catch { return null; }
}
