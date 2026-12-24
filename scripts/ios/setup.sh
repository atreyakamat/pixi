#!/usr/bin/env bash
# Turns a freshly generated Capacitor iOS project (ios/) into Pixi's: permission wording, light status
# bar, app icon and launch screen. macOS only; .github/workflows/ios.yml runs it after `cap add ios`.
set -euo pipefail
cd "$(dirname "$0")/../.."

PLIST=ios/App/App/Info.plist
put() { # key type value
  /usr/libexec/PlistBuddy -c "Delete :$1" "$PLIST" >/dev/null 2>&1 || true
  /usr/libexec/PlistBuddy -c "Add :$1 $2 $3" "$PLIST"
}
# iOS closes the app the moment it asks for something that has no sentence here.
put NSCameraUsageDescription string "Pixi uses the camera to take your photos and videos. They stay on your iPhone."
put NSMicrophoneUsageDescription string "Pixi uses the microphone to record sound with your videos."
put NSPhotoLibraryUsageDescription string "Pixi uses your photo library to save into a Pixi album and to open photos you want to edit."
put NSPhotoLibraryAddUsageDescription string "Pixi saves your finished photos and videos to your photo library."
put NSLocationWhenInUseUsageDescription string "Pixi can tag a shot with roughly where it was taken. The location never leaves your iPhone."
put NSMotionUsageDescription string "Pixi uses motion to show the camera level."
put UIStatusBarStyle string UIStatusBarStyleLightContent
put UIViewControllerBasedStatusBarAppearance bool false
put ITSAppUsesNonExemptEncryption bool false

# Icon and launch screen, drawn from public/icon.svg so both platforms share one mark.
WORK=$(mktemp -d)
sed 's/rx="22"/rx="0"/' public/icon.svg > "$WORK/full.svg" # iOS rounds the corners itself
ASSETS=ios/App/App/Assets.xcassets
for f in "$ASSETS"/AppIcon.appiconset/*.png; do swift scripts/ios/render.swift "$WORK/full.svg" "$f" 1024 1024; done
for f in "$ASSETS"/Splash.imageset/*.png; do swift scripts/ios/render.swift public/icon.svg "$f" 2732 560; done
rm -rf "$WORK"
