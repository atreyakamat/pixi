<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project context (hand-written, kept current — read this whether you're Claude Code, Antigravity, OpenCode, Cursor, or anything else)

**What this is:** Pixi, a retro/CCD-style camera app (NOMO CAM / ProCCD-inspired). A single Next.js
codebase builds two different targets from one `PIXI_TARGET` env var:
- `PIXI_TARGET=app` → the camera app itself, wrapped in Capacitor for Android (`android/`).
- `PIXI_TARGET=web` → the public marketing site + a browser-playable version of the app, deployed to
  Netlify as `pixicam` (live at pixicam.netlify.app). Landing page source is `src/landing/`.

Both targets are a Next.js **static export** (`out/`) — there is no server/API route anywhere, by
design: no account. The Android app uploads nothing and nothing leaves the phone. The web build talks to
one Supabase project through RPCs only: anonymous daily counters (`src/landing/track.ts`) and the opt-in
cloud backup vault (`src/landing/vault.ts`), both off unless the `NEXT_PUBLIC_PIXI_STATS_*` env vars are set.
Any wording about privacy must stay true for both targets (see `src/app/privacy/page.tsx`). Don't add a
new network call without discussing it first.

**iPhone:** `.github/workflows/ios.yml` generates the Capacitor iOS project on a macOS runner (`ios/` is not in git)
and builds an unsigned .ipa; native tweaks go in `scripts/ios/setup.sh`. See `docs/IOS.md`. macOS file names ignore
case, so never add two files that differ only in capital letters.

**Where things live:**
- `src/engine/` — the WebGL2 render pipeline: shaders per "layer" (grain, chromatic aberration, vignette,
  etc.) in `layerDefs.ts`, composited per film/look preset. This is the actual image-processing core.
- `src/ui/useCamera.ts` — camera acquisition (getUserMedia), facing/lens switching, torch. Recently
  hardened (see "Recent work" below) because facingMode `ideal` constraints let some Android WebViews
  silently hand back the wrong camera.
- `src/ui/rollStore.ts` — IndexedDB-backed photo roll storage (`RollItem`), plus zip backup/restore
  (`backup.ts`, via `fflate`).
- `src/shell/PixiApp.tsx` — the main app shell: capture pipeline, shot state, the adaptive-quality
  render loop that drives the live viewfinder preview.
- `src/ui/Roll.tsx` — the roll grid + full-screen photo viewer (like/heart, swipe-down details panel).
- `src/ui/Onboarding.tsx`, `src/ui/Settings.tsx`, `src/ui/permissions.ts` — permission asks (camera,
  mic, location) and their Settings-screen counterparts. Location is coarse-only, used only to tag a
  shot with roughly where it was taken; nothing is sent anywhere.
- `src/landing/` — the marketing site (Landing.tsx, LiveDemo.tsx — a real in-browser engine demo,
  Showcase.tsx, CarouselMaker.tsx, ProfileView.tsx).

**Testing pattern — there is no unit test framework here.** Verification is:
1. `npm run check` (`tsc --noEmit && eslint src`) — must be 0 errors before anything ships.
2. Build both targets (`PIXI_TARGET=app npm run build`, `PIXI_TARGET=web npm run build`) — each
   overwrites `out/`, so **rebuild the app target last** if you need `out/` left in app-shape (e.g.
   before a Capacitor sync/APK build).
3. `scripts/*.mjs` — Puppeteer-driven end-to-end smoke tests against a local static server
   (`python3 -m http.server 3111` for the app build, `3112` for web), using
   `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream` for camera. Key ones:
   `e2e-polish.mjs` (general cross-cutting flow), `lens-check.mjs` (shader/render regression — checks
   for dark/flat corners across many film looks), `e2e-landing.mjs` (marketing site). Puppeteer's fake
   camera device does **not** simulate multiple physical lenses or facingMode mismatches, so camera
   hardware bugs ultimately need a real phone — say so explicitly rather than claiming full coverage.
4. For visual changes, a small throwaway screenshot script (see git history for the pattern) beats
   guessing — render it, read the PNG back, confirm it actually looks right before shipping.

**Release process:**
- Android release signing: `android/app/build.gradle` reads `android/keystore.properties`
  (git-ignored) pointing at `android/app/pixi-release.jks` (also git-ignored). Both exist on the
  user's machine, not in this repo — if they're missing, ask the user rather than regenerating (a new
  keystore can't sign updates to an app already installed under the old one).
- `cd android && ./gradlew assembleRelease -PpixiVersionCode=N -PpixiVersionName=X.Y.Z` after
  `PIXI_TARGET=app npm run build && npx cap sync android`.
- Signed releases are built in GitHub Actions by `.github/workflows/release-apk.yml` (push a `v*` tag, or
  run it by hand). It reads the keystore from four repo secrets: `ANDROID_KEYSTORE_BASE64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Only the user adds these;
  never create, guess or commit a key. A tag push publishes a GitHub Release with `pixi-<version>.apk`
  and a fixed-name copy `pixi.apk`.
- The landing page's "Get the Android app" button is gated behind `NEXT_PUBLIC_PIXI_APK` (empty =
  hidden). It's set on Netlify to `/downloads/pixi.apk`. Until the first GitHub Release exists, the
  last APK stays in `public/downloads/pixi.apk` and is served from there. `netlify.toml` has a
  non-forced redirect to `github.com/atreyakamat/pixi/releases/latest/download/pixi.apk`, which takes
  over once that file is deleted. Delete it only after a release with `pixi.apk` is published.
  **Never commit a new APK to git.**
- GitHub PR/release creation: `gh pr create` and `gh release create` can be blocked by this
  environment's auto-approval classifier (destructive/unwanted-action heuristic). The REST fallback
  (`gh api repos/OWNER/REPO/pulls -f title=... -f head=... -f base=... -f draft=true -f body=...`)
  works for PRs. The same classifier blocks release creation outright with no REST workaround found
  yet — if you hit this, stop and tell the user rather than trying to route around it. Releases are
  published by the Release APK workflow on a tag push instead, so an agent never needs to create one.
- Netlify site id for `pixicam`: `fcdf35ef-5456-473c-bcab-bac54f7594f4` (useful for the Netlify MCP
  tools — env vars, deploy status — without re-searching for it).

**Recent work (read git log for full detail, this is just the map):**
- PR #16 (merged): camera flip was requesting facingMode as `ideal`, which some Android WebViews
  honor only loosely and can silently ignore, returning whatever camera was already open — the
  reported "flip just mirrors" bug. Fixed by requesting `exact` (or a known device id) and verifying
  the track's actual reported facingMode after acquisition, retrying once by explicit id on mismatch.
  Also added explicit Macro lens-label detection and a Settings → Camera diagnostics row that copies
  the phone's real camera labels/capabilities to the clipboard — useful for tuning lens detection
  against hardware this sandbox can't simulate.
- PR #17 (merged): the viewfinder's adaptive-quality loop (trades render resolution for frame time)
  had thresholds hardcoded for a 60Hz frame budget, so it didn't correctly use the headroom on
  90/120/144Hz screens. Now estimates the real per-frame budget from the shortest recent
  frame-to-frame gap and scales thresholds off that. The Settings jank counter had the same bug, fixed
  the same way.
- PR #18 (open, draft): the signed release APK + landing page wiring described above.
- **Still open / worth following up:** a written testing audit distinguishing what's verified in this
  sandbox vs. what genuinely needs a real phone (camera hardware, high-refresh display) — ask the user
  if one exists already before writing a new one. The camera-diagnostics clipboard output from a real
  phone, if the user has sent it, should be used to further tune `lensLabel()` in `useCamera.ts`.
<!-- END:project-context -->

