"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { RetroRenderer, type LcdMode, type RenderOptions } from "@/engine/renderer";
import { BRANDS, CAMERAS, GROUPS, EFFECTS, STAMPS, cameraFromPreset, withEffects, withFilm, type EffectId } from "@/ui/cameras";
import { FEATURED } from "@/presets/rank";
const Builder = dynamic(() => import("@/ui/Builder").then((m) => m.Builder), { ssr: false });
import { Gallery, type GalleryItem } from "@/ui/Gallery";
import { FilmCarousel } from "@/ui/FilmCarousel";
import { saveAll, saveMessage, saveToGallery, shareFiles, shareOrSave, wasCancelled } from "@/ui/native";
import { makeThumb, markExported, purgeOldTrash, rollAdd, rollAll, rollDelete, rollGeoTag, rollLike, trashAll, trashDrop, trashEmpty, trashRestore } from "@/ui/rollStore";
import { lastFix } from "@/ui/permissions";
const ShareSheet = dynamic(() => import("@/ui/ShareSheet").then((m) => m.ShareSheet), { ssr: false });
import { AnimatePresence, motion } from "framer-motion";
import { I } from "@/ui/icons";
import { Splash } from "@/ui/Splash";
import { Onboarding } from "@/ui/Onboarding";
import { EditPicker, Home, type HomeMode } from "@/ui/Home";
const Editor = dynamic(() => import("@/ui/Editor").then((m) => m.Editor), { ssr: false });
const CarouselPicker = dynamic(() => import("@/ui/CarouselPicker").then((m) => m.CarouselPicker), { ssr: false });
const BoothResult = dynamic(() => import("@/ui/BoothResult").then((m) => m.BoothResult), { ssr: false });
import { cancelLabReturn, notifyIfAway, scheduleLabReturn } from "@/ui/notify";
import { Shutter } from "@/ui/Shutter";
import { ModeDial } from "@/ui/ModeDial";
import { CameraCarousel } from "@/ui/CameraCarousel";
import { Sheet } from "@/ui/Sheet";
import { Nav, screenOrder, type View } from "@/ui/Nav";
import { Roll, type BinnedShot } from "@/ui/Roll";
const BuildStudio = dynamic(() => import("@/ui/BuildStudio").then((m) => m.BuildStudio), { ssr: false });
import { DevelopCard } from "@/ui/Develop";
import { layoutToBlob, renderLayout } from "@/ui/layouts";
import { layoutById } from "@/ui/layoutTemplates";
const SettingsScreen = dynamic(() => import("@/ui/Settings").then((m) => m.SettingsScreen), { ssr: false });
import { keepStorage } from "@/ui/backup";
import { Level } from "@/ui/Level";
import { VideoMeters } from "@/ui/VideoMeters";
import { VideoProSheet } from "@/ui/VideoProSheet";
import { RES_LABEL, RES_SIDE, VIDEO_PRO_DEFAULT, loadVideoPro, saveVideoPro, type VideoPro } from "@/ui/videoPro";
import type { RestyleResult } from "@/ui/Restyle";
const Restyle = dynamic(() => import("@/ui/Restyle").then((m) => m.Restyle), { ssr: false });
import { doubleExposure } from "@/ui/compose";
import { ROLL_SIZE, currentRollId, developRoll, exposeFrame, rollFull, useActiveRoll } from "@/ui/filmRoll";
import { useBackButton } from "@/ui/back";
import { backupVersion, isBackedUp, subscribeBackups, syncBackups } from "@/landing/vault";
import { canMakeClip, makeDevelopClip } from "@/ui/developClip";
import { acceptMedia } from "@/ui/media";
const Learn = dynamic(() => import("@/ui/Learn").then((m) => m.Learn), { ssr: false });
import { LENSES, type LensId, lensById, loadLens, saveLens } from "@/ui/lenses";
import type { LayerSpec } from "@/engine/types";
import { ErrorBoundary } from "@/ui/ErrorBoundary";
import { watchCrashes } from "@/ui/crashLog";
import { profileFor, detectTier, rememberLow, type PerfProfile } from "@/ui/tier";
import { ext as extOf, mime as mimeOf, useSettings } from "@/ui/prefs";
import { noteUse, topUsed } from "@/ui/recent";
import { arrive, fade, morph, smooth, snappy, tap } from "@/ui/motion";
import { countFeel, detent, modeFeel, nopeFeel, printFeel, recordOffFeel, recordOnFeel, removedFeel, savedFeel, setAudioKind, setRecording as quietWhileRecording, shutterFeel, voiceFor, warmSounds, watchRinger } from "@/ui/feel";
import { Pacer } from "@/ui/pace";
import { frame as perfFrame, shutterTimings } from "@/ui/perf";
import { FrameMeter } from "@/ui/FrameMeter";
import { applySystemTextSize } from "@/ui/textSize";
import { FILMS } from "@/presets/films";
import { useDraft } from "@/ui/useDraft";
import { QuickTray } from "@/ui/QuickTray";
import { CameraTopBar } from "@/ui/CameraTopBar";
import { TrickPanel } from "@/ui/TrickPanel";
import { chip, knob, pill, seg } from "@/ui/hw";
import { SystemCamera } from "@/ui/SystemCamera";
import { loadFavs, loadLooks, lookToPreset, newId, persistFavs, persistLooks, presetToLook, type SavedLook } from "@/ui/store";
import { PRESETS } from "@/presets";
import { useToasts } from "@/ui/useToasts";
import type { ProfileLook } from "@/ui/ProfileScreen";
const ProfileScreen = dynamic(() => import("@/ui/ProfileScreen").then((m) => m.ProfileScreen), { ssr: false });
import { decodeProfile, EMPTY_PROFILE, loadProfile, persistProfile, type Profile } from "@/ui/profile";
import { CameraIcon } from "@/ui/CameraIcon";
import { sampleScene } from "@/ui/sampleScene";
import { onSample, samplePhoto } from "@/ui/samplePhoto";
import { useCamera } from "@/ui/useCamera";
import { MODES, PRO_CONTROLS, PRO_DEFAULT, applyMode, type ModeId, type ProState } from "@/ui/modes";
import { useLang } from "@/ui/i18n";
import { WATERMARKS, watermarkOverlays, type WatermarkId } from "@/ui/watermarks";
import { encodeTimelapse } from "@/ui/timelapse";

type Shot = {
  id: string; url: string; kind: "photo" | "video"; ext: string; blob: Blob; created: number; exported?: boolean;
  camera?: string; look?: string; film?: string; geo?: { lat: number; lon: number }; liked?: boolean; roll?: string;
};

const ASPECTS = [
  { id: "look", label: "Auto", v: 0 },
  { id: "3:4", label: "3:4", v: 3 / 4 },
  { id: "1:1", label: "1:1", v: 1 },
  { id: "4:3", label: "4:3", v: 4 / 3 },
  { id: "9:16", label: "9:16", v: 9 / 16 },
  { id: "16:9", label: "16:9", v: 16 / 9 },
];
const GRIDS = [
  { id: "off", label: "Grid off" },
  { id: "thirds", label: "Grid thirds" },
  { id: "square", label: "Grid 4×4" },
  { id: "golden", label: "Grid golden" },
  { id: "cross", label: "Grid center" },
  { id: "diag", label: "Grid diagonal" },
];
const TIMERS = [0, 3, 5, 10];
/** "3:4" for a look's own shape, so the readout names the frame you will get. */
const RATIOS: [number, number][] = [[3, 4], [1, 1], [4, 3], [9, 16], [16, 9], [4, 5], [5, 4], [2, 3], [3, 2], [2.39, 1]];
const ratioLabel = (v: number) => {
  let best = RATIOS[0], d = Infinity;
  for (const r of RATIOS) { const e = Math.abs(r[0] / r[1] - v); if (e < d) { d = e; best = r; } }
  return d < 0.02 ? `${best[0]}:${best[1]}` : v.toFixed(2);
};
/** Frames the booth can shoot straight into. Every one of these holds four photos. */
const BOOTH_FRAMES: [string, string][] = [["st-classic", "Strip"], ["st-grid", "2×2"], ["st-film", "Film"], ["st-theater", "Ticket"]];
const TL_INTERVALS = [1, 2, 5, 10, 30];
const MAX_TL_FRAMES = 600;
const MAX_VIDEO_S = 5 * 60;

const pickMime = (): { mime: string; ext: string } => {
  const list: [string, string][] = [["video/mp4;codecs=avc1", "mp4"], ["video/webm;codecs=vp9", "webm"], ["video/webm;codecs=vp8", "webm"], ["video/webm", "webm"]];
  for (const [m, e] of list) if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return { mime: m, ext: e };
  return { mime: "", ext: "webm" };
};

const nowMs = () => Date.now();
const newShotId = () => `s${Date.now()}${Math.random().toString(36).slice(2, 6)}`;

/**
 * A small JPEG of what the viewfinder shows right now. Synchronous and a few milliseconds, so the
 * photo can be on screen in the same frame the shutter is pressed. The WebGL canvas keeps its
 * drawing buffer, so this reads the last rendered frame.
 */
function quickFrame(src: HTMLCanvasElement | null): string | null {
  if (!src || !src.width) return null;
  try {
    const k = 320 / Math.max(src.width, src.height);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
    c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8);
  } catch { return null; }
}

/** The closed lens shown while the camera wakes up. */
function LensCover() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="h-[72px] w-[72px] text-white/25 motion-safe:animate-[pixi-iris_2.4s_ease-in-out_infinite]">
      <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3" />
      {[0, 60, 120, 180, 240, 300].map((d) => <path key={d} d="M50 4 L72 38" transform={`rotate(${d} 50 50)`} stroke="currentColor" strokeWidth="3" strokeLinecap="round" />)}
    </svg>
  );
}

function GridOverlay({ id }: { id: string }) {
  if (id === "off") return null;
  const lines: [number, number, number, number][] = [];
  const v = (x: number) => lines.push([x, 0, x, 100]);
  const h = (y: number) => lines.push([0, y, 100, y]);
  if (id === "thirds") { v(33.33); v(66.66); h(33.33); h(66.66); }
  if (id === "square") { [25, 50, 75].forEach((n) => { v(n); h(n); }); }
  if (id === "golden") { v(38.2); v(61.8); h(38.2); h(61.8); }
  if (id === "cross") { v(50); h(50); }
  if (id === "diag") { lines.push([0, 0, 100, 100], [100, 0, 0, 100]); }
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
      {lines.map((l, i) => <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} stroke="rgba(255,255,255,.55)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />)}
      {id === "cross" && <circle cx="50" cy="50" r="2" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

export default function PixiApp() {
  const { t: tr } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<RetroRenderer | null>(null);
  const srcRef = useRef<{ el: TexImageSource; w: number; h: number } | null>(null);
  const overrideRef = useRef<{ el: TexImageSource; w: number; h: number } | null>(null);
  const recRef = useRef<{ rec: MediaRecorder; mic?: MediaStream } | null>(null);
  const tlRef = useRef<{ timer: ReturnType<typeof setInterval>; frames: Blob[]; w: number; h: number } | null>(null);
  const cancelRef = useRef(false);
  const micRef = useRef<MediaStream | null>(null);
  const pauseRef = useRef(false);
  const viewRef = useRef<View>("camera");
  const bootRef = useRef("splash");
  /** Where Settings was opened from, so closing it goes back there. */
  const beforeSettings = useRef<View>("looks");
  const sheetRef = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d0: number; z0: number } | null>(null);
  const cam = useCamera();

  // Pixi opens on the home screen: four modes, the latest shots, and a way back into unfinished work.
  // `dir` is which way the new screen lies, so it arrives from that side.
  const [{ view, dir }, setNav] = useState<{ view: View; dir: number }>({ view: "home", dir: 0 });
  const setView = useCallback((v: View) => setNav((p) => (p.view === v ? p : { view: v, dir: Math.sign(screenOrder(v) - screenOrder(p.view)) })), []);
  const [myLooks, setMyLooks] = useState<SavedLook[]>([]);
  const [looksReady, setLooksReady] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [filmId, setFilmId] = useState<string | null>(null);
  const [quick, setQuick] = useState(false);
  const [compare, setCompare] = useState(false);
  const { toast, say, dismiss: setToast } = useToasts();
  const [dev, setDev] = useState<{ id: string; url: string } | null>(null);
  const [trash, setTrash] = useState<BinnedShot[]>([]);
  const dr = useDraft();
  const [camId, setCamId] = useState(CAMERAS[0].preset.id);
  const [effects, setEffects] = useState<Set<EffectId>>(new Set());
  /** The mixer: a second look blended over the first. */
  const [mixId, setMixId] = useState<string | null>(null);
  const [mixAmt, setMixAmt] = useState(0.5);
  const [stamp, setStamp] = useState("preset");
  const [brand, setBrand] = useState("All");
  const [shelf, setShelf] = useState(false);
  const [shelfTab, setShelfTab] = useState<"cams" | "lens" | "film" | "style">("cams");
  const [proSheet, setProSheet] = useState(false);
  const [vproSheet, setVproSheet] = useState(false);
  const [vpro, setVproState] = useState<VideoPro>(() => (typeof window === "undefined" ? VIDEO_PRO_DEFAULT : loadVideoPro()));
  const setVpro = (p: VideoPro) => { setVproState(p); saveVideoPro(p); };
  /** While a video records the canvas is held at the chosen resolution instead of the adaptive preview size. */
  const videoSideRef = useRef(0);
  const activeRoll = useActiveRoll();
  /** The photo Roll should open on, when someone tapped that photo rather than the roll. */
  const [openShot, setOpenShot] = useState<string | null>(null);
  const clearOpenShot = useCallback(() => setOpenShot(null), []);
  const viewShot = (id: string) => { setOpenShot(id); setView("roll"); };
  const [restyleFor, setRestyleFor] = useState<Shot | null>(null);
  const [editFor, setEditFor] = useState<Shot | null>(null);
  const [buildStart, setBuildStart] = useState<{ tpl?: string; scroll?: boolean } | null>(null);
  /** The trick panel: flash, timer, aspect, grid, level, lenses, strength. Hidden until asked for. */
  const [tricks, setTricks] = useState(false);
  /** The viewfinder is showing a photo from the phone rather than the camera. */
  const [still, setStill] = useState(false);
  const swipeRef = useRef<number | null>(null);
  const [frameId, setFrameId] = useState<"auto" | "none" | "polaroid" | "thin" | "rounded" | "film">("auto");
  const [boothLayout, setBoothLayout] = useState("st-classic");
  const [boothStep, setBoothStep] = useState(0);
  /** The four booth photos, waiting on the print screen to be kept, retaken or thrown away. */
  const [boothShots, setBoothShots] = useState<ImageBitmap[] | null>(null);
  const [boothBusy, setBoothBusy] = useState(false);
  /** Back on the print screen keeps the strip; set once keepBoothStrip exists, further down. */
  const boothKeepRef = useRef<() => void>(() => {});
  const [snap, setSnap] = useState(0);
  const [boot, setBoot] = useState<"splash" | "onboard" | "ready">("splash");
  const [stripSeed, setStripSeed] = useState<string[]>([]);
  const { settings, setSettings } = useSettings();
  const profileRef = useRef<PerfProfile>(profileFor("auto", "mid"));
  useEffect(() => {
    profileRef.current = profileFor(settings.perf, detectTier());
    const r = rendererRef.current;
    if (r) { r.lite = profileRef.current.lite; r.captureCap = profileRef.current.capture; }
  }, [settings.perf]);
  const [lcd, setLcd] = useState<LcdMode>("off");
  const [intensity, setIntensity] = useState(1);
  const [mode, setMode] = useState<ModeId>("photo");
  const [aspectId, setAspectId] = useState("look");
  const [gridId, setGridId] = useState("off");
  const [timerSec, setTimerSec] = useState(0);
  const [flashOn, setFlashOn] = useState(false);
  const [wmId, setWmId] = useState<WatermarkId>("off");
  const [wmText, setWmText] = useState("");
  const [zoom, setZoom] = useState(1);
  // The lens in front of the look. Kept out of the look itself so all 84 can be shot through any of them.
  const [lens, setLens] = useState<LensId>("none");
  const [focus, setFocus] = useState<[number, number]>([0.5, 0.45]);
  const [portraitBlur, setPortraitBlur] = useState(0.8);
  const [pro, setPro] = useState<ProState>(PRO_DEFAULT);
  const [tlInterval, setTlInterval] = useState(2);
  const [mirror, setMirror] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [tlCount, setTlCount] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState("");
  const [shots, setShots] = useState<Shot[]>([]);
  // Web cloud backup: re-render the roll's ticks when a backup lands, and send anything missing on start, after each shot and when the network returns.
  const backupTick = useSyncExternalStore(subscribeBackups, backupVersion, () => 0);
  const shotsRef = useRef(shots);
  useEffect(() => { shotsRef.current = shots; void syncBackups(shots); }, [shots]);
  useEffect(() => { const go = () => void syncBackups(shotsRef.current); window.addEventListener("online", go); return () => window.removeEventListener("online", go); }, []);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(false);
  const [ring, setRing] = useState<{ x: number; y: number; k: number } | null>(null);
  const [fit, setFit] = useState({ w: 300, h: 400 });
  const busyCam = recording || !!busy || boothStep > 0;
  const clipOk = useMemo(() => typeof window !== "undefined" && canMakeClip(), []);

  const allCams = useMemo(() => [...myLooks.map((l) => cameraFromPreset(lookToPreset(l))), ...CAMERAS], [myLooks]);
  const camDef = allCams.find((c) => c.preset.id === camId) ?? CAMERAS[0];
  const carouselItems = useMemo(() => (["Mine", "Digicam", "Special"] as const).flatMap((r) => allCams.filter((c) => c.row === r)), [allCams]);
  const best = useMemo(() => FEATURED.map((id) => allCams.find((c) => c.preset.id === id)).filter((c): c is (typeof allCams)[number] => !!c), [allCams]);
  const film = FILMS.find((f) => f.id === filmId) ?? null;
  const building = view === "builder" && dr.draft;
  const aspect = aspectId === "look" ? camDef.preset.aspect ?? 3 / 4 : ASPECTS.find((a) => a.id === aspectId)!.v;

  const mixCam = useMemo(() => (mixId ? allCams.find((c) => c.preset.id === mixId) ?? null : null), [mixId, allCams]);
  const preset = useMemo(() => {
    if (building && dr.draft) return lookToPreset(dr.draft);
    const withFx = withEffects(withFilm(camDef.preset, film), { effects, stamp });
    const moded = applyMode(withFx, mode, { pro, focus, portraitBlur });
    const base = frameId === "auto" ? (moded.overlays ?? []) : (moded.overlays ?? []).filter((o) => o.kind !== "frame");
    const frame = frameId === "auto" || frameId === "none" ? [] : [{ kind: "frame" as const, style: frameId, color: frameId === "polaroid" || frameId === "thin" ? "#f4efe6" : "#111111" }];
    return { ...moded, overlays: [...base, ...frame, ...watermarkOverlays(wmId, camDef, wmText)] };
  }, [camDef, film, effects, stamp, mode, pro, focus, portraitBlur, wmId, wmText, frameId, building, dr.draft]);

  const optsRef = useRef<{ preset: typeof preset; intensity: number; mirror: boolean; lcd: LcdMode; aspect: number; zoom: number; lens: LayerSpec[]; mix?: { layers: LayerSpec[]; t: number } }>({ preset, intensity, mirror: false, lcd, aspect, zoom, lens: [] });
  // The render loop reads the latest values through refs; they are written after render, never during it.
  useLayoutEffect(() => {
    if (view !== "settings" && view !== "share") beforeSettings.current = view;
    viewRef.current = view; bootRef.current = boot; sheetRef.current = proSheet || vproSheet || !!restyleFor || !!editFor || !!boothShots;
    optsRef.current = { preset, intensity: compare && building ? 0 : intensity, mirror, lcd, aspect, zoom, lens: lensById(lens).layers, mix: mixCam && mixAmt > 0 ? { layers: mixCam.preset.layers, t: mixAmt } : undefined };
  });

  // Restore and persist simple settings. Reading localStorage must wait for mount so server and first client render match.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("pixi:v2") ?? "{}");
      const mine = loadLooks();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMyLooks(mine); setFavs(loadFavs()); setProfile(loadProfile()); setLens(loadLens());
      if (s.camId && (CAMERAS.some((c) => c.preset.id === s.camId) || mine.some((l) => l.id === s.camId))) setCamId(s.camId);
      if (s.filmId && FILMS.some((f) => f.id === s.filmId)) setFilmId(s.filmId);
      if (s.aspectId) setAspectId(s.aspectId);
      if (s.gridId) setGridId(s.gridId);
      if (typeof s.timerSec === "number") setTimerSec(s.timerSec);
      if (s.wmId) setWmId(s.wmId);
      if (typeof s.wmText === "string") setWmText(s.wmText);
      if (s.stamp) setStamp(s.stamp);
      if (s.frameId) setFrameId(s.frameId);
      if (s.boothLayout) setBoothLayout(s.boothLayout);
    } catch { /* ignore */ }
    setLooksReady(true);
  }, []);
  useEffect(() => {
    try { localStorage.setItem("pixi:v2", JSON.stringify({ camId, aspectId, gridId, timerSec, wmId, wmText, stamp, filmId, frameId, boothLayout })); } catch { /* ignore */ }
  }, [camId, aspectId, gridId, timerSec, wmId, wmText, stamp, filmId, frameId, boothLayout]);
  useEffect(() => { if (looksReady) persistLooks(myLooks); }, [myLooks, looksReady]);
  useEffect(() => { if (looksReady) persistFavs(favs); }, [favs, looksReady]);
  useEffect(() => { if (looksReady) persistProfile(profile); }, [profile, looksReady]);

  // Fit the viewfinder box to the chosen aspect inside the available slot.
  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    const calc = () => {
      const cs = getComputedStyle(el);
      const W = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const H = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (W <= 0 || H <= 0) return;
      let w = W, h = W / aspect;
      if (h > H) { h = H; w = H * aspect; }
      setFit({ w: Math.floor(w), h: Math.floor(h) });
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspect]);

  // Render loop.
  useEffect(() => {
    let made: RetroRenderer;
    // Without graphics support the rest of the app (roll, settings, backup) must still open.
    try { made = new RetroRenderer(canvasRef.current!); }
    catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the failure is only known after mount
      setError("This phone or browser can't run Pixi's camera looks. Update your browser, or close other apps and open Pixi again.");
      return;
    }
    const r = made;
    rendererRef.current = r;
    r.lite = profileRef.current.lite; r.captureCap = profileRef.current.capture;
    const s = sampleScene();
    srcRef.current = { el: s, w: s.width, h: s.height };
    r.setSource(s, s.width, s.height);
    // Swap the drawn placeholder for a real photo once it loads, unless the camera has taken over by then.
    let gone = false;
    let shown: HTMLCanvasElement = s; // the placeholder currently on screen; a live camera replaces it
    const showSample = (idx?: number) => void samplePhoto(1200, 1600, idx).then((p) => {
      if (gone || srcRef.current?.el !== shown) return;
      shown = p;
      srcRef.current = { el: p, w: p.width, h: p.height };
      r.setSource(p, p.width, p.height);
    });
    showSample();
    const offSample = onSample((i) => showSample(i));
    // The picture's size follows what the phone can do (see pace.ts); its smoothness does not.
    const start = profileRef.current;
    const pace = new Pacer(start.maxSide, start.minSide);
    let raf = 0, lastDraw = 0, skipped = 0, behind = false, told = false;
    const t0 = performance.now();
    // A phone screen refreshes two to four times for every camera frame. Count the camera's own frames,
    // so the same picture is not filtered again and again, which only heats the phone.
    let camFrames = 0, camAt = 0, hooked: HTMLVideoElement | null = null;
    let room = 1000 / 30; // the time between two camera frames, measured as they arrive
    let drawnFrames = -1, drawnOpts: unknown = null, drawnSide = 0;
    const watch = (v: HTMLVideoElement) => {
      if (hooked === v || typeof v.requestVideoFrameCallback !== "function") return;
      hooked = v;
      const tick = () => {
        const now = performance.now(), gap = now - camAt;
        if (gap > 8 && gap < 120) room += (gap - room) * 0.08;
        camFrames++; camAt = now;
        if (!gone && hooked === v) v.requestVideoFrameCallback(tick);
      };
      v.requestVideoFrameCallback(tick);
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (pauseRef.current || sheetRef.current || bootRef.current === "onboard" || !(viewRef.current === "camera" || viewRef.current === "builder") || document.hidden) return;
      const pr = profileRef.current;
      pace.limits(pr.maxSide, pr.minSide);
      const cap = pr.fps || (pace.struggling ? 30 : 0);
      if (cap && lastDraw && t - lastDraw < 1000 / cap - 3) return;
      const v = cam.videoRef.current, src = srcRef.current, ov = overrideRef.current;
      if (v) watch(v);
      // Skip only while frames are really being reported; a still picture moves only its grain, so 30 a second is plenty.
      const counted = !!v && !ov && performance.now() - camAt < 250;
      const side = videoSideRef.current || pace.side;
      if (counted ? camFrames === drawnFrames && optsRef.current === drawnOpts && side === drawnSide : lastDraw && t - lastDraw < 30) return;
      // The graphics chip is still on the last frame. Handing it another would only build a queue, which
      // is felt as the picture trailing behind the hand, so this one is let go.
      if (r.gpuBusy()) { behind = true; if (++skipped < 4) return; }
      skipped = 0;
      drawnFrames = camFrames; drawnOpts = optsRef.current; drawnSide = side;
      lastDraw = t;
      const a = performance.now();
      if (ov) r.setSource(ov.el, ov.w, ov.h);
      else if (v && v.readyState >= 2 && v.videoWidth) r.setSource(v, v.videoWidth, v.videoHeight);
      else if (src) r.setSource(src.el, src.w, src.h);
      if (!r.renderLive({ ...optsRef.current, maxSide: side }, (t - t0) / 1000)) { drawnFrames = -1; return; }
      r.mark();
      const cost = performance.now() - a;
      perfFrame(cost);
      if (!videoSideRef.current) {
        pace.note(cost, behind, Math.max(16, room), t);
        // Still too slow at the smallest size: hold 30 fps, and remember this phone for next launch.
        if (pace.struggling && !told) { told = true; rememberLow(); }
      }
      behind = false;
    };
    raf = requestAnimationFrame(loop);
    return () => { gone = true; offSample(); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mirror follows the camera facing, which only the hook knows
  useEffect(() => { setMirror(cam.live && cam.facing === "user"); }, [cam.live, cam.facing]);

  // Portrait: auto-centre the focus on a detected face when the browser supports FaceDetector.
  useEffect(() => {
    if (mode !== "portrait" || !cam.live) return;
    const FD = (window as unknown as { FaceDetector?: new (o?: object) => { detect(v: HTMLVideoElement): Promise<{ boundingBox: DOMRectReadOnly }[]> } }).FaceDetector;
    if (!FD) return;
    const det = new FD({ fastMode: true, maxDetectedFaces: 1 });
    const id = setInterval(async () => {
      const v = cam.videoRef.current;
      if (!v || !v.videoWidth) return;
      try {
        const f = await det.detect(v);
        if (!f[0]) return;
        const b = f[0].boundingBox;
        const sx = (b.x + b.width / 2) / v.videoWidth, sy = 1 - (b.y + b.height / 2) / v.videoHeight;
        const sa = v.videoWidth / v.videoHeight, z = Math.max(1, optsRef.current.zoom);
        const base: [number, number] = sa > aspect ? [aspect / sa, 1] : [1, sa / aspect];
        let ox = (sx - 0.5) / (base[0] / z) + 0.5; const oy = (sy - 0.5) / (base[1] / z) + 0.5;
        if (optsRef.current.mirror) ox = 1 - ox;
        setFocus([Math.min(1, Math.max(0, ox)), Math.min(1, Math.max(0, oy))]);
      } catch { /* detector unavailable */ }
    }, 600);
    return () => clearInterval(id);
  }, [mode, cam.live, cam.videoRef, aspect]);

  // Ask for the mic as soon as Video mode opens so recording itself never waits on a permission prompt.
  useEffect(() => {
    if (mode !== "video") { micRef.current?.getTracks().forEach((t) => t.stop()); micRef.current = null; return; }
    let dead = false;
    navigator.mediaDevices?.getUserMedia?.({ audio: true }).then((m) => { if (dead) m.getTracks().forEach((t) => t.stop()); else micRef.current = m; }).catch(() => {});
    return () => { dead = true; };
  }, [mode]);

  // A recording is held in memory until it stops, so a very long one would crash the app and be lost.
  const stopLongVideo = useRef<() => void>(() => {});
  useEffect(() => {
    if (recording && elapsed >= MAX_VIDEO_S) stopLongVideo.current();
  }, [recording, elapsed]);
  useEffect(() => {
    if (!recording) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 250);
    return () => clearInterval(id);
  }, [recording]);

  useEffect(() => { const off = [watchRinger(), watchCrashes()]; warmSounds(); return () => off.forEach((f) => f()); }, []);
  useEffect(() => { quietWhileRecording(recording); }, [recording]);
  // On iPhone the microphone and "play under the ring switch" can't be had at once.
  useEffect(() => { setAudioKind(mode === "video"); }, [mode]);

  // Build the looks nearest to this one, and the hand-picked ones, before they are asked for.
  useEffect(() => {
    const r = rendererRef.current;
    if (!r || boot !== "ready" || view !== "camera") return;
    const at = carouselItems.findIndex((c) => c.preset.id === camId);
    const near = at < 0 ? [] : [1, -1, 2, -2, 3, -3].map((d) => carouselItems[at + d]).filter(Boolean);
    r.prepareSoon([...near, ...best].map((c) => ({ preset: withEffects(withFilm(c.preset, film), { effects, stamp }), lens: lensById(lens).layers, lcd })));
  }, [boot, view, camId, carouselItems, best, film, effects, stamp, lens, lcd]);

  const finishSplash = useCallback(() => {
    let done = false;
    try { done = localStorage.getItem("pixi:onboarded") === "1"; } catch { /* private mode */ }
    setBoot(done ? "ready" : "onboard");
  }, []);
  const finishOnboard = () => {
    try { localStorage.setItem("pixi:onboarded", "1"); } catch { /* ignore */ }
    setBoot("ready");
  };

  interface AddOpts { roll?: string; develop?: boolean; autoSave?: boolean; quiet?: boolean; id?: string; orig?: Blob; meta?: { camera: string; look: string; film?: string } }

  const addShot = async (blob: Blob, kind: Shot["kind"], ext: string, o: AddOpts = {}): Promise<Shot> => {
    const created = nowMs();
    const thumb = kind === "photo" ? await makeThumb(blob) : undefined;
    const camera = o.meta?.camera ?? `${camDef.brand} ${camDef.model}`, look = o.meta?.look ?? camDef.preset.name, filmName = o.meta ? o.meta.film : film?.name;
    const id = o.id ?? newShotId();
    const item: Shot = { id, url: URL.createObjectURL(thumb ?? blob), kind, ext, blob, created, camera, look, film: filmName, roll: o.roll };
    setShots((s) => [item, ...s]);
    if (kind === "photo" && o.develop !== false && !o.roll) {
      setSnap((n) => n + 1);
      if (settings.develop) { setDevDone(null); setDev({ id: item.id, url: item.url }); }
    }
    const autoSave = o.autoSave ?? settings.saveMode === "auto";
    let kept = () => {};
    const inRoll = new Promise<void>((done) => { kept = done; });
    // Never let a slow GPS fix hold up the shutter: the shot lands now, the location tags on when it arrives.
    // It is written only once the shot is in the roll, or there would be nothing to tag.
    void lastFix().then(async (geo) => {
      if (!geo) return;
      setShots((s) => s.map((x) => (x.id === id ? { ...x, geo } : x)));
      await inRoll;
      await rollGeoTag(id, geo);
    });
    const r = await rollAdd({ id: item.id, kind, ext, blob, thumb, created, camera, look, film: filmName, orig: o.orig, roll: o.roll }, { autoSave, limit: settings.rollLimit, onStored: kept });
    kept();
    if (r.trimmed.length) {
      const gone = new Set(r.trimmed);
      setShots((s) => s.filter((x) => { if (!gone.has(x.id)) return true; URL.revokeObjectURL(x.url); return false; }));
      setTrash(await trashAll());
      noteTrimOnce();
    }
    // Web only: ask the browser not to evict the roll when the device runs low on space. Asked once, after the first saved shot.
    if (r.stored && process.env.NEXT_PUBLIC_PIXI_TARGET === "web") {
      try { if (!localStorage.getItem("pixi:persist-asked")) { localStorage.setItem("pixi:persist-asked", "1"); void navigator.storage?.persist?.(); } } catch { /* private mode or blocked storage */ }
    }
    if (o.quiet) return item;
    if (r.save) {
      // Success is silent: the photo appearing is the confirmation. Only problems speak up.
      if (r.save.ok) { if (r.save.where === "files") noteFilesOnce(); setShots((s) => s.map((x) => (x.id === item.id ? { ...x, exported: true } : x))); }
      // Some phones will not let any app write to the gallery. The share sheet always can, so the
      // photo is never stranded: it is already safe in Pixi, and this is the way out to anywhere else.
      else say(r.save.reason, { label: "Share", run: () => void shareOrSave(blob, `pixi-${created}.${ext}`) });
    } else if (!r.stored) say("Pixi couldn't keep that shot because the phone is out of space. Free some space, then try again.");
    return item;
  };

  /** Say once that the limit moves older saved shots out of the way, so it is never a surprise. */
  const noteTrimOnce = () => {
    try { if (localStorage.getItem("pixi:noted-trim")) return; localStorage.setItem("pixi:noted-trim", "1"); } catch { /* private */ }
    say("Older saved shots moved to Recently deleted to keep your roll light");
  };

  /** A shot that could not be stored must never fail silently. */
  const shotFailed = () => say("Pixi couldn't keep that shot. Free some space on your phone, then try again.");

  /** Some phones put saved photos in Documents/Pixi rather than the gallery. Say so once, not on every shot. */
  const noteFilesOnce = () => {
    try { if (localStorage.getItem("pixi:noted-files")) return; localStorage.setItem("pixi:noted-files", "1"); } catch { /* private */ }
    say("This phone keeps Pixi photos in Documents/Pixi");
  };

  /** Deleting puts a shot in the bin for thirty days, so one mis-tap is not final. */
  const deleteShots = async (list: Shot[]) => {
    if (!list.length) return;
    removedFeel();
    const ids = new Set(list.map((s) => s.id));
    setShots((x) => x.filter((y) => !ids.has(y.id)));
    for (const s of list) { URL.revokeObjectURL(s.url); await rollDelete(s.id); }
    setTrash(await trashAll());
    say(list.length === 1 ? "Moved to Recently deleted" : `${list.length} shots moved to Recently deleted`,
      { label: "Undo", run: () => { void (async () => { for (const s of list) await restoreShot(s.id, true); say(list.length === 1 ? "Back in your roll" : `${list.length} shots back in your roll`); })(); } });
  };

  const restoreShot = async (id: string, quiet = false) => {
    const back = await trashRestore(id);
    setTrash(await trashAll());
    if (!back) return;
    setShots((x) => [{ ...back, url: URL.createObjectURL(back.thumb ?? back.blob) }, ...x].sort((a, b) => b.created - a.created));
    if (!quiet) { savedFeel(); say("Back in your roll"); }
  };

  const likeShot = (s: Shot) => {
    const liked = !s.liked;
    setShots((x) => x.map((y) => (y.id === s.id ? { ...y, liked } : y)));
    void rollLike(s.id, liked);
  };

  /** Photos already on the phone. Pixi lays them out; it does not need to have taken them. */
  const importPhotos = async (files: FileList | null): Promise<Shot[]> => {
    const list = Array.from(files ?? []).slice(0, 200);
    const added: Shot[] = [];
    if (!list.length) return added;
    say(list.length === 1 ? "Adding…" : `Adding ${list.length} files…`);
    let ok = 0;
    let videos = 0;
    for (const f of list) {
      // Trust the bytes, not the name: a renamed file is retyped or refused here.
      const m = await acceptMedia(f);
      if (!m) continue;
      try {
        added.push(await addShot(m.blob, m.kind, m.ext, { develop: false, autoSave: false, quiet: true }));
        ok++;
        if (m.kind === "video") videos++;
      } catch { /* skip anything the phone will not decode */ }
    }
    const skipped = list.length - ok;
    if (!ok) { say("Pixi can't open those. It takes JPEG, PNG and WebP photos, and MP4 or WebM video."); return added; }
    const what = videos === ok ? (ok === 1 ? "video" : "videos") : videos ? "photos and videos" : ok === 1 ? "photo" : "photos";
    // Saying how many were refused is the difference between a quiet loss and a known one.
    say(`${ok} ${what} added${skipped ? `, ${skipped} Pixi couldn't open` : ""}`);
    return added;
  };
  /** Picking a photo to edit means wanting to edit it, so the editor opens on it. */
  const importToEdit = async (files: FileList | null) => {
    const photo = (await importPhotos(files)).find((s) => s.kind === "photo");
    if (photo) setEditFor(photo);
  };

  // Load saved shots on launch so nothing is lost when the app is closed. Also used after a restore.
  useEffect(() => {
    void applySystemTextSize();
    // Coming back from the phone's settings may have changed the text size.
    const on = () => { if (!document.hidden) void applySystemTextSize(); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  const loadRoll = useCallback(() => {
    // If the phone's storage cannot be opened the roll would just look empty; say so instead.
    const failed = () => say("Pixi couldn't open your roll. Close the app and open it again.");
    rollAll().then((items) => setShots((cur) => [...cur, ...items.filter((i) => !cur.some((c) => c.id === i.id)).map((i) => ({ ...i, url: URL.createObjectURL(i.thumb ?? i.blob) }))])).catch(failed);
    void purgeOldTrash().then(trashAll).then(setTrash).catch(failed);
    void keepStorage();
  }, [say]);
  useEffect(() => { loadRoll(); }, [loadRoll]);

  // The card only goes once the photo is really in the roll, so it always has somewhere to land.
  // On a slow phone the full render can outlast the develop; the card simply waits for it.
  const [devDone, setDevDone] = useState<string | null>(null);
  const endDevelop = useCallback(() => setDevDone((d) => d ?? "now"), []);
  // Leaving the camera ends the develop: otherwise the card would replay on the way back.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reacts to navigation
  useEffect(() => { if (view !== "camera") { setDev(null); setDevDone(null); } }, [view]);
  useEffect(() => {
    if (!dev || !devDone) return;
    if (!shots.some((x) => x.id === dev.id)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- both conditions are met only after an async save
    setDev(null); setDevDone(null);
  }, [dev, devDone, shots]);

  // Switching cameras turns the viewfinder over like a card (edge-on, swap, turn back) instead of spinning the
  // button. Each tap turns the opposite way, so the second tap undoes the first.
  const [flipSide, setFlipSide] = useState(0);
  const turning = useRef(false);
  const turnCamera = async () => {
    if (turning.current) return;
    turning.current = true;
    const dir = flipSide === 0 ? 1 : -1;
    setFlipSide((v) => (v === 0 ? 1 : 0));
    const el = canvasRef.current;
    const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rot = (deg: number) => `perspective(900px) rotateY(${deg}deg) scale(${Math.abs(deg) > 0 ? 0.96 : 1})`;
    try {
      if (el && !calm) await el.animate([{ transform: rot(0), filter: "brightness(1)" }, { transform: rot(90 * dir), filter: "brightness(.55)" }], { duration: 170, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" }).finished.catch(() => {});
      const sw = cam.live ? cam.flip() : startCamera(cam.facing === "user" ? "environment" : "user");
      await Promise.race([sw, new Promise((r) => setTimeout(r, 2500))]);
    } finally {
      if (el && !calm) {
        el.getAnimations().forEach((a) => a.cancel());
        void el.animate([{ transform: rot(-90 * dir), filter: "brightness(.55)" }, { transform: rot(0), filter: "brightness(1)" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" }).finished.catch(() => {});
      }
      turning.current = false;
    }
  };
  const startCamera = async (facing: "user" | "environment") => { const ok = await cam.start(facing); if (ok) { setError(""); setStill(false); } };

  // The camera runs only while a screen shows it. Entering the camera starts it; going back home turns it off,
  // so the phone's camera light isn't on while someone is choosing what to do.
  const camWanted = boot === "ready" && (view === "camera" || view === "builder");
  /** Photo booth from home opens on the front camera; everything else keeps the camera last used. */
  const facingNext = useRef<"user" | "environment" | null>(null);
  useEffect(() => {
    const want = facingNext.current;
    if (camWanted) cam.keep();
    if (camWanted && want) { facingNext.current = null; if (!(cam.live && cam.facing === want)) void startCamera(want); }
    else if (camWanted) { if (!cam.live && !still) void startCamera(cam.facing); }
    else if (view === "home" && cam.live) cam.rest(4000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camWanted, view]);

  // Every screen shares one scroller. Each keeps its own place: looks and the roll come back where they were left, the rest open at the top.
  const pageRef = useRef<HTMLDivElement>(null);
  const scrolls = useRef<Partial<Record<View, number>>>({});
  useLayoutEffect(() => {
    if (pageRef.current) pageRef.current.scrollTop = view === "looks" || view === "roll" ? scrolls.current[view] ?? 0 : 0;
  }, [view]);

  const openMode = (m: HomeMode) => {
    if (m === "camera") { if (mode === "booth") setMode("photo"); setView("camera"); }
    else if (m === "booth") { setMode("booth"); facingNext.current = "user"; setView("camera"); }
    else if (m === "carousels") setView("carousels");
    else setView("edit");
  };

  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
      // WebGL ignores its flip-Y setting for ImageBitmaps, so the photo would arrive upside down.
      // A canvas copy is uploaded the same way as the camera's video frames.
      const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      cam.stop(); setError(""); setStill(true);
      srcRef.current = { el: c, w: c.width, h: c.height };
    } catch { setError("That file isn't a photo Pixi can open. Try a JPEG or PNG."); }
  };

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  /** Night: average several frames to cut noise, then hand the result to the renderer as the capture source. */
  const nightSource = async () => {
    const v = cam.videoRef.current;
    if (!cam.live || !v || !v.videoWidth) return null;
    const scale = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.round(v.videoWidth * scale), h = Math.round(v.videoHeight * scale);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    const N = 8; const acc = new Float32Array(w * h * 4);
    for (let i = 0; i < N; i++) {
      setBusy(`Hold still… ${i + 1}/${N}`);
      g.drawImage(v, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      for (let k = 0; k < d.length; k++) acc[k] += d[k];
      await sleep(110);
    }
    const out = g.createImageData(w, h);
    for (let k = 0; k < out.data.length; k++) out.data[k] = k % 4 === 3 ? 255 : acc[k] / N;
    g.putImageData(out, 0, 0);
    return { el: c as TexImageSource, w, h };
  };

  const shoot = async () => {
    if (settings.filmRoll && rollFull(activeRoll)) { say("That roll is finished. Develop it in Roll to load a new one."); return; }
    const torchShot = flashOn && cam.facing === "environment" && cam.torchOk;
    if (flashOn && !torchShot) { setFlash(true); await sleep(380); }
    if (torchShot) { await cam.setTorch(true); await sleep(380); }
    let night = null as Awaited<ReturnType<typeof nightSource>>;
    if (mode === "night") { night = await nightSource(); if (night) overrideRef.current = night; }
    // Feedback first, work second: the viewfinder already shows the look, so a small copy of it
    // goes on screen at once and the full-quality render follows behind it.
    const t0 = performance.now();
    const id = newShotId();
    shutterFeel(voiceFor(camDef.body));
    setSnap((n) => n + 1);
    const quick = quickFrame(canvasRef.current);
    if (quick && settings.develop && !settings.filmRoll) { setDevDone(null); setDev({ id, url: quick }); }
    // Let the card paint before the full render takes the main thread; it is what the person sees.
    // rAF runs just before the paint; the timeout after it runs just after.
    await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(() => { shutterTimings(performance.now() - t0); r(); }, 0)));
    try {
      // The photo and its untouched original are taken from the same instant, in one go.
      const wanted: RenderOptions[] = [{ ...optsRef.current, maxSide: optsRef.current.preset.captureSide ?? 2048, date: new Date() }];
      if (settings.keepOriginals) wanted.push({ ...optsRef.current, preset: null, maxSide: 2048, date: new Date() });
      const [blob, orig] = await rendererRef.current!.captureMany(wanted, performance.now() / 1000);
      const rollId = settings.filmRoll ? currentRollId() : undefined;
      if (rollId) { const r = exposeFrame(); if (r && rollFull(r)) void scheduleLabReturn(); }
      const p = addShot(blob, "photo", "jpg", { id, develop: !quick, orig, roll: rollId });
      void p.then(() => shutterTimings(performance.now() - t0, performance.now() - t0));
    } finally {
      overrideRef.current = null; setBusy(""); setFlash(false);
      if (torchShot) await cam.setTorch(false);
    }
  };

  /** One shutter at a time: a second tap while the first is still rendering does nothing. */
  const shootingRef = useRef(false);
  const takePhoto = async () => {
    if (shootingRef.current) return;
    shootingRef.current = true;
    try { await shoot(); }
    catch { setDev(null); nopeFeel(); say("That shot didn't come out. Try again, or close Pixi and open it if it keeps happening."); }
    finally { shootingRef.current = false; }
  };
  const startingVideo = useRef(false);
  const startVideo = async () => {
    if (startingVideo.current) return;
    startingVideo.current = true;
    try { await beginVideo(); } catch { videoSideRef.current = 0; nopeFeel(); say("This phone couldn't start recording. Try again, or close other apps first."); }
    finally { startingVideo.current = false; }
  };
  const beginVideo = async () => {
    if (flashOn && cam.torchOk) await cam.setTorch(true);
    videoSideRef.current = mode === "video" ? RES_SIDE[vpro.res] : 0;
    const out = canvasRef.current!.captureStream(mode === "video" ? vpro.fps : 30);
    const mic = micRef.current ?? undefined;
    mic?.getAudioTracks().forEach((t) => out.addTrack(t));
    const { mime, ext } = pickMime();
    const rec = new MediaRecorder(out, mime ? { mimeType: mime, videoBitsPerSecond: mode === "video" ? vpro.mbps * 1_000_000 : 6_000_000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => { videoSideRef.current = 0; addShot(new Blob(chunks, { type: rec.mimeType || "video/webm" }), "video", ext).catch(shotFailed); };
    await recordOnFeel();
    rec.start(250);
    recRef.current = { rec, mic };
    setElapsed(0); setRecording(true);
  };
  // Manual camera controls follow Video mode: applied on entry and when changed, put back to auto on exit.
  const applyPro = cam.applyPro;
  useEffect(() => {
    if (!cam.live) return;
    if (mode === "video") void applyPro(vpro, RES_SIDE[vpro.res], vpro.fps);
    else void applyPro(null);
  }, [mode, vpro, cam.live, applyPro]);

  const stopVideo = async () => {
    if (recRef.current?.rec.state !== "inactive") recRef.current?.rec.stop();
    quietWhileRecording(false);
    setRecording(false); recordOffFeel();
    if (cam.torchOn) await cam.setTorch(false);
  };

  useLayoutEffect(() => {
    stopLongVideo.current = () => {
      if (mode !== "video") return;
      void stopVideo();
      say(`Videos stop at ${MAX_VIDEO_S / 60} minutes. It's saved in your roll.`);
    };
  });

  const startTimelapse = async () => {
    if (flashOn && cam.torchOk) await cam.setTorch(true);
    const c = canvasRef.current!;
    const frames: Blob[] = [];
    const grab = () => c.toBlob((b) => { if (b && frames.length < MAX_TL_FRAMES) { frames.push(b); setTlCount(frames.length); } }, "image/jpeg", 0.85);
    grab();
    const timer = setInterval(() => { if (frames.length >= MAX_TL_FRAMES) { void stopTimelapse(); } else grab(); }, tlInterval * 1000);
    tlRef.current = { timer, frames, w: c.width, h: c.height };
    void recordOnFeel();
    setTlCount(1); setElapsed(0); setRecording(true);
  };
  const stopTimelapse = async () => {
    const t = tlRef.current;
    if (!t) return;
    clearInterval(t.timer); tlRef.current = null; quietWhileRecording(false); setRecording(false); recordOffFeel();
    if (cam.torchOn) await cam.setTorch(false);
    setBusy("Encoding timelapse…");
    pauseRef.current = true;
    try {
      const res = await encodeTimelapse(t.frames, t.w, t.h, 24);
      if (res) addShot(res.blob, "video", res.ext).catch(shotFailed); else setError("A timelapse needs at least two frames. Let it run a little longer next time.");
    } finally { pauseRef.current = false; setBusy(""); }
  };

  // Android back button: close sheets, then return to Camera, then leave the app.
  const backRef = useRef<() => void>(() => {});
  useLayoutEffect(() => { backRef.current = () => {
    if (recording) void (mode === "timelapse" ? stopTimelapse() : stopVideo());
    else if (countdown > 0) cancelRef.current = true;
    else if (vproSheet) setVproSheet(false);
    else if (quick) setQuick(false);
    else if (boothShots) boothKeepRef.current();
    else if (editFor) setEditFor(null);
    else if (restyleFor) setRestyleFor(null);
    else if (proSheet) setProSheet(false);
    else if (shelf) setShelf(false);
    else if (tricks) setTricks(false);
    else if (view === "settings") setView(beforeSettings.current);
    else if (view === "builder") { dr.open(null); setView("looks"); }
    else if (view === "learn" || view === "profile" || view === "share") setView("looks");
    else if (view !== "home") setView("home");
    else void import("@capacitor/app").then(({ App }) => App.minimizeApp());
  }; });
  useBackButton(() => backRef.current());

  const runCountdown = async (n: number) => {
    cancelRef.current = false;
    for (let i = n; i > 0; i--) {
      setCountdown(i);
      countFeel(i);
      // Looked at often, so pressing the shutter again stops the count at once rather than on the next second.
      for (let k = 0; k < 20 && !cancelRef.current; k++) await sleep(50);
      if (cancelRef.current) { setCountdown(0); modeFeel(); return false; }
    }
    setCountdown(0);
    return true;
  };

  /** Four shots, then the print screen: keep the strip, retake one, or keep it as a looping clip. */
  const runBooth = async () => {
    const frames: ImageBitmap[] = [];
    const tpl = layoutById(boothLayout);
    const n = Math.min(tpl.slots.length, 4);
    let handed = false;
    try {
      for (let i = 0; i < n; i++) {
        setBoothStep(i + 1);
        if (!(await runCountdown(i === 0 ? 3 : 2))) return;
        frames.push(await boothFrame());
        await sleep(260);
      }
      setBoothShots(frames); handed = true; printFeel();
    } finally { if (!handed) frames.forEach((f) => f.close()); setBoothStep(0); }
  };
  const boothFrame = async () => {
    shutterFeel(voiceFor(camDef.body));
    setSnap((n2) => n2 + 1);
    setFlash(true); await sleep(120); setFlash(false);
    return createImageBitmap(canvasRef.current!);
  };
  const retakeBooth = async (i: number) => {
    const shots0 = boothShots;
    if (!shots0) return;
    setBoothShots(null); // back to the live picture for the countdown
    setBoothStep(i + 1);
    try {
      if (await runCountdown(3)) {
        const f = await boothFrame();
        shots0[i]?.close();
        shots0[i] = f;
      }
    } finally { setBoothStep(0); setBoothShots([...shots0]); }
  };
  const endBooth = () => { boothShots?.forEach((f) => f.close()); setBoothShots(null); };
  const keepBoothStrip = async () => {
    if (!boothShots || boothBusy) return;
    const tpl = layoutById(boothLayout);
    setBoothBusy(true);
    try {
      const c = document.createElement("canvas");
      renderLayout(c, { template: tpl, scale: tpl.exportScale ?? 2, pair: settings.stripPair, photos: boothShots.map((f) => ({ src: f, w: f.width, h: f.height })) });
      await addShot(await layoutToBlob(c, mimeOf(settings), settings.quality), "photo", extOf(settings), { develop: false });
      savedFeel(); endBooth();
    } catch { say("Pixi couldn't make that strip. Try again."); } finally { setBoothBusy(false); }
  };
  useLayoutEffect(() => { boothKeepRef.current = () => { void keepBoothStrip(); }; });
  /** The four photos as a short boomerang loop: 1 2 3 4 3 2, three times over. */
  const keepBoothClip = async () => {
    if (!boothShots || boothBusy) return;
    setBoothBusy(true);
    try {
      const w = 1080, h = Math.round((1080 * boothShots[0].height) / boothShots[0].width);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d")!;
      const blobs: Blob[] = [];
      for (const f of boothShots) { g.drawImage(f, 0, 0, w, h); blobs.push(await new Promise<Blob>((r, x) => c.toBlob((b) => (b ? r(b) : x(new Error("encode"))), "image/jpeg", 0.9))); }
      const order = [0, 1, 2, 3, 2, 1].filter((k) => k < blobs.length);
      const seq = Array.from({ length: 3 }, () => order.map((k) => blobs[k])).flat();
      const clip = await encodeTimelapse(seq, w, h, 5);
      if (!clip) { say("This phone can't record a clip inside Pixi. Keep the strip instead."); return; }
      await addShot(clip.blob, "video", clip.ext, { develop: false });
      savedFeel();
      void notifyIfAway("Your booth clip is ready", "It's in your Pixi roll.");
      endBooth();
    } catch { say("The clip didn't finish. Try again."); } finally { setBoothBusy(false); }
  };

  const onShutter = async () => {
    if (busy) return;
    if (countdown > 0) { cancelRef.current = true; return; }
    if (recording) { return mode === "timelapse" ? stopTimelapse() : stopVideo(); }
    if (mode === "booth") return runBooth();
    if (timerSec > 0 && !(await runCountdown(timerSec))) return;
    if (mode === "video") return startVideo();
    if (mode === "timelapse") return startTimelapse();
    return takePhoto();
  };

  const receiveFile = async (blob: Blob) => {
    const m = await acceptMedia(blob);
    if (!m) { say("That file wasn't a photo or video, so Pixi didn't keep it."); return; }
    addShot(m.blob, m.kind, m.ext).catch(shotFailed);
  };

  const share = async (s: Shot) => { await shareOrSave(s.blob, `pixi-${s.created}.${s.ext}`); };
  /** A six-second clip of the photo developing, straight to the share sheet. */
  const clipShot = async (s: Shot) => {
    if (busy) return;
    setBusy("Developing your clip…");
    try {
      const r = await makeDevelopClip(s.blob, (p) => setBusy(`Developing your clip… ${Math.round(p * 100)}%`));
      setBusy("");
      if (!r) { say("This phone can't record a clip from inside Pixi. Share the photo instead."); return; }
      const res = await shareOrSave(r.blob, `pixi-develop-${s.created}.${r.ext}`);
      if (!res.ok && !wasCancelled(res)) say(res.reason);
    } catch { setBusy(""); say("The clip didn't finish. Try again with the camera closed."); }
  };

  const saveShot = async (s: Shot) => {
    const r = await saveToGallery(s.blob, `pixi-${s.created}.${s.ext}`, s.kind);
    if (r.ok) { savedFeel(); say(saveMessage(r)); await markExported(s.id); setShots((x) => x.map((y) => (y.id === s.id ? { ...y, exported: true } : y))); }
    else say(r.reason, { label: "Share", run: () => void share(s) });
  };

  /** Finished pages become shots of their own, so they live in the roll like anything else. */
  const exportPages = async (blobs: Blob[], extension: string) => {
    const kind = /^(mp4|webm)$/.test(extension) ? "video" : "photo";
    for (const b of blobs) await addShot(b, kind, extension, { develop: false, quiet: blobs.length > 1 });
    savedFeel();
    if (blobs.length > 1) say(`${blobs.length} pages in your roll`);
    void notifyIfAway("Saved in Pixi", blobs.length > 1 ? `${blobs.length} pages are in your roll.` : "Your page is in your roll.");
    setView("roll");
  };

  const sealed = useMemo(() => new Set(activeRoll ? shots.filter((s) => s.roll === activeRoll.id).map((s) => s.id) : []), [activeRoll, shots]);
  const developNow = () => { developRoll(); void cancelLabReturn(); setBusy(""); say("Roll developed"); };

  const blendShots = async (a: Shot, b: Shot) => {
    setBusy("Blending…");
    try {
      const blob = await doubleExposure(a.blob, b.blob, settings.quality);
      await addShot(blob, "photo", "jpg", { develop: false, meta: { camera: "Double exposure", look: "Double exposure" } });
      say("Double exposure saved to your roll");
    } catch { say("Pixi couldn't blend those two. Try different photos."); } finally { setBusy(""); }
  };

  const sharePages = async (blobs: Blob[], extension: string) => {
    const r = await shareFiles(blobs, `pixi-${Date.now()}`, extension);
    // A closed share sheet is not a failure, and must not leave a message behind.
    if (!r.ok && !wasCancelled(r)) say(r.reason);
  };

  /** Writes a finished set straight to the phone, with a count while it works. */
  const savePages = async (blobs: Blob[], extension: string) => {
    if (!blobs.length) return;
    setBusy(blobs.length > 1 ? `Saving 0 of ${blobs.length}…` : "Saving…");
    const r = await saveAll(blobs, `pixi-${Date.now()}`, extension, (done, total) => {
      if (total > 1) setBusy(`Saving ${done} of ${total}…`);
    });
    setBusy("");
    if (r.ok) { savedFeel(); say(saveMessage(r)); void notifyIfAway("Saved to your phone", `${blobs.length} ${blobs.length === 1 ? "file is" : "files are"} in your gallery.`); }
    else if (!wasCancelled(r)) say(r.reason, { label: "Share", run: () => { void sharePages(blobs, extension); } });
  };

  /** A look picked by hand: load it, say its name once over the picture, and retire the hint. */
  const [named, setNamed] = useState(0);
  const [hint, setHint] = useState(false);
  const pickLook = useCallback((id: string) => {
    setCamId(id); setNamed((n) => n + 1); setHint(false);
    try { localStorage.setItem("pixi:hint-swipe", "1"); } catch { /* private mode */ }
  }, []);
  useEffect(() => {
    if (!cam.live || view !== "camera") return;
    try { if (localStorage.getItem("pixi:hint-swipe")) return; } catch { return; }
    const t = setTimeout(() => setHint(true), 1400);
    return () => clearTimeout(t);
  }, [cam.live, view]);

  // On the picture: swipe for the next look, pinch to zoom, tap to focus.
  const gesture = useRef({ x: 0, y: 0, used: false });
  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) gesture.current = { x: e.clientX, y: e.clientY, used: false };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d0: Math.hypot(a.x - b.x, a.y - b.y), z0: zoom };
      gesture.current.used = true;
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const z = Math.min(6, Math.max(1, pinch.current.z0 * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d0)));
      if (Math.floor(z * 2) !== Math.floor(zoom * 2)) detent();
      setZoom(z);
      return;
    }
    const g = gesture.current, dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.used || Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    g.used = true; // one look per swipe
    if (view !== "camera" || busyCam) return;
    const at = carouselItems.findIndex((c) => c.preset.id === camId), next = carouselItems[at + (dx < 0 ? 1 : -1)];
    if (next) { detent(); pickLook(next.preset.id); }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const wasTap = pointers.current.size === 1 && !gesture.current.used && Math.hypot(e.clientX - gesture.current.x, e.clientY - gesture.current.y) < 12;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (wasTap && e.type === "pointerup") {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (mode === "portrait") setFocus([x, 1 - y]);
      setRing({ x: x * 100, y: y * 100, k: Date.now() });
      setTimeout(() => setRing((p) => (p && Date.now() - p.k >= 900 ? null : p)), 950);
    }
  };

  const openBuilder = (fromId?: string) => {
    const mine = myLooks.find((l) => l.id === (fromId ?? camId));
    if (mine) dr.open(JSON.parse(JSON.stringify(mine)));
    else {
      const src = fromId ? [...PRESETS].find((p) => p.id === fromId) ?? camDef.preset : camDef.preset;
      dr.open(presetToLook(src, `My ${src.name}`));
    }
    setView("builder");
  };
  const saveDraft = (asCopy: boolean) => {
    const d = dr.draft; if (!d) return;
    const exists = myLooks.some((l) => l.id === d.id);
    const name = d.name.trim() || `My look ${myLooks.length + 1}`;
    if (exists && !asCopy) { setMyLooks((a) => a.map((l) => (l.id === d.id ? { ...d, name } : l))); setCamId(d.id); say("Saved"); return; }
    const copy: SavedLook = { ...JSON.parse(JSON.stringify(d)), id: newId(), name: asCopy ? `${name} copy` : name, created: Date.now() };
    setMyLooks((a) => [copy, ...a]); dr.open(copy); setCamId(copy.id); say("Saved to My Looks");
  };
  const deleteDraft = () => {
    const d = dr.draft; if (!d) return;
    setMyLooks((a) => a.filter((l) => l.id !== d.id)); setFavs((f) => f.filter((x) => x !== d.id));
    if (camId === d.id) setCamId(CAMERAS[0].preset.id);
    dr.open(null); setView("looks"); say("Deleted");
  };
  const importLook = (l: SavedLook) => { setMyLooks((a) => [l, ...a]); setCamId(l.id); };
  const getFrame = (): ImageData | null => {
    const v = cam.videoRef.current;
    if (!v || !v.videoWidth) return null;
    const k = Math.min(1, 640 / v.videoWidth), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(v, 0, 0, w, h);
    return g.getImageData(0, 0, w, h);
  };
  const galleryItems: GalleryItem[] = useMemo(() => [
    ...myLooks.map((l) => ({ preset: lookToPreset(l), maker: "My Looks", mine: true })),
    ...CAMERAS.map((c) => ({ preset: c.preset, maker: c.brand, mine: false, group: c.group })),
  ], [myLooks]);

  const isBuiltin = useCallback((id: string) => PRESETS.some((p) => p.id === id), []);
  /** Someone's profile, scanned or pasted: their own looks join My Looks, built-in ones get starred. */
  const importProfile = async (code: string): Promise<string | null> => {
    const sp = await decodeProfile(code, isBuiltin);
    if (!sp) return null;
    const custom = sp.looks.flatMap((l) => ("look" in l ? [l.look] : []));
    const stars = sp.looks.flatMap((l) => ("builtin" in l ? [l.builtin] : []));
    if (custom.length) setMyLooks((a) => [...custom, ...a]);
    if (stars.length) setFavs((f) => [...new Set([...f, ...stars])]);
    const who = sp.handle ? `@${sp.handle}` : sp.name || "that profile";
    const n = custom.length + stars.length;
    return n ? `Added ${n} ${n === 1 ? "look" : "looks"} from ${who}. Find them under Favourites and My Looks.` : `${who} has not picked any looks yet.`;
  };
  const recentIds = useMemo(() => topUsed(new Set(galleryItems.map((g) => g.preset.id)), 16), [galleryItems]);
  useEffect(() => { if (looksReady && camId) noteUse(camId); }, [camId, looksReady]);
  /** Looks offered on the profile: what is already picked, then the current one, the person's own, favourites, most used. */
  const profileLooks: ProfileLook[] = useMemo(() => {
    const order = [...profile.lookIds, camId, ...myLooks.map((l) => l.id), ...favs, ...recentIds, ...PRESETS.slice(0, 6).map((p) => p.id)];
    const seen = new Set<string>(); const out: ProfileLook[] = [];
    for (const id of order) {
      if (!id || seen.has(id)) continue; seen.add(id);
      const g = galleryItems.find((x) => x.preset.id === id);
      if (g) out.push({ id, name: g.preset.name, mine: g.mine });
      if (out.length >= 14) break;
    }
    return out;
  }, [profile.lookIds, camId, myLooks, favs, recentIds, galleryItems]);

  const cycle = <T,>(list: T[], cur: T, set: (v: T) => void) => set(list[(list.indexOf(cur) + 1) % list.length]);
  // "Best" is the hand-picked dozen (src/presets/rank.ts); it leads the shelf and has its own filter.
  const rows = !shelf ? [] : [
    ...(brand === "All" || brand === "Best" ? [{ row: "Best", items: best }] : []),
    ...(brand === "Best" ? [] : (["My Looks", ...GROUPS] as string[])
      .map((row) => ({ row, items: allCams.filter((c) => (c.row === "Mine" ? "My Looks" : c.group) === row && (brand === "All" || c.brand === brand || c.group === brand || (brand === "My Looks" && c.row === "Mine"))) }))),
  ].filter((r) => r.items.length);
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const isVideoMode = mode === "video" || mode === "timelapse";
  const last = shots[0];
  const aspectLabel = ASPECTS.find((a) => a.id === aspectId)!.label;
  // The LCD readout: what the camera is doing right now, in the fewest characters.
  const filmLeft = ROLL_SIZE - (activeRoll?.n ?? 0);
  const readout = recording ? (mode === "timelapse" ? `${tlCount} FRAMES` : mmss)
    : boothStep ? `${boothStep} OF 4`
      : settings.filmRoll ? `${filmLeft} LEFT`
        : `${tr(MODES.find((m) => m.id === mode)?.label ?? "Photo").toUpperCase()} ${aspectId === "look" ? ratioLabel(aspect) : aspectLabel}${zoom > 1.05 ? ` ${Math.round(zoom * 10) / 10}×` : ""}`;
  const readoutLabel = recording ? (mode === "timelapse" ? `Recording, ${tlCount} frames` : `Recording, ${mmss}`)
    : boothStep ? `Booth, shot ${boothStep} of 4`
      : settings.filmRoll ? `Film roll, frame ${activeRoll?.n ?? 0} of ${ROLL_SIZE}` : undefined;
  const modeHint = mode === "portrait" || mode === "night" || mode === "timelapse" || mode === "booth" || mode === "pro" || (mode === "video" && !recording);

  return (
    <main className="pixi-app fixed inset-0 mx-auto flex w-full max-w-md flex-col overflow-hidden bg-black text-white">
      <Splash show={boot === "splash"} onDone={finishSplash} />
      <AnimatePresence>{boot === "onboard" && <Onboarding key="ob" onFinish={finishOnboard} />}</AnimatePresence>

      {view === "camera" && (
        // Full-screen camera: the picture takes everything between a slim top bar and the shutter.
        // What is switched on shows on the amber readout; every other setting is in the trick panel.
        <CameraTopBar onHome={() => { setTricks(false); setView("home"); }} onLooks={() => { setTricks(false); setView("looks"); }} disabled={busyCam}
          flashOn={flashOn} onFlash={() => setFlashOn(!flashOn)}
          readout={readout} readoutLabel={readoutLabel} rec={recording} timerSec={timerSec}
          tricksOpen={tricks} onTricks={() => setTricks((v) => !v)} />
      )}

      {view === "builder" && (
        <header className="safe-t flex shrink-0 items-center justify-between px-4 pb-1 pt-3">
          <button onClick={() => { dr.open(null); setView("looks"); }} className="text-[0.9375rem] font-medium text-white/70">Close</button>
          <h1 className="text-[1.0625rem] font-semibold tracking-[-0.01em]">Build</h1>
          <span className="w-[44px]" />
        </header>
      )}

      <div ref={slotRef} className={`relative flex min-h-0 items-center justify-center ${view === "camera" ? "flex-1" : view === "builder" ? "mx-3 h-[30dvh] shrink-0 p-2" : "hidden"}`}>
        <div className={`relative overflow-hidden bg-[#0c0c0e] transition-[width,height] duration-300 ease-out ${view === "camera" ? "" : "rounded-[22px]"}`} style={{ width: fit.w, height: fit.h }}>
          <div className="relative h-full w-full touch-none"
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            <canvas ref={canvasRef} role="img" aria-label="Live camera preview" className="gpu absolute inset-0 block h-full w-full" />
            <GridOverlay id={gridId} />
            <VideoMeters source={canvasRef} histo={vpro.histo && mode === "video"} zebra={vpro.zebra && mode === "video"} active={view === "camera"} />
            {settings.level && view === "camera" && <Level />}
            {view !== "camera" && <span className="pointer-events-none absolute inset-0 rounded-[22px] hair" />}

            {ring && <div key={ring.k} className="pointer-events-none absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--accent)] motion-safe:animate-ping" style={{ left: `${ring.x}%`, top: `${ring.y}%` }} />}
            {snap > 0 && <motion.div key={snap} className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.32, ease: "easeOut" }} />}
            {flash && <div className="pointer-events-none absolute inset-0 bg-white" />}
            {named > 0 && view === "camera" && !busyCam && (
              <span key={named} aria-hidden className="pixi-name pointer-events-none absolute inset-x-0 bottom-5 text-center text-[1.125rem] font-semibold tracking-[-0.01em] text-white [text-shadow:0_1px_10px_rgba(0,0,0,.65)]">{camDef.preset.name}</span>
            )}
            <AnimatePresence>
              {hint && view === "camera" && cam.live && !busyCam && !tricks && (
                <motion.span key="hint" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={fade}
                  className={`pointer-events-none absolute inset-x-0 bottom-5 mx-auto flex w-fit items-center gap-2 px-4 py-2 text-[0.8125rem] font-medium ${pill}`}>
                  <I n="chevL" className="h-3.5 w-3.5 text-[var(--accent)]" w={2.4} />Swipe for the next look<I n="chevR" className="h-3.5 w-3.5 text-[var(--accent)]" w={2.4} />
                </motion.span>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {countdown > 0 && (
                <motion.div key={countdown} initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }} transition={snappy}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center text-[88px] font-extralight tabular-nums text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.6)]">{countdown}</motion.div>
              )}
            </AnimatePresence>
            {countdown > 0 && <span className={`pointer-events-none absolute inset-x-0 bottom-5 mx-auto w-fit px-3.5 py-1.5 text-[0.75rem] font-medium ${pill}`}>Press the shutter to cancel</span>}

            <AnimatePresence>
              {busy && (
                <motion.div key="busy" role="status" aria-live="polite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/55">
                  <span className={`${pill} hw-lcd px-4 py-2 text-[0.75rem] font-semibold`}>{busy.toUpperCase()}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {mode === "portrait" && !recording && !busy && (
              <span className="pointer-events-none absolute inset-x-0 bottom-14 text-center text-[0.6875rem] text-white/55">Tap to set focus</span>
            )}

            {lens !== "none" && cam.live && !busy && (
              <button onClick={() => { tap(); setShelfTab("lens"); setShelf(true); }} onPointerDown={(e) => e.stopPropagation()}
                aria-label={`${lensById(lens).name} lens fitted. Change it`}
                className={`t-footnote absolute right-3 top-3 whitespace-nowrap px-3 py-1.5 font-medium ${pill}`}>
                {lensById(lens).name} lens
              </button>
            )}

            {still && !cam.live && (
              <button onClick={() => { tap(); void startCamera(cam.facing); }} onPointerDown={(e) => e.stopPropagation()}
                data-pixi="still-pill" className={`t-footnote absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap px-3.5 py-1.5 font-medium ${pill}`}>
                Photo from your phone · <span className="text-[var(--accent)]">Back to camera</span>
              </button>
            )}

            {/* A closed lens until the camera answers, rather than someone else's photo and a button to press. */}
            <AnimatePresence initial={false}>
              {view === "camera" && !cam.live && !still && !(error || cam.error) && boot === "ready" && (
                <motion.button key="lens-cover" exit={{ opacity: 0, scale: 1.06 }} transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }} onClick={() => { void startCamera(cam.facing); }}
                  aria-label="Start the camera" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0c0a09]">
                  <LensCover />
                  {!cam.starting && <span className="pixi-late text-[0.8125rem] font-medium text-white/80">Tap to start the camera</span>}
                </motion.button>
              )}
            </AnimatePresence>

            {(error || cam.error) && (
              <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-[var(--hw-sheet)] p-3.5 text-center hw-edge" onPointerDown={(e) => e.stopPropagation()}>
                <p className="text-[0.8125rem] leading-snug text-white/85">{error || cam.error}</p>
                <div className="mt-3 flex justify-center gap-2">
                  <button onClick={() => { setError(""); cam.setError(""); void startCamera(cam.facing); }} className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-[0.8125rem] font-semibold text-black">Try again</button>
                  <label className="cursor-pointer rounded-full bg-[var(--hw-chip)] px-4 py-1.5 text-[0.8125rem] font-medium hw-edge">Import a photo<input type="file" accept="image/*" hidden onChange={(e) => importFile(e.target.files?.[0])} /></label>
                </div>
              </div>
            )}

            {view === "camera" && (
              <QuickTray open={quick} onClose={() => setQuick(false)} cams={allCams} camId={camId} onCam={pickLook} baseCam={camDef}
                filmId={filmId} onFilm={setFilmId} favs={favs} intensity={intensity} onIntensity={setIntensity}
                onLayers={() => { setQuick(false); openBuilder(); }} onNew={() => { setQuick(false); openBuilder(); }} />
            )}

            {settings.meter && view === "camera" && <FrameMeter />}
          </div>
        </div>
      </div>

      {view === "camera" && (
        <div className="relative z-20 shrink-0 safe-b">
          {/* A tap or a swipe up on the handle brings up the trick panel. The top bar has the same button for keyboards. */}
          <button aria-hidden tabIndex={-1} onClick={() => { tap(); setTricks(true); }}
            onPointerDown={(e) => { swipeRef.current = e.clientY; }}
            onPointerUp={(e) => { if (swipeRef.current !== null && swipeRef.current - e.clientY > 24) setTricks(true); swipeRef.current = null; }}
            className="mx-auto flex h-6 w-20 touch-none items-center justify-center">
            <span className="h-[5px] w-9 rounded-full bg-white/30" />
          </button>

          <CameraCarousel items={carouselItems} value={camId} onPick={pickLook} />

          <button onClick={() => { tap(); setShelfTab("cams"); setShelf(true); }} className="mx-auto mt-1 flex max-w-[80%] flex-col items-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={camDef.preset.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={fade} className="max-w-full truncate text-[0.9375rem] font-semibold tracking-[-0.01em]">
                {camDef.preset.name}
              </motion.span>
            </AnimatePresence>
            <span className="mt-0.5 max-w-full truncate text-[0.6875rem] text-white/60">
              {camDef.brand} {camDef.model}{film ? ` · ${film.name}` : ""}
            </span>
          </button>

          {modeHint && (
            <div className="flex h-8 items-center justify-center px-6">
            {mode === "portrait" && (
              <label className="flex w-full max-w-[260px] items-center gap-3 text-[0.6875rem] text-white/50">
                <span>Blur</span>
                <input aria-label="Portrait blur" type="range" min={0} max={1} step={0.02} value={portraitBlur} onChange={(e) => setPortraitBlur(+e.target.value)} className="flex-1 accent-[var(--accent)]" />
              </label>
            )}
            {mode === "night" && <p className="text-[0.6875rem] text-white/65">Blends 8 frames. Hold still.</p>}
            {mode === "timelapse" && (
              <div className="flex items-center gap-1.5 text-[0.6875rem] text-white/65">Every
                {TL_INTERVALS.map((n) => <button key={n} disabled={recording} onClick={() => setTlInterval(n)} className={seg(tlInterval === n)}>{n}s</button>)}
              </div>
            )}
            {mode === "booth" && (
              <div className="flex items-center gap-1.5 overflow-x-auto text-[0.6875rem] text-white/65" style={{ scrollbarWidth: "none" }}>
                <span className="shrink-0">4 shots</span>
                {BOOTH_FRAMES.map(([k, l]) => <button key={k} onClick={() => setBoothLayout(k)} className={`${seg(boothLayout === k)} shrink-0`}>{l}</button>)}
              </div>
            )}
            {mode === "pro" && <button onClick={() => setProSheet(true)} className={seg(false)}>Manual controls</button>}
            {mode === "video" && !recording && <button onClick={() => setVproSheet(true)} className={seg(false)}>Video pro · {RES_LABEL[vpro.res]} {vpro.fps}</button>}
            </div>
          )}

          <ModeDial mode={mode} onChange={setMode} disabled={busyCam} />

          <div className="relative z-[27] flex items-center justify-between px-8 pb-2 pt-1.5">
            <div className="flex w-[52px] justify-start">
              <AnimatePresence mode="popLayout" initial={false}>
                {last && dev?.id === last.id ? (
                  // The photo is still developing on its card; it lands here when it is done.
                  <motion.button key="waiting" onClick={() => { tap(); setView("roll"); }} aria-label="Open your roll" className="h-[52px] w-[52px] rounded-[14px] bg-[var(--hw-chip)] hw-edge" />
                ) : last && sealed.has(last.id) ? (
                  <motion.button key="sealed" onClick={() => { tap(); setView("roll"); }} aria-label="Open your roll. The latest shot is sealed on the film roll." className="hw-lcd flex h-[52px] w-[52px] items-center justify-center rounded-[14px] bg-[#16120d] text-[0.5625rem] font-semibold uppercase hw-edge">Sealed</motion.button>
                ) : last ? (
                  <motion.button key={last.id} layoutId={`shot-${last.id}`} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={morph}
                    onClick={() => { tap(); viewShot(last.id); }} aria-label="Open your roll" className="h-[52px] w-[52px] overflow-hidden rounded-[14px] border-2 border-white/85">
                    {last.kind === "photo" ? <img src={last.url} alt="" className="h-full w-full object-cover" /> : <video src={last.url} muted className="h-full w-full object-cover" />}
                  </motion.button>
                ) : (
                  <motion.span key="empty" exit={{ opacity: 0 }} className="h-[52px] w-[52px] rounded-[14px] bg-[var(--hw-chip)] hw-edge" />
                )}
              </AnimatePresence>
            </div>
            <Shutter video={isVideoMode} recording={recording} busy={!!busy} onPress={onShutter} />
            <div className="flex w-[52px] justify-end">
              <motion.button whileTap={{ scale: 0.9 }} animate={{ rotateY: flipSide * 180 }} transition={{ type: "spring", stiffness: 260, damping: 22 }}
                style={{ transformPerspective: 400 }}
                onClick={() => { tap(); void turnCamera(); }}
                aria-label="Switch camera" className={`${knob()} h-[52px] w-[52px]`}>
                <I n="flip" className="h-[22px] w-[22px]" />
              </motion.button>
            </div>
          </div>

          <TrickPanel open={tricks} onClose={() => setTricks(false)}
            tricks={[
              { id: "flash", label: "Flash", icon: "bolt", on: flashOn, note: flashOn ? "On" : "Off", act: () => setFlashOn(!flashOn) },
              { id: "timer", label: "Timer", icon: "timer", on: timerSec > 0, note: timerSec > 0 ? `${timerSec}s` : "Off", act: () => cycle(TIMERS, timerSec, setTimerSec) },
              { id: "aspect", label: "Aspect", icon: "ratio", on: aspectId !== "look", note: aspectId === "look" ? "Auto" : aspectLabel, act: () => cycle(ASPECTS.map((a) => a.id), aspectId, setAspectId), disabled: recording },
              { id: "grid", label: "Grid", icon: "grid", on: gridId !== "off", note: gridId === "off" ? "Off" : GRIDS.find((g) => g.id === gridId)!.label.replace("Grid ", ""), act: () => cycle(GRIDS.map((g) => g.id), gridId, setGridId) },
              { id: "level", label: "Level", icon: "level", on: settings.level, note: settings.level ? "On" : "Off", act: () => setSettings({ ...settings, level: !settings.level }) },
            ]}
            lenses={cam.live && cam.lenses.length > 1 ? { items: cam.lenses, value: cam.lensId, onPick: (id) => void cam.useLens(id) } : undefined}
            zoom={zoom} onZoom={cam.live ? setZoom : undefined}
            intensity={intensity} onIntensity={setIntensity}
            links={[
              { label: "Quick looks", icon: "looks", act: () => { setTricks(false); setQuick(true); } },
              { label: "Film", icon: "film", act: () => { setTricks(false); setShelfTab("film"); setShelf(true); } },
              { label: "Style", icon: "wand", act: () => { setTricks(false); setShelfTab("style"); setShelf(true); } },
              { label: "Lens", icon: "camera", act: () => { setTricks(false); setShelfTab("lens"); setShelf(true); } },
            ]}
            extra={<>
              {cam.backCount === 1 && cam.facing === "environment" && !still && !busyCam && <SystemCamera onPhoto={(f) => { setTricks(false); void importFile(f); }} />}
              <label className={`${chip(false)} flex cursor-pointer items-center gap-1.5`}>
                <I n="image" className="h-[15px] w-[15px]" />Import a photo
                <input type="file" accept="image/*" hidden onChange={(e) => { setTricks(false); void importFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </>} />
        </div>
      )}

      {view !== "camera" && (
        <div ref={pageRef} onScroll={(e) => { scrolls.current[view] = e.currentTarget.scrollTop; }} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
          <ErrorBoundary onReset={() => setView("home")}>
            {/* The new screen is there on the first frame and slides the last few pixels into place. Nothing waits for the old one to leave. */}
            <motion.div key={view} initial={{ opacity: 0, x: dir * 26 }} animate={{ opacity: 1, x: 0 }} transition={arrive} className="min-h-full h-full">
              {view === "home" && (
                <Home shots={shots} onPick={openMode} onOpenRoll={() => setView("roll")}
                  onOpenShot={(s) => viewShot(s.id)} onSettings={() => setView("settings")} onContinue={() => setView("build")} onContinueEdit={setEditFor} />
              )}
              {view === "carousels" && (
                <CarouselPicker photo={shots.find((x) => x.kind === "photo")?.blob} onBack={() => setView("home")}
                  onPick={(id) => { setBuildStart({ tpl: id }); setView("build"); }}
                  onScroll={() => { setBuildStart({ scroll: true }); setView("build"); }} />
              )}
              {view === "edit" && (
                <EditPicker shots={shots} onPick={setEditFor} onImport={(f) => { void importToEdit(f); }} onBack={() => setView("home")} />
              )}
              {view === "looks" && (
                <Gallery items={galleryItems} selectedId={camId} favs={favs} recentIds={recentIds}
                  onPick={(id) => { setCamId(id); setView("camera"); }}
                  onFav={(id) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))}
                  onEdit={settings.advanced ? (id) => openBuilder(id) : undefined} onNew={settings.advanced ? () => openBuilder() : undefined} onShare={() => setView("share")} onSettings={() => setView("settings")} onLearn={() => setView("learn")}
                  onProfile={() => setView("profile")} avatar={profile.avatar} />
              )}
              {view === "builder" && dr.draft && (
                <Builder draft={dr.draft} saved={myLooks.some((l) => l.id === dr.draft!.id)} templates={PRESETS}
                  commit={dr.commit} undo={dr.undo} redo={dr.redo} canUndo={dr.canUndo} canRedo={dr.canRedo}
                  onCompare={setCompare} onSave={saveDraft} onDelete={deleteDraft} onShare={() => { saveDraft(false); setView("share"); }} />
              )}
              {view === "roll" && (
                <Roll shots={shots} openId={openShot} onOpened={clearOpenShot} backedUp={isBackedUp} backupTick={backupTick} trash={trash} onShare={share} onSave={saveShot} onDelete={deleteShots}
                  onCamera={() => setView("camera")} onImport={(f) => { void importPhotos(f); }}
                  onMakeStrip={(ids) => { setStripSeed(ids); setView("build"); }}
                  onRestore={restoreShot}
                  onDrop={async (id) => { await trashDrop(id); setTrash(await trashAll()); }}
                  onEmptyBin={async () => { await trashEmpty(); setTrash([]); say("Bin emptied"); }}
                  onClip={clipOk ? clipShot : undefined} onRestyle={setRestyleFor} onEdit={setEditFor} onBlend={blendShots} sealed={sealed} rollCount={activeRoll ? { n: activeRoll.n, size: ROLL_SIZE } : null} onDevelop={developNow} onLike={likeShot} onExportPages={exportPages} onSharePages={sharePages} />
              )}
              {view === "build" && (
                <BuildStudio roll={shots} looks={galleryItems} recentLookIds={recentIds} settings={settings}
                  setPair={(on: boolean) => setSettings({ ...settings, stripPair: on })} setSign={(on: boolean) => setSettings({ ...settings, sign: on })}
                  handle={profile.handle} onOpenProfile={() => setView("profile")} seed={stripSeed}
                  onOpenCamera={() => setView("camera")} onImportPhotos={importPhotos}
                  onExport={exportPages} onShare={sharePages} start={buildStart} onStarted={() => setBuildStart(null)} />
              )}
              {view === "learn" && (
                <Learn onClose={() => setView("looks")} onGo={(d) => {
                  // Each card lands on the screen it describes, with the right drawer already open.
                  if (d === "camera") setView("camera");
                  else if (d === "shelf") { setView("camera"); setShelfTab("cams"); setShelf(true); }
                  else if (d === "lens") { setView("camera"); setShelfTab("lens"); setShelf(true); }
                  else if (d === "looks") setView("looks");
                  else if (d === "roll") setView("roll");
                  else if (d === "build" || d === "frames" || d === "prints") setView("build");
                  else if (d === "profile") setView("profile");
                  else setView("settings");
                }} />
              )}
              {view === "settings" && (
                <SettingsScreen settings={settings} setSettings={setSettings} onClose={() => setView(beforeSettings.current)}
                  onCleared={() => { shots.forEach((s2) => URL.revokeObjectURL(s2.url)); setShots([]); setTrash([]); say("Roll emptied"); }}
                  onRestored={() => { loadRoll(); setMyLooks(loadLooks()); setFavs(loadFavs()); }} say={say} backCount={cam.backCount} roll={shots} />
              )}
              {view === "profile" && (
                <ProfileScreen profile={profile} setProfile={setProfile} shots={shots} looks={profileLooks} myLooks={myLooks} isBuiltin={isBuiltin}
                  onShareImage={async (b) => { const r = await shareFiles([b], `pixi-profile-${Date.now()}`, "jpg"); if (!r.ok) say(r.reason); }}
                  onKeepImage={async (b) => { await addShot(b, "photo", "jpg", { develop: false, autoSave: false, quiet: true }); say("Card added to your roll"); }}
                  onImportPhotos={importPhotos} onOpenCamera={() => setView("camera")} onClose={() => setView("looks")} say={say} />
              )}
              {view === "share" && (
                <ShareSheet looks={myLooks} focusId={dr.draft?.id ?? (myLooks.some((l) => l.id === camId) ? camId : undefined)} camLive={cam.live}
                  startCamera={() => startCamera(cam.facing)} getFrame={getFrame} onImport={importLook} onImportProfile={importProfile} shots={shots} onReceiveFile={receiveFile} onClose={() => setView("looks")} />
              )}
            </motion.div>
          </ErrorBoundary>
        </div>
      )}

      <AnimatePresence>
        {dev && view === "camera" && <DevelopCard key={dev.id} id={dev.id} src={dev.url} onDone={endDevelop} />}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div key={toast.k} role="status" initial={{ y: 14, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 8, opacity: 0 }} transition={snappy}
            className={`fixed inset-x-0 ${view === "camera" ? "bottom-[calc(env(safe-area-inset-bottom)+112px)]" : "bottom-[86px]"} z-[70] mx-auto flex w-fit max-w-[88%] items-center gap-2.5 rounded-full bg-[var(--hw-sheet)] py-2 pl-4 pr-2 text-[0.8125rem] font-semibold text-[var(--foreground)] shadow-xl hw-edge`}>
            <span className="min-w-0 break-words">{toast.msg}</span>
            {toast.act
              ? <button onClick={() => { const a = toast.act!; setToast(); a.run(); }} className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1.5 text-[0.75rem] font-semibold text-black">{toast.act.label}</button>
              : <span className="w-2" />}
          </motion.div>
        )}
      </AnimatePresence>

      {view !== "camera" && (
        <Nav view={view} disabled={busyCam}
          onChange={(v) => { if (v === "looks" && view === "builder") return; setView(v); }} />
      )}

      <Sheet open={shelf} onClose={() => setShelf(false)} title="Camera shelf" steady resetKey={shelfTab}>{/* Built only while it is open; the camera screen shouldn't pay for 150 icons nobody is looking at. */ shelf && <>
        <div className="sticky top-0 z-10 bg-[var(--hw-sheet)] px-4 pb-4"><div className="flex rounded-xl bg-white/[0.07] p-[3px]">
          {([["cams", "Cameras"], ["lens", "Lens"], ["film", "Film"], ["style", "Style"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => { tap(); setShelfTab(k); }} className="relative flex-1 rounded-[9px] py-1.5 text-[0.8125rem] font-medium">
              {shelfTab === k && <motion.span layoutId="shelf-seg" className="absolute inset-0 rounded-[9px] bg-white/[0.14]" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.4)" }} transition={smooth} />}
              <span className={`relative ${shelfTab === k ? "text-white" : "text-white/55"}`}>{l}</span>
            </button>
          ))}
        </div></div>

        {shelfTab === "lens" && (
          <div className="space-y-2 px-4 pb-2">
            <p className="pb-1 text-[0.75rem] leading-relaxed text-white/60">
              A lens goes in front of whatever camera you have loaded, so you can shoot any look through any of these.
            </p>
            {LENSES.map((l) => (
              <button key={l.id} onClick={() => { tap(); setLens(l.id); saveLens(l.id); }}
                className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ${l.id === lens ? "bg-white/[0.14] shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-white/[0.05]"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.9375rem] font-semibold">{l.name}</span>
                  <span className="mt-0.5 block text-[0.75rem] text-white/65">{l.hint}</span>
                </span>
                {l.id === lens && <I n="check" className="h-[18px] w-[18px] shrink-0 text-[var(--accent)]" w={2.4} />}
              </button>
            ))}
          </div>
        )}

        {shelfTab === "cams" && (
          <div className="space-y-5">
            <div className="flex gap-4 overflow-x-auto px-4 pb-1">
              {["All", "Best", ...(myLooks.length ? ["My Looks"] : []), ...GROUPS, ...BRANDS].map((b) => (
                <button key={b} onClick={() => setBrand(b)} className={`shrink-0 whitespace-nowrap text-[0.8125rem] font-medium transition-colors ${brand === b ? "text-[var(--accent)]" : "text-white/65"}`}>{b}</button>
              ))}
            </div>
            {rows.map(({ row, items }) => (
              <section key={row}>
                <h3 className="px-4 pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/55">{row}</h3>
                <div className="grid grid-cols-3 gap-2.5 px-4">
                  {items.map((c) => (
                    <button key={c.preset.id} onClick={() => { tap(); pickLook(c.preset.id); setShelf(false); }} className="text-center" title={c.preset.blurb}>
                      <div className={`rounded-2xl bg-white/[0.05] p-2 transition-shadow ${c.preset.id === camId ? "shadow-[inset_0_0_0_1.5px_var(--accent)]" : "hair"}`}>
                        <div className="h-[52px]"><CameraIcon body={c.body} color={c.color} /></div>
                      </div>
                      <div className="mt-1.5 truncate text-[0.75rem] font-medium">{c.preset.name}</div>
                      <div className="truncate text-[0.6875rem] text-white/55">{c.brand} {c.model}</div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {shelfTab === "film" && (
          <div>
            <p className="px-4 pb-2 text-[0.8125rem] text-white/65">Film replaces the camera&apos;s colour and keeps its lens character.</p>
            <FilmCarousel value={filmId} onPick={(f) => setFilmId(f?.id ?? null)} />
          </div>
        )}

        {shelfTab === "style" && (
          <div className="space-y-6">
            <div className="px-4">
              <div className="flex items-baseline justify-between pb-1.5">
                <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/55">Strength</span>
                <span className="text-[0.8125rem] tabular-nums text-white/55">{Math.round(intensity * 100)}%</span>
              </div>
              <input aria-label="Strength" type="range" min={0} max={1} step={0.01} value={intensity} onChange={(e) => setIntensity(+e.target.value)} className="w-full accent-[var(--accent)]" />
            </div>
            {([
              ["Timestamp", STAMPS.map((s) => [s.id, s.label] as const), stamp, (v: string) => setStamp(v)],
              ["Frame", [["auto", "Camera default"], ["none", "None"], ["polaroid", "Polaroid"], ["thin", "Thin"], ["rounded", "Rounded"], ["film", "Film strip"]] as const, frameId, (v: string) => setFrameId(v as typeof frameId)],
              ["Watermark", WATERMARKS.map((w) => [w.id, w.label] as const), wmId, (v: string) => setWmId(v as WatermarkId)],
              ["Screen", [["off", "Off"], ["shoot", "Shooting"], ["play", "Playback"]] as const, lcd, (v: string) => setLcd(v as LcdMode)],
            ] as [string, readonly (readonly [string, string])[], string, (v: string) => void][]).map(([title, opts, cur, set]) => (
              <section key={title}>
                <h3 className="px-4 pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/55">{title}</h3>
                <div className="flex gap-2 overflow-x-auto px-4 pb-1">
                  {opts.map(([id, label]) => <button key={id} onClick={() => { tap(); set(id); }} className={chip(cur === id)}>{label}</button>)}
                </div>
                {title === "Watermark" && wmId === "custom" && (
                  <input value={wmText} onChange={(e) => setWmText(e.target.value)} maxLength={40} placeholder="Your watermark text"
                    className="mx-4 mt-2.5 w-[calc(100%-2rem)] rounded-xl bg-white/[0.07] px-3.5 py-2.5 text-[0.9375rem] outline-none placeholder:text-white/50 focus:ring-2 focus:ring-[var(--accent)]" />
                )}
              </section>
            ))}
            <section>
              <h3 className="px-4 pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/55">Mix with another look</h3>
              <div className="flex gap-2 overflow-x-auto px-4 pb-1">
                <button onClick={() => { tap(); setMixId(null); }} className={chip(!mixId)}>None</button>
                {allCams.filter((c) => c.preset.id !== camId).map((c) => (
                  <button key={c.preset.id} onClick={() => { tap(); setMixId(c.preset.id); }} className={chip(mixId === c.preset.id)}>{c.preset.name}</button>
                ))}
              </div>
              {mixId && (
                <div className="px-4 pt-3">
                  <div className="flex items-baseline justify-between pb-1.5">
                    <span className="text-[0.8125rem] text-white/55">{camDef.preset.name}</span>
                    <span className="text-[0.8125rem] tabular-nums text-white/55">{Math.round(mixAmt * 100)}%</span>
                    <span className="text-[0.8125rem] text-white/55">{mixCam?.preset.name}</span>
                  </div>
                  <input aria-label="Mix amount" type="range" min={0} max={1} step={0.01} value={mixAmt} onChange={(e) => setMixAmt(+e.target.value)} className="w-full accent-[var(--accent)]" />
                </div>
              )}
            </section>
            <section>
              <h3 className="px-4 pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/55">Extra effects</h3>
              <div className="flex gap-2 overflow-x-auto px-4 pb-1">
                {EFFECTS.filter((e) => e.id !== "frame").map((e) => (
                  <button key={e.id} onClick={() => { tap(); setEffects((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n; }); }} className={chip(effects.has(e.id))}>{e.label}</button>
                ))}
              </div>
            </section>
            <div className="px-4">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/[0.07] py-3 text-[0.9375rem] font-medium">
                <I n="image" className="h-[18px] w-[18px]" /> Import a photo
                <input type="file" accept="image/*" hidden onChange={(e) => { void importFile(e.target.files?.[0]); setShelf(false); }} />
              </label>
            </div>
          </div>
        )}
      </>}</Sheet>

      <Sheet open={vproSheet} onClose={() => setVproSheet(false)} title="Video pro">
        <VideoProSheet p={vpro} set={setVpro} caps={cam.proCaps} onAspect={setAspectId} bars={effects.has("scope239")} onBars={(on) => setEffects((prev) => { const n = new Set(prev); if (on) n.add("scope239"); else n.delete("scope239"); return n; })} />
      </Sheet>
      <AnimatePresence>
        {boothShots && (
          <BoothResult key="booth" frames={boothShots} layout={layoutById(boothLayout)} canClip={clipOk} busy={boothBusy}
            onRetake={(i) => { void retakeBooth(i); }} onKeep={() => { void keepBoothStrip(); }} onClip={() => { void keepBoothClip(); }} onDiscard={endBooth} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {editFor && (
          <Editor key={editFor.id} shot={editFor} cameras={allCams} quality={settings.quality} onClose={() => setEditFor(null)}
            onSaveLook={(p) => { const l = presetToLook(p, `${p.name} ${myLooks.length + 1}`); setMyLooks((a) => [l, ...a]); }}
            onSave={async (b) => { await addShot(b, "photo", "jpg", { develop: false, meta: { camera: editFor.camera ?? "Pixi", look: editFor.look ? `${editFor.look}, edited` : "Edited", film: editFor.film } }); setEditFor(null); say("Saved as a new photo"); }} />
        )}
      </AnimatePresence>
      <Restyle shot={restyleFor} cameras={allCams} quality={settings.quality} onClose={() => setRestyleFor(null)}
        onSave={async (r: RestyleResult) => { await addShot(r.blob, "photo", "jpg", { develop: false, orig: r.orig, meta: { camera: r.camera, look: r.look, film: r.film } }); setRestyleFor(null); say("Saved as a new photo"); }} />

      <Sheet open={proSheet} onClose={() => setProSheet(false)} title="Manual controls">
        <div className="space-y-4 px-4">
          <div className="flex gap-2">
            <button className={chip(pro.look)} onClick={() => setPro({ ...pro, look: !pro.look })}>Camera look {pro.look ? "on" : "off"}</button>
            <button className={chip(false)} onClick={() => setPro({ ...PRO_DEFAULT, look: pro.look })}>Reset all</button>
          </div>
          {PRO_CONTROLS.map((c) => (
            <div key={c.key}>
              <div className="flex items-baseline justify-between pb-1">
                <span className="text-[0.8125rem] text-white/70">{c.label}</span>
                <span className="text-[0.8125rem] tabular-nums text-white/65">{pro[c.key].toFixed(2)}</span>
              </div>
              <input aria-label={c.label} type="range" min={c.min} max={c.max} step={c.step} value={pro[c.key]} onChange={(e) => setPro({ ...pro, [c.key]: +e.target.value })} className="w-full accent-[var(--accent)]" />
            </div>
          ))}
        </div>
      </Sheet>
    </main>
  );
}
