"use client";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import { I } from "@/ui/icons";
import { reveal, press, snappy } from "@/ui/motion";
import { track, type Kind } from "./track";

/** Where the signed APK lives. Set on Netlify; without it the app buttons stay hidden. */
export const APK = process.env.NEXT_PUBLIC_PIXI_APK;

/** Counts a page open once per session. Renders nothing. */
export function Track({ kind }: { kind: Kind }) {
  useEffect(() => { track(kind, true); }, [kind]);
  return null;
}

/** True on an Android phone or tablet, the only place the APK can be installed. False until the page is in the browser. */
const noop = () => () => {};
export function useAndroid() {
  return useSyncExternalStore(noop, () => /android/i.test(navigator.userAgent), () => false);
}

/** A link to the APK that counts the click, then lets the download go ahead. */
export function ApkButton({ children, className }: { children: ReactNode; className?: string }) {
  if (!APK) return null;
  return <a href={APK} download onClick={() => track("apk_click")} className={className}>{children}</a>;
}

/** A QR code that opens this site on a phone, where the Android button shows up. */
function SiteQr({ size = 132 }: { size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    void QRCode.toDataURL(`${location.origin}/`, { margin: 1, width: size * 2, color: { dark: "#0b0a09", light: "#ffffff" } }).then(setSrc).catch(() => {});
  }, [size]);
  // eslint-disable-next-line @next/next/no-img-element -- a data url
  return src ? <img src={src} alt="QR code that opens Pixi on your phone" width={size} height={size} className="rounded-xl" /> : <div style={{ width: size, height: size }} className="rounded-xl bg-white/10" />;
}

/** The big "get the app" block. Android visitors get the button; everyone else gets a QR code to scan with their phone. */
export function ApkSection() {
  const android = useAndroid();
  if (!APK) return null;
  return (
    <section id="get" className="mx-auto max-w-6xl scroll-mt-10 px-6 py-20">
      <motion.div initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={reveal}
        className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(135deg,#ffc247,#ff7a3d_60%,#e5484d)] px-7 py-12 text-[#1a1208] md:px-14 md:py-16">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/25 blur-3xl" />
        <div className="relative grid items-center gap-10 md:grid-cols-[1.2fr_.8fr]">
          <div>
            <div className="lcd text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-[#1a1208]/60">Android app</div>
            <h2 className="mt-3 max-w-[16ch] text-[clamp(1.9rem,4.4vw,3rem)] font-bold leading-[1.02] tracking-[-0.03em]">Faster, offline, and it lives on your home screen.</h2>
            <p className="mt-4 max-w-[30rem] text-[1.0625rem] leading-[1.5] text-[#1a1208]/75">The app is the full camera: live looks at your screen&rsquo;s refresh rate, every lens your phone exposes, and a roll that stays on the phone.</p>
            {android ? (
              <ApkButton className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#1a1208] px-8 py-4 text-[1.0625rem] font-semibold text-white transition-transform active:scale-95"><I n="save" className="h-5 w-5" /> Download for Android</ApkButton>
            ) : (
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <ApkButton className="inline-flex items-center gap-2 rounded-full bg-[#1a1208] px-8 py-4 text-[1.0625rem] font-semibold text-white transition-transform active:scale-95"><I n="save" className="h-5 w-5" /> Download the APK</ApkButton>
                <span className="text-[0.875rem] text-[#1a1208]/65">or scan this with your phone</span>
              </div>
            )}
            <p className="mt-4 text-[0.8125rem] text-[#1a1208]/60">Android will ask you to allow installs from your browser the first time. The file is signed and the code is open.</p>
          </div>
          {!android && <div className="flex justify-center md:justify-end"><div className="rounded-3xl bg-white p-3 shadow-xl"><SiteQr /></div></div>}
        </div>
      </motion.div>
    </section>
  );
}

/** A thin bar at the bottom of the screen for Android visitors, once they have scrolled a little. Dismissible for the session. */
export function ApkBar({ after = 480 }: { after?: number }) {
  const android = useAndroid();
  const [shown, setShown] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const dismissed = () => { try { return !!sessionStorage.getItem("pixi:apkbar"); } catch { return false; } };
    const f = () => setShown(window.scrollY > after && !dismissed());
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, [after]);
  if (!APK || !android) return null;
  return (
    <AnimatePresence>
      {shown && !gone && (
        <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={reveal}
          className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-2xl bg-[#1c1a17]/95 p-3 pl-4 shadow-[0_8px_40px_rgba(0,0,0,.5)] backdrop-blur safe-b">
          <div className="min-w-0 flex-1"><p className="truncate text-[0.9375rem] font-semibold">Get the Pixi app</p><p className="truncate text-[0.75rem] text-white/50">Faster, offline, on your home screen</p></div>
          <ApkButton className="shrink-0 rounded-full bg-white px-5 py-2.5 text-[0.9375rem] font-semibold text-black">Download</ApkButton>
          <motion.button whileTap={press} transition={snappy} aria-label="Dismiss" onClick={() => { setGone(true); try { sessionStorage.setItem("pixi:apkbar", "1"); } catch { /* fine */ } }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"><I n="close" className="h-4 w-4" /></motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
