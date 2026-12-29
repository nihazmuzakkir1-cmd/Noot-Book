# NOOT BOOK — Android APK Build Guide (Capacitor 8)

- **App Name:** `NOOT BOOK`
- **App ID (Package Name):** `com.nootbook.app`
- **Platform:** Capacitor Android (`android/`)
- **Web Output Directory:** `dist/`

---

## Prerequisites

Install these on your computer:
1. **Node.js** `22.x` LTS (or newer)
2. **Java JDK 21** (recommended; bundled inside Android Studio)
3. **Android Studio** (latest stable) with:
   - Android SDK Platform 35+ (or version specified by `android/variables.gradle`)
   - Android SDK Build-Tools
   - Android SDK Command-line Tools

---

## 1. Install Dependencies & Build Web Bundle

From the project root folder:

```bash
npm install
npm run build
npx cap sync android
```

*(Shortcut: `npm run cap:build` runs both `npm run build` and `npx cap sync android`.)*

---

## 2. Build Debug APK (for direct phone testing)

### Option A — Android Studio (Easiest)
1. Open the Android project:
   ```bash
   npx cap open android
   ```
2. Wait for Gradle Sync to finish.
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. When finished, click **locate** in the notification to get:
   ```text
   android/app/build/outputs/apk/debug/app-debug.apk
   ```
5. Transfer `app-debug.apk` to your Android phone and tap it to install.

### Option B — Command Line (Gradle)
```bash
cd android
./gradlew assembleDebug
```
*(On Windows PowerShell/CMD: `gradlew.bat assembleDebug`)*

Output file:
```text
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 3. Build Signed Release APK (for production distribution)

### Option A — Android Studio
1. Open Android Studio (`npx cap open android`).
2. Click **Build → Generate Signed Bundle / APK...**
3. Select **APK** → click **Next**.
4. Click **Create new...** to create your keystore (store the `.jks` file and passwords safely!).
5. Select **release** build variant and click **Create**.
6. Output file:
   ```text
   android/app/build/outputs/apk/release/app-release.apk
   ```

### Option B — Command Line
```bash
keytool -genkey -v -keystore nootbook-release.jks -alias nootbook -keyalg RSA -keysize 2048 -validity 10000
cd android
./gradlew assembleRelease
```
*(Configure signingConfigs in `android/app/build.gradle` before running `assembleRelease`.)*

---

## 4. Updating the App After Code Changes

Whenever you update any React/TypeScript files:

```bash
npm run build
npx cap sync android
```
Then rebuild the APK in Android Studio or via `./gradlew assembleDebug`.

---

## 5. Notes on Offline Storage & Messaging

- **Offline-first storage:** NOOT BOOK stores all owner accounts, customers, cash/credit entries, payments, service notes, reminders, and backups locally in the Android WebView's IndexedDB & `localStorage`. Data persists across app restarts and works completely offline.
- **WhatsApp & SMS sharing:** Never sent silently. `AndroidManifest.xml` includes `<queries>` for `sms:` and WhatsApp so tapping **Open WhatsApp** or **Open SMS** launches the native app cleanly on Android 11+.
- **Status bar & splash screen:** Configured in Royal Blue (`#0B2B7E`) with subtle Gold (`#E6A817` / `#F5B82E`) accents via `@capacitor/status-bar` and `@capacitor/splash-screen`.
- **Android back button:** Configured via `@capacitor/app` to close open modals first, navigate back from customer detail to customers, return from other tabs to Home, and exit cleanly on Home/Login/PIN screens.
- **App icon & splash artwork:** Replace the default images in `android/app/src/main/res/mipmap-*` and `android/app/src/main/res/drawable*/splash.png` (or run `@capacitor/assets` with a 1024×1024 icon and 2732×2732 splash image).
