import { isNative } from "./native";

/** The installed app's version, e.g. "1.3.0 (14)". On the web there is no version, only the day it was built. */
export async function appVersion(): Promise<string> {
  if (isNative()) {
    try { const { App } = await import("@capacitor/app"); const i = await App.getInfo(); return `${i.version} (${i.build})`; } catch { return "unknown"; }
  }
  const built = Number(process.env.NEXT_PUBLIC_PIXI_BUILD);
  return built ? `web, ${new Date(built).toISOString().slice(0, 10)}` : "web";
}
