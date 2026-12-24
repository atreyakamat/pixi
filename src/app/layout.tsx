import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MotionConfig } from "framer-motion";
import { Offline } from "@/ui/Offline";

export const metadata: Metadata = {
  title: "Pixi",
  description: "Retro camera looks, free and on-device.",
  manifest: "/manifest.webmanifest",
};

// The iPhone app draws edge to edge, so the safe-area insets must be switched on. Other builds keep the default.
export const viewport: Viewport = process.env.PIXI_PLATFORM === "ios" ? { viewportFit: "cover" } : {};

/**
 * Pixi runs from local files and talks to no server. The policy says so: nothing loads from the
 * network, no frames, no plugins. Next's static export inlines its bootstrap scripts, so inline
 * script and style stay allowed; blob and data URLs carry photos and QR codes.
 */
// The studio build (NEXT_PUBLIC_PIXI_STUDIO=1) may send photos to its studio site and
// to the storage that holds them. The public build keeps connect-src to itself.
const STUDIO_HOSTS = process.env.NEXT_PUBLIC_PIXI_STUDIO === "1" ? `${(process.env.NEXT_PUBLIC_STUDIO_SITE ?? "").trim().replace(/\/+$/, "")} https://*.supabase.co` : "";
// The web build may reach its anonymous visit counter, and only that one host. The Android build never does.
const STATS_HOST = (() => {
  if (process.env.PIXI_TARGET !== "web" || !process.env.NEXT_PUBLIC_PIXI_STATS_URL) return "";
  try { return new URL(process.env.NEXT_PUBLIC_PIXI_STATS_URL).origin; } catch { return ""; }
})();
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self' blob: data: ${STUDIO_HOSTS} ${STATS_HOST}`.replace(/ +/g, " ").trim(),
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Every framer-motion animation in the app honours the system reduce-motion setting. */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
        <Offline />
      </body>
    </html>
  );
}
