"use client";
/**
 * "Report a problem": builds a plain-text diagnostics block the person can read before it goes anywhere.
 * No photos, no location, no names. They choose where it goes (share sheet, clipboard, or email if configured).
 */
import { loadSettings } from "./prefs";
import { storageEstimate } from "./backup";
import { collectCameraInfo } from "./cameraDiag";
import { crashes } from "./crashLog";
import { appVersion } from "./version";
import { report as perf } from "./perf";

export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_PIXI_SUPPORT_EMAIL ?? "";

function gpuInfo(): string {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return "no WebGL2";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "hidden";
    const half = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    return `${name} · float targets ${half ? "yes" : "no"} · max texture ${gl.getParameter(gl.MAX_TEXTURE_SIZE)}`;
  } catch { return "unavailable"; }
}

export async function buildReport(what: string, withCamera: boolean): Promise<string> {
  const s = loadSettings() as unknown as Record<string, unknown>;
  const est = await storageEstimate().catch(() => null);
  const mb = (n: number) => `${Math.round(n / 1048576)} MB`;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lines = [
    "Pixi problem report",
    "",
    `What happened: ${what.trim() || "(not described)"}`,
    "",
    `App: ${process.env.NEXT_PUBLIC_PIXI_TARGET ?? "web"} ${await appVersion()}`,
    `Device: ${navigator.userAgent}`,
    `Screen: ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x`,
    `Memory: ${nav.deviceMemory ?? "?"} GB · cores ${navigator.hardwareConcurrency ?? "?"}`,
    `GPU: ${gpuInfo()}`,
    `Storage: ${est ? `${mb(est.used)} of ${mb(est.quota)}` : "unknown"}`,
    `Settings: ${["format","saveMode","develop","filmRoll","keepOriginals","level","advanced","perf","sounds","haptics"].filter((k) => k in s).map((k) => `${k} ${String(s[k])}`).join(", ")}`,
  ];
  if (withCamera) {
    try {
      const c = await collectCameraInfo();
      lines.push("", "Camera:", JSON.stringify(c, null, 1).slice(0, 4000));
    } catch { lines.push("", "Camera: could not read"); }
  }
  const p = perf();
  if (p.frames) lines.push(`Viewfinder: ${p.fps} fps · median ${p.medianMs} ms · 95th ${p.p95Ms} ms · ${p.jank} stutters in ${p.frames} frames`);
  const seen = crashes();
  if (seen.length) lines.push("", "Recent faults:", ...seen.map((c) => `${c.at} [${c.where}] ${c.what}${c.stack ? ` @ ${c.stack}` : ""}`));
  lines.push("", "(No photos or location are included.)");
  return lines.join("\n");
}

export const mailtoFor = (text: string) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Pixi problem report")}&body=${encodeURIComponent(text.slice(0, 1800))}`;
