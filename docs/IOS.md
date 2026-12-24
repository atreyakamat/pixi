# Pixi on iPhone

Built by `.github/workflows/ios.yml` on every pull request and on `main`. No Mac or paid Apple account is needed to build it.
The Xcode project is generated on each run (`cap add ios` + `scripts/ios/setup.sh`), so it is not in git.

## Free option A: web app (2 minutes, never expires)

1. On the iPhone, open https://pixicam.netlify.app/app/ in Safari.
2. Tap Share, then **Add to Home Screen**.

## Free option B: the native app with SideStore (from Omarchy)

Needs: iPhone on iOS 15 or later with a passcode, a free Apple Account, a USB cable, Wi-Fi.
SideStore and iloader are third-party tools that sign in with your Apple Account. A spare account is fine.

**Once, on the iPhone:** install **LocalDevVPN** from the App Store.

**Once, on Omarchy:**

1. `sudo pacman -S usbmuxd`
2. Download the iloader AppImage from the link on https://docs.sidestore.io/docs/installation/prerequisites
3. `chmod +x iloader*.AppImage && ./iloader*.AppImage`
4. Plug in the iPhone and tap **Trust**. In iloader: sign in, pick the phone, **Install SideStore (Stable)**.

**Once, on the iPhone:**

1. Settings → General → VPN & Device Management → your Apple Account → Trust.
2. Settings → Privacy & Security → **Developer Mode** → on (the phone restarts).
3. Open LocalDevVPN and connect.
4. Open SideStore, sign in with the same account, then My Apps → tap **7 DAYS** next to SideStore.

**Install Pixi:**

1. On the iPhone, sign in to GitHub in Safari and open https://github.com/atreyakamat/pixi/actions/workflows/ios.yml
2. Open the newest green run on `main`, download **pixi-ios-unsigned**, and tap the zip in Files to unpack it.
3. SideStore → My Apps → **+** → choose `pixi-unsigned.ipa`.

**Limits of a free account:** the app stops opening after 7 days unless refreshed (SideStore → My Apps → Refresh All,
with LocalDevVPN on and Wi-Fi). 3 sideloaded apps per device, SideStore included. Build artifacts are kept for 90 days.

Official install steps: https://docs.sidestore.io/docs/installation/install

## Paid option (not set up)

The Apple Developer Program is 99 USD a year (https://developer.apple.com/programs/whats-included/). It removes the
weekly refresh and allows TestFlight and the App Store. It needs signing added to the workflow.

## Not tested on a real iPhone

CI only proves it builds and stays running in a simulator. Check: camera and lens flip, look swipe, shutter sound and
haptics, video with sound, save to Photos (and the Pixi album), Share, Edit, Carousels, Photo booth, notch and
home-bar spacing, permission prompts, notifications.

Known gaps: no folder picker and no native camera diagnostics on iOS (both are Android plugins).
