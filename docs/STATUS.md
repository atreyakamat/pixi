# Pixi status (21 Dec 2026)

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

Every check was green at merge: types, lint, both builds, end-to-end tests, APK build, SonarCloud.

## Left to do

### 1. Signing key (blocks the first release)

GitHub has all four secrets, but `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEY_ALIAS` hold placeholder values, so a release would fail to sign.

The old APK in `public/downloads/pixi.apk` was signed by a key with subject "Saltwater Studios, Atreya Kamat" and SHA-256 fingerprint starting `65:51:B7:79`. That key was not found on the Omarchy machine.

- **If you find that key:** set it (step below). People with the old APK can update in place.
- **If not:** make a new key. Anyone with the old APK must uninstall it once before installing the new one.

Make a new key (Omarchy). Use one password for both prompts and back the file up somewhere safe:

```sh
keytool -genkeypair -v -keystore ~/pixi-release.jks -alias pixi -keyalg RSA -keysize 2048 -validity 10000
```

Set the secrets:

```sh
gh secret set ANDROID_KEYSTORE_BASE64 -R atreyakamat/pixi --body "$(base64 -w0 ~/pixi-release.jks)"
gh secret set ANDROID_KEYSTORE_PASSWORD -R atreyakamat/pixi
gh secret set ANDROID_KEY_ALIAS -R atreyakamat/pixi --body pixi
gh secret set ANDROID_KEY_PASSWORD -R atreyakamat/pixi
```

### 2. First release

```sh
git checkout main && git pull
git tag v1.0.0 && git push origin v1.0.0
```

The Release APK workflow publishes a GitHub Release with `pixi.apk`. The site's download button then points to it.

### 3. Remove the old APK

After the release is published: `git rm public/downloads/pixi.apk`, commit, push (or open a PR).

### 4. Phone checks

On a real Android phone, check each mode once:

- **Camera:** look panel swipe, lens row, spacing under the notch.
- **Edit:** crop and straighten, sliders, Save copy.
- **Carousels:** each design, export.
- **Photo booth:** front camera, retake, Keep the strip, Loop clip.
- **Permissions screen:** Allow all, and the notification prompt.

### 5. Google Play (later)

New personal developer accounts need a closed test with at least 12 testers for 14 days in a row before a production release. See `docs/RELEASE.md`.
