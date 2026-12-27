# SnapBlock

A fast, tactile 8&times;8 block puzzle game for Android, built in Google AI Studio and packaged as a fully offline Android app for Google Play.

## Features

- **Classic** endless mode with automatic save/resume
- **Adventure** stages with score and gem-clearing goals (8 handcrafted stages + procedural stages)
- Rechargeable 3&times;3 **Blast Bomb**
- Combo streaks, sound effects, haptics, and particle effects
- Fully offline: no internet permission, no ads, no analytics, no third-party SDKs

## Project layout

| Path | What it is |
| --- | --- |
| `web/` | Original AI Studio React + Vite + TypeScript source (exported from AI Studio) |
| `android/` | Android WebView wrapper project (Java, AGP 9.0.1, compile/target SDK 36) |
| `store-assets/` | Play Store icon and feature graphic |
| `tools/` | HTML sources used to render the icon and feature graphic |
| `docs/privacy.html` | Privacy policy published via GitHub Pages |

## Building the Android app

Requirements: JDK 17, Android SDK (platform 36, build-tools 36.0.0), Node.js 22+ for the web build.

```powershell
# 1. Build the web game
cd web
npm install --legacy-peer-deps
npm run build

# 2. Copy the web build into Android assets
Remove-Item -Recurse -Force ..\android\app\src\main\assets\www -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force ..\android\app\src\main\assets\www | Out-Null
Copy-Item -Recurse -Force dist\* ..\android\app\src\main\assets\www

# 3. Build the signed release bundle
cd ..\android
gradle bundleRelease
```

The output is `android/app/build/outputs/bundle/release/app-release.aab`.

## Signing

Release builds are signed with the upload key configured in `android/keystore.properties`
and `android/upload-keystore.jks`. Both files are intentionally excluded from git.
Back up the keystore and passwords somewhere safe - you will need the same upload key for
every future update to SnapBlock on Google Play.

## App identity

- Application ID: `com.fixall.snapblock`
- Version: `1.0.0` (versionCode `1`)
- Minimum Android: 7.0 (API 24)
- Target Android: 16 (API 36)
- Permissions: `VIBRATE` only
