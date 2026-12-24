# Pixi status (24 Dec 2026)

## Done (all merged to `main`)

| PR | What |
| --- | --- |
| #48 | Privacy wording fixed, tests in CI, APK built by GitHub Actions (`release-apk.yml`) instead of committed |
| #49 | "Quiet hardware" redesign: solid dark buttons, amber counter, full-screen camera |
| #50 | Home with four modes (Camera, Edit, Carousels, Photo booth), one permissions screen, auto-save of drafts |
| #51 | Photo editor: crop, rotate, straighten, 11 sliders, looks, undo/redo, Save copy |
| #52 | Carousel design picker, 5 scrapbook and 3 seamless designs |
| #53 | Photo booth print screen (retake, keep, loop clip) and local notifications |
| #54 | Polish: one button style, lighter start-up, clearer wording, button-name check in tests |
| #55, #56 | Status notes; old committed APK removed |
| #57, #58 | Speed setting for cheaper phones, 12 carousel designs, more natural looks, best first |
| #59, #60, #61 | Best shelf, tone curve and colour mix, carousel as video |
| #62 | Film Lab restyle |
| #63 | iPhone app built on GitHub ([how to install](IOS.md)) |

Every check was green at merge: types, lint, both builds, end-to-end tests, APK build, SonarCloud.

## Releases

- Android v1.0.0 is published with a signed APK: https://github.com/atreyakamat/pixi/releases/tag/v1.0.0
  It is older than `main`. Tag `v1.1.0` to publish a newer one (the site's download button follows the latest release).
- iPhone: no public release. Take the build from the `iOS app` workflow ([IOS.md](IOS.md)).

## Left to do

1. **Phone checks, Android:** camera (look swipe, lens row, notch), Edit, Carousels (including video), Photo booth, permissions.
2. **Phone checks, iPhone:** the list in [IOS.md](IOS.md).
3. **Google Play (later):** see `docs/RELEASE.md`.
4. **Feed server and app stores:** need your accounts; not started.
