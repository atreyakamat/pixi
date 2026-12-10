"use client";
import { useEffect, useState } from "react";

type MotionCtor = { requestPermission?: () => Promise<string> };

/** iPhone asks before sharing motion data and only from a tap; everywhere else it is just available. */
export async function askMotion(): Promise<boolean> {
  const D = (typeof window !== "undefined" ? (window as unknown as { DeviceMotionEvent?: MotionCtor }).DeviceMotionEvent : undefined);
  if (!D) return false;
  if (typeof D.requestPermission === "function") { try { return (await D.requestPermission()) === "granted"; } catch { return false; } }
  return true;
}

/** Tilt in degrees from the phone's gravity reading: 0 when held level upright. Null when the phone is flat or on its side. */
export function tiltFrom(ax: number, ay: number): number | null {
  if (Math.abs(ay) < 3 || Math.abs(ay) < Math.abs(ax)) return null;
  let a = (Math.atan2(ax, ay) * 180) / Math.PI;
  if (a > 90) a -= 180; else if (a < -90) a += 180; // some phones report gravity the other way round
  return a;
}

/** A line that stays parallel to the horizon, and turns the accent colour within 1.5° of level. Shows nothing where there is no motion sensor. */
export function Level() {
  const [a, setA] = useState<number | null>(null);
  useEffect(() => {
    let smooth: number | null = null;
    const on = (e: DeviceMotionEvent) => {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null || g.y == null) return;
      const t = tiltFrom(g.x, g.y);
      if (t === null) { smooth = null; setA(null); return; }
      smooth = smooth === null ? t : smooth + (t - smooth) * 0.25; // steady, not jittery
      setA(Math.round(smooth * 10) / 10);
    };
    window.addEventListener("devicemotion", on);
    return () => window.removeEventListener("devicemotion", on);
  }, []);
  if (a === null) return null;
  const level = Math.abs(a) <= 1.5;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" data-pixi="level" data-level={level} aria-hidden>
      <div className="flex w-[62%] items-center justify-between">
        <span className="h-px w-5 bg-white/60" />
        <span className="h-[2px] flex-1 mx-2 rounded-full transition-colors" style={{ transform: `rotate(${a}deg)`, background: level ? "var(--accent)" : "rgba(255,255,255,.75)", boxShadow: "0 0 4px rgba(0,0,0,.55)" }} />
        <span className="h-px w-5 bg-white/60" />
      </div>
    </div>
  );
}
