# Releasing Pixi on Google Play

Everything here runs on your own computer. The signing key never goes into the repo.

## Once: make your signing key

Run this in the `android` folder. Pick one password and use it for both prompts.

```sh
keytool -genkeypair -v -keystore pixi-upload.jks -alias pixi -keyalg RSA -keysize 2048 -validity 10000
```

Then create `android/keystore.properties` (git ignores it):

```
storeFile=../pixi-upload.jks
storePassword=YOUR_PASSWORD
keyAlias=pixi
keyPassword=YOUR_PASSWORD
```

**Back up `pixi-upload.jks` and the password somewhere safe** (a password manager, a USB stick). If you lose them you can ask Google to reset the upload key, but it takes days.

## Every release

```sh
npm run check                                   # types and lint
npm run aab -- -PpixiVersionCode=2 -PpixiVersionName=1.0.1
```

- `pixiVersionCode` must go up by one on every upload (1, 2, 3…).
- The file to upload is `android/app/build/outputs/bundle/release/app-release.aab`.
- Without `keystore.properties` the bundle builds unsigned, and Play will reject it.

## Play Console, first time

1. Create the app: name "Pixi: Retro Film Camera", free, category Photography.
2. **Play App Signing:** accept it. Google keeps the real signing key; yours is only the upload key.
3. **Store listing:** copy the text from `docs/LAUNCH.md`. Upload the 1080×1920 screenshots from `docs/launch/`.
4. **Privacy policy URL:** `https://<your-site>/privacy/` (the page ships with the web version).
5. **Data safety form:** "No data collected", "No data shared". That is true: see `docs/SECURITY-AUDIT.md`.
6. **Permissions declaration:** camera and microphone are for taking photos and recording video.
7. **Content rating:** fill in the questionnaire; Pixi has no user-generated content shared between users and no ads.
8. Upload the `.aab` to **Internal testing** first, install it from the Play link on your phone, and run the checks in `docs/PERFORMANCE.md` again on that build.

New personal developer accounts (created after 13 November 2023) must run a closed test before Google allows a production release: at least 12 testers, all opted in for 14 days in a row. Invite a few more than 12 so one person leaving does not cost you the two weeks, and start the test as early as you can. Organisation accounts are exempt. Source: https://support.google.com/googleplay/android-developer/answer/14151465

## The web version

`netlify.toml` is set up: build command `PIXI_TARGET=web npx next build`, publish folder `out`. The landing page is at `/`, the app at `/app/`, profiles at `/u/`. After the first deploy, set `NEXT_PUBLIC_PIXI_SITE` to the site's https address when building the Android app, so profile links made on the phone point at it. Connect the repo in Netlify and it deploys on every push to `main`. The camera needs HTTPS, which Netlify provides.

## The APK on GitHub (for the website's download button)

New APKs are no longer committed to git. `.github/workflows/release-apk.yml` builds and signs it in GitHub Actions.

Once, add these four secrets in GitHub → the repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | your release keystore as one line of base64: `base64 -w0 android/app/pixi-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | the key alias |
| `ANDROID_KEY_PASSWORD` | the key password |

Use the same keystore that signed the APK people already have installed, or their app can't update.

Every release: push a tag, for example `git tag v1.4.0 && git push origin v1.4.0`. The workflow publishes a GitHub Release with `pixi-1.4.0.apk` and a copy named `pixi.apk`. The website's button (`/downloads/pixi.apk`) redirects to the newest release's `pixi.apk`, so there is nothing else to upload.

First release only: the old APK is still in `public/downloads/pixi.apk`, and Netlify serves it while it is there, so the button keeps working. After your first tagged release is published, delete that file (`git rm public/downloads/pixi.apk`) and push. From then on the button goes to the newest release.
