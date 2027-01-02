"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { proConstraints, readCaps, type ProCaps, type VideoPro } from "./videoPro";

export interface Lens { id: string; label: string }

const cameraError = (e: unknown): string => {
  const n = (e as { name?: string })?.name;
  if (n === "NotAllowedError" || n === "SecurityError") return "Pixi can't use the camera yet. Allow Camera for Pixi in your phone's or browser's settings, then tap Try again.";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "This device doesn't seem to have a camera. You can still bring in a photo from your phone.";
  if (n === "NotReadableError") return "Another app is using the camera. Close it, then tap Try again.";
  return "The camera didn't start. Tap Try again, or bring in a photo from your phone.";
};

/** Owns the camera stream: start, flip, lens switch and torch. The hidden <video> is read by the render loop. */
function ensureVideo(ref: { current: HTMLVideoElement | null }): HTMLVideoElement {
  if (ref.current) return ref.current;
  const v = document.createElement("video");
  v.setAttribute("playsinline", ""); v.setAttribute("autoplay", ""); v.muted = true;
  v.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;top:0";
  document.body.appendChild(v);
  ref.current = v;
  return v;
}

/** Best-guess label for a back lens from its device label. Order matters: check the narrowest term first
 *  so e.g. "Back Ultra Wide Macro Camera" lands on Ultra-wide rather than Macro. Most OEMs label generically
 *  or not at all, so this is a hint, not a guarantee — see cameraDiag.ts for reading the real labels off a phone. */
function lensLabel(label: string, index: number): string {
  if (/ultra.?wide/i.test(label)) return "0.5x";
  if (/macro/i.test(label)) return "Macro";
  if (/tele(photo)?|zoom/i.test(label)) return "Tele";
  if (/wide/i.test(label) && !/ultra/i.test(label)) return "1x";
  return index === 0 ? "1x" : `Lens ${index + 1}`;
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  /** The camera has been asked for and hasn't answered yet. */
  const [starting, setStarting] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [error, setError] = useState("");
  const [lenses, setLenses] = useState<Lens[]>([]);
  // How many back cameras the browser exposed on the last back-camera start. 0 = not measured yet.
  const [backCount, setBackCount] = useState(0);
  const [lensId, setLensId] = useState<string>("");
  const [torchOk, setTorchOk] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [proCaps, setProCaps] = useState<ProCaps>({});
  const proRef = useRef<VideoPro | null>(null);
  const wantRef = useRef<{ on: boolean; facing: "user" | "environment"; lens?: string }>({ on: false, facing: "environment" });
  // Device IDs seen for each facing, once labels are known (labels are blank until permission is granted once).
  // Lets flip() ask for a specific camera by id instead of trusting the "ideal" facingMode hint, which some
  // Android WebViews silently ignore and just hand back whatever camera was already open.
  const knownRef = useRef<{ user?: string; environment?: string }>({});
  /** Bumped on every fresh start. A start that finds it has been overtaken (a fast double flip, or a resume racing a flip) drops its stream instead of leaking it. */
  const genRef = useRef(0);
  const recoverRef = useRef(0);

  const restRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = useCallback(() => {
    if (restRef.current) { clearTimeout(restRef.current); restRef.current = null; }
    genRef.current++; // a start still on its way is dropped when it arrives
    setStarting(false);
    wantRef.current = { ...wantRef.current, on: false };
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setLive(false); setTorchOn(false); setTorchOk(false);
  }, []);

  /** Turns the camera off in a moment rather than now, so a quick look at another screen doesn't mean waiting for it again. */
  const rest = useCallback((ms: number) => {
    if (restRef.current) clearTimeout(restRef.current);
    restRef.current = setTimeout(stop, ms);
  }, [stop]);
  const keep = useCallback(() => { if (restRef.current) { clearTimeout(restRef.current); restRef.current = null; } }, []);

  // Named function expression (not an arrow) so the retry branch below can call `doStart` recursively
  // without referencing the `start` binding before useCallback has finished assigning it.
  const start = useCallback(async function doStart(want: "user" | "environment", deviceId?: string, retried = false): Promise<boolean> {
    if (typeof window === "undefined" || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("The camera only works on a secure page. Open Pixi from its https:// link, then try again.");
      return false;
    }
    if (restRef.current) { clearTimeout(restRef.current); restRef.current = null; }
    const gen = retried ? genRef.current : ++genRef.current;
    setStarting(true);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    // Prefer a device id we already know for this facing over the bare facingMode hint: some Android
    // WebViews treat facingMode as advisory and silently hand back whatever camera is already open,
    // which is how a "flip" can end up just mirroring the same feed instead of switching cameras.
    // facingMode is requested as `exact` (not `ideal`) when we have no id yet, so a mismatch throws
    // instead of silently succeeding with the wrong camera.
    const knownId = deviceId ?? knownRef.current[want];
    const attempts: MediaStreamConstraints[] = [
      knownId
        ? { video: { deviceId: { exact: knownId }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }
        : { video: { facingMode: { exact: want }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: { ideal: want }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: true, audio: false },
    ];
    let last: unknown;
    for (const c of attempts) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(c);
        if (gen !== genRef.current) { stream.getTracks().forEach((t) => t.stop()); return false; }
        const v = ensureVideo(videoRef);
        v.srcObject = stream;
        await v.play();
        const track = stream.getVideoTracks()[0];
        const settings = track.getSettings();

        // Learn every camera's facing + id from this permission grant, so the next flip can ask for a
        // specific device instead of trusting the facingMode hint alone.
        let devs: MediaDeviceInfo[] = [];
        try { devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"); } catch { /* ignore */ }
        if (gen !== genRef.current) { stream.getTracks().forEach((t) => t.stop()); if (v.srcObject === stream) v.srcObject = null; return false; }
        for (const d of devs) {
          if (!d.label) continue;
          if (/front|user|face/i.test(d.label)) knownRef.current.user ??= d.deviceId;
          else knownRef.current.environment ??= d.deviceId;
        }

        // Verify we actually got the camera we asked for. If not, and we haven't retried yet, stop
        // this stream and ask again by explicit device id instead of pretending the flip worked.
        const actual = settings.facingMode as "user" | "environment" | undefined;
        if (actual && actual !== want && !retried) {
          const candidate = devs.find((d) => (want === "user" ? /front|user|face/i.test(d.label) : !/front|user|face/i.test(d.label)) && d.deviceId !== settings.deviceId);
          if (candidate) {
            stream.getTracks().forEach((t) => t.stop());
            return doStart(want, candidate.deviceId, true);
          }
        }

        streamRef.current = stream;
        const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorchOk(!!caps.torch); setTorchOn(false);
        const pc = readCaps(track); setProCaps(pc);
        if (proRef.current) { const adv = proConstraints(proRef.current, pc); if (adv.length) void track.applyConstraints({ advanced: adv }).catch(() => {}); }
        const resolvedFacing = actual ?? want;
        wantRef.current = { on: true, facing: resolvedFacing, lens: deviceId };
        recoverRef.current = 0;
        track.addEventListener("ended", () => {
          if (streamRef.current !== stream) return;
          setLive(false);
          // Another app took the camera, or it was unplugged. Try to win it back, twice at most, while Pixi is on screen.
          if (document.hidden || !wantRef.current.on || recoverRef.current >= 2) return;
          recoverRef.current++;
          setTimeout(() => { if (!document.hidden && genRef.current === gen && wantRef.current.on) void doStart(wantRef.current.facing, wantRef.current.lens); }, 700);
        });
        setFacing(resolvedFacing); setLive(true); setStarting(false); setError("");
        const back = resolvedFacing === "environment" ? devs.filter((d) => !/front|user|face/i.test(d.label)) : [];
        setLenses(back.length > 1 ? back.map((d, i) => ({ id: d.deviceId, label: lensLabel(d.label, i) })) : []);
        if (resolvedFacing === "environment") setBackCount(back.length);
        setLensId(settings.deviceId ?? "");
        return true;
      } catch (e) { last = e; if ((e as { name?: string }).name === "NotAllowedError") break; }
    }
    if (gen !== genRef.current) return false;
    setStarting(false);
    setError(cameraError(last));
    return false;
  }, []);

  const setTorch = useCallback(async (on: boolean) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }); setTorchOn(on); } catch { /* unsupported */ }
  }, []);

  /** Apply manual video settings to the live camera. Passing null returns everything to auto. */
  const applyPro = useCallback(async (p: VideoPro | null, resSide?: number, fps?: number) => {
    proRef.current = p;
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const caps = readCaps(track);
    const adv = p ? proConstraints(p, caps) : proConstraints({ shutterAuto: true, isoAuto: true, wbAuto: true, focusAuto: true } as VideoPro, caps);
    if (adv.length) { try { await track.applyConstraints({ advanced: adv }); } catch { /* the camera refused; leave it as it was */ } }
    if (resSide || fps) {
      const c: MediaTrackConstraints = {};
      if (resSide) { c.width = { ideal: resSide }; c.height = { ideal: Math.round(resSide * 9 / 16) }; }
      if (fps) c.frameRate = { ideal: fps };
      try { await track.applyConstraints(c); } catch { /* keep the current size */ }
    }
  }, []);

  const flip = useCallback(() => start(facing === "user" ? "environment" : "user"), [facing, start]);
  const useLens = useCallback((id: string) => start("environment", id), [start]);

  // Release the camera when the app goes to the background and bring it back on return.
  useEffect(() => {
    const release = () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setLive(false); setTorchOn(false);
    };
    const resume = () => {
      const w = wantRef.current;
      if (!w.on) return;
      const t = streamRef.current?.getVideoTracks()[0];
      if (t && t.readyState === "live" && !t.muted) return;
      void start(w.facing, w.lens);
    };
    const onVis = () => (document.hidden ? release() : resume());
    document.addEventListener("visibilitychange", onVis);
    let sub: { remove: () => Promise<void> } | undefined;
    import("@capacitor/app").then(({ App }) => App.addListener("appStateChange", (st) => (st.isActive ? resume() : release()))).then((h) => { sub = h; }).catch(() => {});
    return () => { document.removeEventListener("visibilitychange", onVis); void sub?.remove(); };
  }, [start]);

  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  return { videoRef, streamRef, live, starting, rest, keep, facing, error, setError, lenses, backCount, lensId, torchOk, torchOn, proCaps, applyPro, start, stop, flip, useLens, setTorch };
}
