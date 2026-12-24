import type { Metadata } from "next";
import { BackLink } from "@/ui/BackLink";

export const metadata: Metadata = { title: "Pixi privacy policy", description: "The Android and iPhone apps collect nothing and never upload your photos. The website keeps anonymous daily counts. The browser version uploads photos only if you turn on Cloud backup." };

/**
 * The whole policy. The Android and iPhone apps have no server, no account and no analytics. The website keeps anonymous daily counts
 * (src/landing/track.ts), and the browser version can upload photos to a cloud vault, but only when someone turns it on
 * (src/landing/vault.ts). Keep this page in step with those two files.
 */
export default function Privacy() {
  return (
    <main className="mx-auto min-h-dvh max-w-md select-text overflow-y-auto bg-black px-6 pb-16 pt-14 text-white" style={{ userSelect: "text" }}>
      <BackLink className="t-subhead text-[var(--accent)]">‹ Back to Pixi</BackLink>
      <h1 className="t-large mt-6">Privacy</h1>
      <p className="t-body mt-4 text-white/70">The Pixi Android and iPhone apps collect nothing, and your photos never leave your phone unless you share them yourself. The website keeps anonymous daily counts. In the browser version, photos are uploaded only if you turn on Cloud backup.</p>

      <h2 className="t-title3 mt-10">What Pixi stores</h2>
      <p className="t-body mt-2 text-white/70">Your photos, videos, saved looks and settings are kept in the app&rsquo;s own storage on your device. Deleting the app deletes them. A backup is made only when you ask for one, and it goes where you choose.</p>

      <h2 className="t-title3 mt-8">What the Android and iPhone apps send</h2>
      <p className="t-body mt-2 text-white/70">Nothing. The app has no server, no account, no advertising and no analytics, and it never uploads a photo. Nearby sharing sends photos directly between two phones on the same local network, only when both people start it.</p>

      <h2 className="t-title3 mt-8">This website</h2>
      <p className="t-body mt-2 text-white/70">The website you download Pixi from adds one to a daily total when someone opens the page, opens the web camera or carousel maker, or taps the Android download. Those counts are all it keeps about visits: a number per day. No cookies, no account, no IP address, no device identifier, and never a photo. By default the browser version of Pixi keeps your photos in your browser and uploads nothing. The one exception is Cloud backup, below, which is off until you turn it on.</p>

      <h2 className="t-title3 mt-8">Optional cloud backup (browser version only)</h2>
      <p className="t-body mt-2 text-white/70">If you turn on Cloud backup in the browser version, copies of your photos are uploaded and saved in a private vault on our cloud storage. There is no account and no email: your browser makes a random vault code, and the code is the only key. We store a one-way hash of it, never the code itself, so we cannot recover a lost code or tell whose vault is whose. A vault holds up to 60 photos or 40 MB. Delete the vault in Settings and everything in it is removed. The Android and iPhone apps never upload anything and have no cloud backup.</p>

      <h2 className="t-title3 mt-8">Permissions</h2>
      <ul className="t-body mt-2 list-disc space-y-1.5 pl-5 text-white/70">
        <li><b className="font-semibold text-white">Camera</b> for the viewfinder.</li>
        <li><b className="font-semibold text-white">Microphone</b> only while you record a video.</li>
        <li><b className="font-semibold text-white">Photos and storage</b> only to save a photo to your gallery when you ask.</li>
        <li><b className="font-semibold text-white">Vibration</b> for tap feedback.</li>
      </ul>

      <h2 className="t-title3 mt-8">Children</h2>
      <p className="t-body mt-2 text-white/70">Pixi never asks anyone, including children, for a name, email address or other personal details. Photos are uploaded only if someone turns on Cloud backup in the browser version.</p>

      <h2 className="t-title3 mt-8">Contact</h2>
      <p className="t-body mt-2 text-white/70">Questions: open an issue at github.com/atreyakamat/pixi.</p>

      <p className="t-footnote mt-10 text-white/40">Last updated 19 December 2026.</p>
    </main>
  );
}
