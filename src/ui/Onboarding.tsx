"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PixiMark } from "./Logo";
import { I } from "./icons";
import { press, reveal, snappy, tap } from "./motion";
import { canPickFolder, pickFolder } from "./saveTarget";
import { isNative } from "./native";
import { requestLocation } from "./permissions";
import { askNotify, canSchedule } from "./notify";
import { applyLook } from "./applyLook";
import { samplePhoto } from "./samplePhoto";
import { withFilm } from "./cameras";
import { FILMS } from "@/presets/films";

type Ask = "idle" | "asking" | "denied" | "done";

/** Kept so the app does not have to know which platform offers a folder. */
export const onboardingHasFolderStep = () => canPickFolder() && isNative();

/**
 * Three screens (four on Android): the promise, the showcase, then every permission on one screen, and on
 * Android where files go. "Allow all" asks camera, microphone and location one after another; each row can
 * also be asked or skipped on its own. Every ask says what it is for, and a refused permission costs one
 * feature, never the app.
 */
// The browser version has opt-in Cloud backup; the Android app has no way to upload at all. Each says what is true for it.
const CAMERA_NOTE = process.env.NEXT_PUBLIC_PIXI_TARGET === "web"
  ? "For the viewfinder. Nothing is uploaded unless you turn on Cloud backup."
  : "For the viewfinder. Nothing it sees leaves the phone.";

type PermKey = "cam" | "mic" | "loc" | "notif";
const PERMS: { key: PermKey; icon: "camera" | "mic" | "pin" | "bell"; title: string; note: string; off: string }[] = [
  { key: "cam", icon: "camera", title: "Camera", note: CAMERA_NOTE, off: "Blocked. Allow Camera in your phone's Settings, Apps, Pixi, Permissions." },
  { key: "mic", icon: "mic", title: "Microphone", note: "Sound in videos, only while you record.", off: "Off. Videos record silent." },
  { key: "loc", icon: "pin", title: "Location", note: "Tags each shot with roughly where it was taken. Never sent anywhere.", off: "Off. Shots won't carry a place." },
  { key: "notif", icon: "bell", title: "Notifications", note: "When a film roll is back from the lab, or a long save finishes.", off: "Off. Pixi won't send any." },
];
/** Notifications are only asked for where Pixi can schedule them: the Android app. */
const permsHere = () => PERMS.filter((p) => p.key !== "notif" || canSchedule());

const MEDIA: Record<"cam" | "mic", MediaStreamConstraints> = { cam: { video: true }, mic: { audio: true } };

const ASK: Record<PermKey, () => Promise<boolean>> = {
  cam: () => askMedia(MEDIA.cam), mic: () => askMedia(MEDIA.mic), loc: requestLocation, notif: askNotify,
};

async function askMedia(constraints: MediaStreamConstraints): Promise<boolean> {
  try {
    const st = await navigator.mediaDevices.getUserMedia(constraints);
    st.getTracks().forEach((t) => t.stop());
    return true;
  } catch { return false; }
}

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const [i, setI] = useState(0);
  const [perm, setPerm] = useState<Record<PermKey, Ask>>({ cam: "idle", mic: "idle", loc: "idle", notif: "idle" });
  const [rows] = useState(permsHere);
  const [asking, setAsking] = useState(false);
  const [folder, setFolder] = useState<Ask>("idle");
  const [folderName, setFolderName] = useState("");

  const next = () => { tap(); setI((n) => n + 1); };
  const set = (k: PermKey, v: Ask) => setPerm((p) => ({ ...p, [k]: v }));

  const askOne = async (k: PermKey) => {
    set(k, "asking");
    const ok = await ASK[k]();
    set(k, ok ? "done" : "denied");
    return ok;
  };

  const allowAll = async () => {
    tap(); setAsking(true);
    for (const p of rows) if (perm[p.key] !== "done") await askOne(p.key);
    setAsking(false);
  };

  const choose = async () => {
    tap(); setFolder("asking");
    try {
      const t = await pickFolder();
      if (t) { setFolderName(t.label); setFolder("done"); }
      else setFolder("idle");
    } catch { setFolder("denied"); }
  };

  // The folder step is Android-only; elsewhere the gallery is the only destination there is.
  const hasFolder = onboardingHasFolderStep();
  const steps = hasFolder ? 4 : 3;
  const done = () => { tap(); onFinish(); };
  const answered = rows.every((p) => perm[p.key] === "done" || perm[p.key] === "denied");
  const afterPerms = () => { tap(); if (hasFolder) setI(3); else onFinish(); };

  return (
    <motion.div className="fixed inset-0 z-[90] flex flex-col bg-black safe-t safe-b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="flex justify-center gap-1.5 pt-4" aria-hidden>
        {Array.from({ length: steps }, (_, n) => (
          <span key={n} className={`h-1 w-7 rounded-full transition-colors ${n <= i ? "bg-white/70" : "bg-white/15"}`} />
        ))}
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-6">
        <AnimatePresence mode="wait" initial={false}>
          {i === 0 && (
            <Screen key="promise">
              <PixiMark size={88} />
              <h1 className="t-large mt-10">Free. On-device.<br />No account.</h1>
              <p className="t-body mt-4 max-w-[18rem] text-white/50">A retro camera that develops every shot like an instant print. {process.env.NEXT_PUBLIC_PIXI_TARGET === "web" ? "Your photos stay in this browser unless you turn on Cloud backup." : "Your photos never leave the phone."}</p>
            </Screen>
          )}

          {i === 1 && (
            <Screen key="showcase">
              <h1 className="t-title1">One photo, many films</h1>
              <Showcase />
              <p className="t-body mt-4 max-w-[18rem] text-white/50">Every look behaves like real film: grain, halation, faded blacks. Next, the permissions Pixi uses, all on one screen.</p>
            </Screen>
          )}

          {i === 2 && (
            <Screen key="perms">
              <h1 className="t-title1">What Pixi uses</h1>
              <p className="t-body mt-2 max-w-[19rem] text-white/50">Allow them now so nothing interrupts you later. Skip any of them and only that feature is off.</p>
              <ul className="mt-6 w-full max-w-sm space-y-2 text-left">
                {rows.map((p, n) => {
                  const st = perm[p.key];
                  return (
                    <motion.li key={p.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...reveal, delay: 0.05 * n }}>
                      <button onClick={() => { tap(); if (st !== "done" && !asking) void askOne(p.key); }} disabled={asking || st === "asking"}
                        aria-label={`${p.title}: ${STATE_WORD[st]}`}
                        className="flex w-full items-center gap-3 rounded-2xl bg-[var(--hw-chip)] px-4 py-3.5 hw-edge">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.07]"><I n={p.icon} className="h-5 w-5" w={1.7} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.9375rem] font-semibold">{p.title}</span>
                          <span className="block text-[0.75rem] leading-snug text-white/50">{st === "denied" ? p.off : p.note}</span>
                        </span>
                        <StateDot st={st} />
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
            </Screen>
          )}

          {i === 3 && (
            <Screen key="save" icon="save">
              <h1 className="t-title1 mt-10">Where photos go</h1>
              <p className="t-body mt-4 max-w-[18rem] text-white/50">
                {folder === "done"
                  ? `Saved to ${folderName}. You can change this any time in Settings.`
                  : folder === "denied"
                    ? "That folder couldn't be used. Pixi will save to your gallery instead."
                    : "Every shot is saved automatically. Pick a folder and Pixi saves there; otherwise photos go to a Pixi album in your gallery."}
              </p>
            </Screen>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-col items-center gap-3 px-6 pb-8">
        {(i === 0 || i === 1) && <Primary onClick={next}>Continue</Primary>}

        {i === 2 && (
          answered
            ? <Primary onClick={afterPerms}>Continue</Primary>
            : (
              <>
                <Primary onClick={allowAll} disabled={asking}>{asking ? "Asking…" : "Allow all"}</Primary>
                <Skip onClick={afterPerms}>Not now</Skip>
              </>
            )
        )}

        {i === 3 && (
          <>
            {folder === "done"
              ? <Primary onClick={done}>Start shooting</Primary>
              : <Primary onClick={choose} disabled={folder === "asking"}>Choose a folder</Primary>}
            {folder !== "done" && <Skip onClick={done}>Use my gallery</Skip>}
          </>
        )}
      </div>
    </motion.div>
  );
}

const STATE_WORD: Record<Ask, string> = { done: "allowed", denied: "off", asking: "asking", idle: "not asked yet" };

/** The tick, the pulse or the cross at the end of a permission row. */
function StateDot({ st }: { st: Ask }) {
  if (st === "done") return <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-black"><I n="check" className="h-4 w-4" w={2.4} /></span>;
  if (st === "asking") return <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10"><span className="h-2 w-2 animate-pulse rounded-full bg-white/70" /></span>;
  return <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full hw-edge">{st === "denied" && <I n="close" className="h-3.5 w-3.5 text-white/60" w={2} />}</span>;
}

const SHOWCASE: { label: string; film: string | null }[] = [
  { label: "Original", film: null }, { label: "Gold 200", film: "fs-gold-200" }, { label: "Mono 400", film: "fs-bw-400" }, { label: "Tungsten 800T", film: "fs-tungsten-800" },
];

/** The sample photo through a few films, rendered here on the phone, so the value is visible before any permission is asked. */
function Showcase() {
  return (
    <div className="mt-6 grid grid-cols-2 gap-2.5" role="group" aria-label="Sample photo in four film looks">
      {SHOWCASE.map((t) => <ShowTile key={t.label} {...t} />)}
    </div>
  );
}
function ShowTile({ label, film }: { label: string; film: string | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dead = false;
    void (async () => {
      const src = await samplePhoto(480, 640);
      const blob = await new Promise<Blob | null>((r) => src.toBlob(r, "image/jpeg", 0.9));
      if (!blob || dead) return;
      const f = FILMS.find((x) => x.id === film) ?? null;
      const bmp = await applyLook(blob, f ? withFilm({ id: "ob", name: "ob", family: "ob", blurb: "", layers: [] }, f) : null, 360);
      if (dead || !cv.current) { bmp.close?.(); return; }
      cv.current.width = bmp.width; cv.current.height = bmp.height;
      cv.current.getContext("2d")!.drawImage(bmp, 0, 0); bmp.close?.();
    })().catch(() => {});
    return () => { dead = true; };
  }, [film]);
  return (
    <figure className="m-0 w-[132px]">
      <canvas ref={cv} role="img" aria-label={label} className="aspect-[3/4] w-full rounded-2xl bg-white/[0.06] object-cover" />
      <figcaption className="pt-1.5 text-[0.75rem] text-white/55">{label}</figcaption>
    </figure>
  );
}

function Screen({ children, icon }: { children: React.ReactNode; icon?: "camera" | "mic" | "save" | "pin" }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={reveal} className="flex flex-col items-center text-center">
      {icon && (
        <div className="flex h-[88px] w-[88px] items-center justify-center rounded-[26px] bg-white/[0.07]">
          <I n={icon} className="h-11 w-11" w={1.5} />
        </div>
      )}
      {children}
    </motion.div>
  );
}

function Primary({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <motion.button whileTap={press} transition={snappy} disabled={disabled} onClick={onClick}
      className="t-headline w-full max-w-xs rounded-2xl bg-white py-4 text-black disabled:opacity-60">
      {children}
    </motion.button>
  );
}

function Skip({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button onClick={() => { tap(); onClick(); }} className="t-subhead py-2 text-white/65">{children}</button>;
}
