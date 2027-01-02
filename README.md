# SnapBlock

A fast, tactile 8&times;8 block puzzle game for Android, built in Google AI Studio and packaged as a fully offline Android app for Google Play.

## Features

- **Classic** endless mode with automatic save/resume
- **Adventure** (12 stages with score, gem, ice and star objectives) and **Daily Challenge**
- **3D orbital arena**: Three.js background stage with orbital rings, equalizer pillars, aurora and laser beams
- **Plasma Laser Bricks**: spawned on multi-line clears, slicing whole rows or columns for chain reactions
- Rechargeable power-ups: Rotate, Refresh, Blast Bomb and Undo
- Double-score **Fever**, combo streaks, sound effects, haptics and particle effects
- 4 board themes (Midnight, Emerald, Obsidian, Daylight), XP ranks and 8 unlockable Milestones
- Fully offline: no internet permission, no active ads, no analytics, no third-party native SDKs
- Self-hosted fonts bundled in the APK
- In-app Privacy Policy link on the title and pause screens (opens in the device browser)

## Project layout

| Path | What it is |
| --- | --- |
| `web/` | Original AI Studio React + Vite + TypeScript source (exported from AI Studio) |
| `android/` | Android WebView wrapper project (Java, AGP 9.0.1, compile/target SDK 36) |
| `store-assets/` | Play Store icon, feature graphic and five 1080&times;1920 phone screenshots |
| `tools/` | HTML sources used to render the icon and feature graphic |
| `docs/privacy.html` | Privacy policy published via GitHub Pages: <https://srfrzabbas.github.io/snapblock/privacy.html> |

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
- Version: `1.1.2` (versionCode `5`)
- Minimum Android: 7.0 (API 24)
- Target Android: 16 (API 36)
- Permissions: `VIBRATE` only

## Play Store release

- Play Console app: **SnapBlock** under developer account **FixAll** (app ID `4976010282498299593`)
- Closed testing track: **Closed testing - Alpha** (178 countries/regions, testers managed by the Google Group `testers-community@googlegroups.com`)
- Store category: Game > Puzzle; target age: 13+; no ads; no data collected or shared; no advertising ID
- Privacy policy: <https://srfrzabbas.github.io/snapblock/privacy.html>
- Contact: <srfrzabbas@gmail.com>
- First closed-testing release: `1.0.0 (1)` (versionCode `1`), submitted for Google review on 27 Dec 2026
- Hotfix: `1.0.1 (2)` (versionCode `2`) fixes a startup `NullPointerException` on newer Android releases by configuring the window after `setContentView()`
- Major update: `1.1.0 (3)` (versionCode `3`) rebuilds the game from the latest AI Studio export: Three.js 3D orbital stage, Plasma Laser Bricks, 12 Adventure stages, Daily Challenge, 4 themes, XP ranks and Milestones. Refreshed store icon, feature graphic and 5 phone screenshots; launcher icon now matches the 3D cube emblem
- Performance update: `1.1.1 (4)` (versionCode `4`) from the 28 Dec 2026 AI Studio export: lighter Three.js shaders/geometries, adaptive quality step-down, skipped floor reflections during overhead play, cached glow sprites, GPU-only drag overlay, DOM score roll, reduced podium/ring tilt during play, and AdMob hooks (web-test defaults). The custom WebView shell does not embed the Capacitor AdMob native plugin, so ads stay inactive and the game remains offline with no ads
- Image and safe-area update: `1.1.2 (5)` (versionCode `5`) from the 2 Jan 2027 AI Studio export: bundled images converted from JPEG to right-sized WebP and imported as ES modules, explicit image dimensions with async/lazy decoding, and safe-area-aware layout classes for notches, gesture bars and bottom ad clearance
- New personal developer accounts must run a closed test with at least 12 testers opted in for 14 days before applying for production access
