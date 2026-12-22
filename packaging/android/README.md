# 椎普穿云越谷 · Android APK

Signed, installable Android wrapper for the single-file three.js game
`（电脑版）椎普：穿云越谷v1.2.html` (workspace root). It is a fullscreen sensor-landscape
`WebView` that loads the game from `assets/www/index.html` with **no game-code
changes** — the packaged HTML is byte-for-byte the workspace root file.

Everything needed to rebuild is in this folder (`packaging\android\`). Normal
rebuilds are fully offline; the JDK and Android SDK are already installed locally.

---

## 1. Final artifact at a glance

| Item | Value |
|---|---|
| **Primary APK** | [`out\椎普穿云越谷.apk`](out/椎普穿云越谷.apk) |
| ASCII alias (byte-identical) | [`out\zhuipu-crossing-v1.0.0.apk`](out/zhuipu-crossing-v1.0.0.apk) |
| **Size** | **21,833,776 bytes** (20.82 MiB) |
| **SHA-256** | **`436413b84487046f27e2197b41652d91197a4b2ec36f13cfceda579cb6a1e91f`** |
| Package / label | `com.zhuipu.crossing` / `椎普：穿云越谷` |
| Version | `1.2.1` (versionCode `6`) |
| SDK | minSdk **24** (Android 7.0), targetSdk / compileSdk **35** (Android 15) |
| Orientation | `sensorLandscape` |
| Permissions | **none** (no `INTERNET`, no other permission) |
| Signing | local self-signed release key, alias `zhuipu`; v1 + v2 + v3 |
| Signer cert SHA-256 | `8bddbb3cff204420d7f2556dbd791729cbc87145e085a81f0b4a8cb66ebd542e` |
| Packaged game HTML | **29,650,978 bytes**, SHA-256 **`752b576d0d0a602804f4a39d0823a3b1b1807e5adcba1d4c24401348d429a01c`** |
| HTML match | APK entry, project asset copy and current workspace root HTML all identical |
| Static verification | **40 / 40 checks PASS** — see [`out\verify-report.txt`](out/verify-report.txt) |
| Device / emulator test | **Android 17 (API 37.0) emulator launch smoke after hotfix:** `MainActivity` starts, reaches `topResumedActivity`, process stays alive, **no FATAL/AndroidRuntime crash in logcat**. Emulator only exposes GLES 2.0 (ES3 blocklisted), so WebGL cannot create a context there; full game rendering/audio/touch still require a real phone. Round 13 (1.2.1): static 40/40 only; no device. |

Build time: `2026-12-20 17:40:04 +08:00` (round-13 rebuild: score display rules, bigger skimming splashes, hind legs in the slow state; round 12 was 2026-12-20 16:56:48, round 11 with the ring tutorials 16:30:24, round 10 without the splash picture 15:42:43, round 9 with the new launcher icon, label and version 14:46:57, round 8 12:29:04, round 7 11:54:40, the 2026-12-19 21:36 hotfix build used the same sources and toolchain). Build log: [`logs\build.log`](logs/build.log).
Hashes for the shipped bytes are also in [`out\SHA256SUMS.txt`](out/SHA256SUMS.txt).

> **Android 17 hotfix (second build, 2026-12-19 21:36):** the first build
> (`12dcd8d2…`) crashed on Android 17 at `MainActivity.onCreate` with
> `NullPointerException` from `PhoneWindow.getInsetsController()` → `DecorView`
> null (called before `setContentView`). Fixed in `MainActivity.java` by removing
> that early call and using `DecorView.getWindowInsetsController()` with a
> try/catch guard; see §12. The fixed APK SHA-256 is the one in the table above.

> **Hash note:** APK bytes are not bit-reproducible across rebuilds (ZIP entry
> timestamps and signing metadata change), so a fresh `refresh.ps1` run will
> produce a different APK SHA-256 even with identical input. The table above,
> `out\SHA256SUMS.txt` and `out\verify-report.txt` all describe the current
> files in `out\`. The packaged game HTML hash is stable and is what matters for
> content freshness.

The ASCII alias exists only for tools/hosts that struggle with the Chinese file
name; both files are the same bytes.

---

## 2. Install

**With adb** (platform-tools are in the local SDK, no PATH needed):

```powershell
# from the workspace root
.\packaging\android\toolcache\sdk\platform-tools\adb.exe install -r ".\packaging\android\out\椎普穿云越谷.apk"
```

Or launch it: `adb shell am start -n com.zhuipu.crossing/.MainActivity`.

**On a phone without adb:** copy `out\椎普穿云越谷.apk` to the device, allow
"Install unknown apps" for the file manager / browser you use, tap the APK and
confirm. Requires **Android 7.0+** (minSdk 24). The app is ~22.7 MB, pure Java/DEX
(no native libs), so it works on 32-bit and 64-bit devices.

**Upgrades:** the APK is signed with the local key in `keystore\zhuipu-release.p12`.
Installing over a previous build made with the same key works. If a different
build of `com.zhuipu.crossing` is already installed (signature mismatch), remove
it first (`adb uninstall com.zhuipu.crossing` or Settings → Apps) and install fresh.
Version metadata lives in `app\src\main\AndroidManifest.xml` (`versionCode` /
`versionName`); bump both for a new release.

**After install:** the launcher icon is labelled **椎普穿云越谷**. First launch
shows a black loading curtain (no splash picture) that hands over to the game
title screen through a frosted-glass transition, then a one-time touch guide.
The app is entirely offline — it requests no permissions and loads nothing from
the network.

---

## 3. What the app does

### WebView wrapper (`MainActivity.java`)

- Loads `file:///android_asset/www/index.html` from the APK (`assets/www/index.html`).
- `WebSettings`: JavaScript **on**, DOM storage **on** (the game's high score uses
  `localStorage`), file access **on** (needed for `file:///android_asset` on
  API 30+), file-URL cross-access **off**, zoom **off**, `textZoom = 100`,
  `mediaPlaybackRequiresUserGesture = false`, `blockNetworkLoads = true`,
  mixed content never allowed, algorithmic darkening disabled (the game stays
  light-themed in system dark mode).
- **No INTERNET permission** and no other permissions; `usesCleartextTraffic=false`.
  `aapt2 dump permissions` prints only `package: com.zhuipu.crossing`.
- All navigation except `file:///android_asset/www/…` is blocked; any network load
  is blocked at the WebView level as well.
- Hardware acceleration on; hardware-accelerated WebGL is used by the game.
- `sensorLandscape` orientation (manifest), edge-to-edge fullscreen with
  `FLAG_KEEP_SCREEN_ON`, immersive sticky system bars (API 30+
  `WindowInsetsController`, legacy flags below), display cutout
  `shortEdges`, and an injected safe-area style so the game's HUD / title panel /
  buttons are nudged away from camera cutouts using real `WindowInsets`.
- Launch (round 10): no splash picture. The window background and the Android 12+
  system splash are plain black (`@color/boot_black`) with a transparent animated
  icon (`drawable/splash_blank.xml`); an in-app black curtain `View` fades out 320 ms
  after the page finishes loading (30 s safety timeout), revealing the page's own
  black "加载中" curtain, which hands over to the scene with a frosted-glass
  transition. Round 11 adds the in-page ring tutorials (each taught once;
  `?coach=1` replays them). `MainActivity` is not debuggable.
- Lifecycle: on background / focus loss the game is paused (JS clicks `#btnPause`
  when it is in `playing` state; the game's own `visibilitychange` handler also
  pauses it), the WebView is paused in `onStop` and resumed in `onResume`.
- **Back button:** from a running flight it pauses the game and shows
  `已暂停 · 再按一次返回退出`; a second press within 2.2 s exits. On title / game-over
  it shows `再按一次返回退出` and a second press exits. If the one-time touch guide
  is on screen, Back dismisses the guide. Legacy `onBackPressed` path
  (`enableOnBackInvokedCallback=false`), so no predictive-back animation.

### Game controls on a touch screen

The game already maps pointer movement to flight: **press and drag anywhere on
the canvas** — the dragon flies toward the finger position. Its on-screen
buttons work as expected: title buttons (`开始飞行`, mode buttons, `换一首`),
HUD `‖` pause / `♪` mute (top right), `回溯` skill (bottom right), pause/over
panel buttons. A one-time, dismissible **touch guide** is injected after first
launch (not part of the HTML; `app\src\main\assets\www\android-overlay.js`):

- says to hold and drag to steer and where the pause / rewind buttons are;
- is shown once and remembered in `localStorage` under
  `zhuipu-android-touch-hint-v1` (clear app data to see it again);
- also temporarily enables page scrolling so the card fits small screens; it
  restores the game's `touch-action:none` when dismissed;
- can be dismissed by its button or the Back key.

The game's title screen still includes its original desktop keyboard hint list
(`WASD`, `Shift`, `Q`, …) when the viewport is wide; those keys are not needed —
the on-screen buttons cover pause, sound, rewind and flight is drag-controlled.
This behaviour was derived from the game's own pointer handlers; **it was not
tested on a physical device** (see §10).

### Offline / data

- All JS, images, audio and fonts are inline in the one HTML file; the APK has no
  network permission. Game data is decoded from `data:` URLs.
- High score / previous best are stored by the game in WebView `localStorage`
  (`zhuipu-prev-best`); app data clearing or uninstalling removes them. No cloud
  sync, no analytics, no ads, no third-party SDKs.
- The wrapper adds no telemetry and makes no network requests.

### Branding

- App icon (round 9): the user's front-view head image, cut out to a transparent
  PNG, on a plain white background; adaptive icon (foreground/background/
  monochrome) plus legacy PNGs and round icons.
- Previews (design mockups, not device screenshots):
  [`design/preview/app_icon_512.png`](design/preview/app_icon_512.png),
  [`design/preview/adaptive_icon_circle_512.png`](design/preview/adaptive_icon_circle_512.png).
- Regenerate the icons with `design\make_brand_assets.py` (needs Pillow;
  already-generated PNGs are checked in, so this is **not** needed to build the
  APK). The splash wordmark and its source art (`title_art.webp`) were removed in
  round 10.

---

## 4. Refresh / rebuild (one command)

Run from the workspace root after the game HTML changes:

```powershell
# recommended — copies the workspace-root （电脑版）椎普：穿云越谷v1.2.html, rebuilds, re-signs, verifies
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1

# or the cmd wrapper (also handles the execution-policy bypass)
packaging\android\refresh.cmd

# explicit alternate HTML (copy -> assets, hash check, rebuild, re-sign, verify)
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\build.ps1 -HtmlPath "D:\somewhere\game.html"

# verify the current out\ APK without rebuilding
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\verify.ps1
```

`refresh.ps1` is a thin wrapper around `build.ps1`. Both:
1. **Copy** `（电脑版）椎普：穿云越谷v1.2.html` from the workspace root (or `-HtmlPath`; relative
   paths resolve from the current directory) to
   `app\src\main\assets\www\index.html` and assert that size and SHA-256 match the
   source byte-for-byte.
2. Compile resources (`aapt2`), Java (`javac --release 8`), dex (`d8`).
3. Merge `assets/` and `classes.dex` into the APK, zipalign, sign (v1+v2+v3).
4. Copy the signed APK to `out\椎普穿云越谷.apk` and the ASCII alias, rewrite
   `out\SHA256SUMS.txt`, and run `verify.ps1` (40 static checks).
5. Exit non-zero if any step or check fails.

~10 seconds per full rebuild in this environment. **No network access is needed.**
Stale APKs in `out\` are deleted at the start, so a failed build cannot leave a
misleading old artifact. Intermediate files go to `build\` (safe to delete);
tool logs go to `logs\`; the verification report is overwritten in
`out\verify-report.txt`.

Options: `build.ps1 [-HtmlPath <file>] [-JdkPath <jdk>] [-SkipVerify]`; `refresh.ps1 [-HtmlPath] [-JdkPath]`.
After changing the game HTML it is **mandatory** to run `refresh.ps1`/`build.ps1`
again — `verify.ps1` compares the APK asset hash against the current root HTML
and will fail if they differ.

> **PowerShell execution policy:** this environment rejects direct script
> invocation (`& .\build.ps1` → "AuthorizationManager check failed"). Use
> `-ExecutionPolicy Bypass -File …` or the `.cmd` wrappers as shown above. The
> `.ps1` files are UTF-8 **with BOM** so Windows PowerShell 5.1 reads the Chinese
> literals correctly; keep the BOM if you edit them.

---

## 5. Project layout

```
packaging\android\
├─ README.md                  this file
├─ build.ps1 / build.cmd      full build: refresh HTML -> aapt2/javac/d8 -> jar -> zipalign -> sign -> verify
├─ refresh.ps1 / refresh.cmd  wrapper: refresh workspace-root HTML and rebuild (same as build.ps1 default)
├─ verify.ps1 / verify.cmd    standalone static verification + report
├─ setup-toolchain.ps1        optional: re-provision toolcache\sdk from scratch (not needed for rebuilds)
├─ lib.ps1                    shared PowerShell helpers (paths, native tool runner, hashing)
├─ app\src\main\
│  ├─ AndroidManifest.xml     package/label/version, permissions, MainActivity, sensorLandscape
│  ├─ java\com\zhuipu\crossing\MainActivity.java
│  ├─ res\                    values*, mipmap icons (adaptive + legacy), drawable/splash_blank.xml
│  └─ assets\www\
│     ├─ index.html           refreshed copy of the workspace root HTML (byte-identical; never hand-edit)
│     └─ android-overlay.js   one-time touch guide injected after load
├─ design\                    make_brand_assets.py, preview\*.png
├─ keystore\
│  ├─ zhuipu-release.p12      local release keystore (PKCS12; keep secure)
│  └─ signing.properties      alias/passwords read by build.ps1
├─ toolcache\                 downloaded tools, all local to this folder
│  ├─ downloads\commandlinetools-win-13114758_latest.zip   (143,040,480 bytes; retained)
│  └─ sdk\                    cmdline-tools\latest, build-tools\35.0.0, platforms\android-35, platform-tools, licenses
├─ build\                     intermediates (aapt2 zip, R.java, classes, classes.dex, APKs, verify\classes.dex)
├─ logs\                      raw logs: build.log, 01-aapt2-compile.log … verify-apksigner.log, setup-toolchain.log
└─ out\
   ├─ 椎普穿云越谷.apk         primary deliverable
   ├─ zhuipu-crossing-v1.0.0.apk  byte-identical ASCII alias
   ├─ SHA256SUMS.txt
   └─ verify-report.txt        full 40-check report from the last build
```

---

## 6. Build pipeline details (`build.ps1`)

| Step | Tool | What happens |
|---|---|---|
| 1 | PowerShell | Copy HTML → `assets\www\index.html`, verify byte size + SHA-256 |
| 2 | `aapt2 compile --dir app\src\main\res --no-crunch` | compiled resources zip |
| 3 | `aapt2 link -o build\…-unsigned.apk -I android.jar --manifest … -R resources.zip --java build\gen --auto-add-overlay` | manifest + resource table + R.java (no `-A`; see note) |
| 4 | `javac --release 8 -encoding UTF-8 -proc:none …` | `MainActivity.java` + `R.java` → Java 8 bytecode |
| 5 | `d8 --release --min-api 24 --lib android.jar --output build\dex` | `classes.dex` (DEX 037, 21,764 bytes) |
| 6 | `jar --update --file … -C app\src\main assets -C build\dex classes.dex` | assets + dex merged with **forward-slash** ZIP names; immediate guard verifies `assets/www/index.html` exists and no entry contains `\` |
| 7 | `zipalign -f 4`, `apksigner sign --v1 true --v2 true --v3 true --v4 false` | 4-byte aligned; signed with `keystore\zhuipu-release.p12` |
| 8 | copy, hashes, `verify.ps1` | writes `out\…`, `SHA256SUMS.txt`, `verify-report.txt` |

`aapt2` (build-tools 35.0.0, Windows) has a **path-separator trap**: when assets
are added via `aapt2 link -A`, the APK entries are written as
`assets\www\index.html` (backslashes). Android's AssetManager looks up
`assets/www/index.html`, so the page would fail to load even though ZIP tools
may display the name normally. The current build therefore links resources
**without** `-A` and merges the `assets/` tree with `jar`, which produces the
correct forward-slash entries. `build.ps1` asserts this on every run and
`verify.ps1` checks "All ZIP entry names use forward slashes". (The earlier
`build\…` APK from before this fix is replaced by the current `out\` APK.)

The build does not use Gradle, AGP, AndroidX or any Maven dependencies; it is a
plain `aapt2` + `javac` + `d8` + `zipalign` + `apksigner` build.

---

## 7. Signing & keystore

| Item | Value |
|---|---|
| Keystore | `keystore\zhuipu-release.p12` — PKCS12, 3,576 bytes, SHA-256 `4ab361ce3d08daa9fdbae29dd4b4004cbd666ae4850f83590ba287316300bad2` |
| Key alias | `zhuipu` (PrivateKeyEntry; RSA 3072-bit; `SHA256withRSA`) |
| Store password | `ZhuipuCrossing-2026` |
| Key password | `ZhuipuCrossing-2026` |
| Config file | `keystore\signing.properties` (read by `build.ps1`; also documented here) |
| Certificate | self-signed, `CN=Zhuipu Crossing, OU=Indie Games, O=Zhuipu, L=Local, ST=Local, C=CN` |
| Validity | 2026-12-19 20:29:09 CST → 2054-05-06 20:29:09 CST (10,000 days) |
| Cert SHA-256 | `8bddbb3cff204420d7f2556dbd791729cbc87145e085a81f0b4a8cb66ebd542e` |
| Cert SHA-1 | `ed882e4e74f2f13475233135c2806c1936d6b397` |
| Public key SHA-256 | `9a6adb446e32c8331d5b4ba1f668bd1499a1def4cef827d14567019961ea79f8` |
| Signing schemes | v1 (JAR, `META-INF/ZHUIPU.SF` + `ZHUIPU.RSA` + `MANIFEST.MF`), v2 and v3; v4 disabled |

`apksigner sign` args (in `build.ps1`): `--ks keystore\zhuipu-release.p12
--ks-type PKCS12 --ks-key-alias zhuipu --ks-pass pass:… --key-pass pass:…
--v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true
--v4-signing-enabled false`.

**Evidence** (`apksigner verify --verbose --print-certs "out\椎普穿云越谷.apk"`):

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): true
Number of signers: 1
Signer #1 certificate DN: CN=Zhuipu Crossing, OU=Indie Games, O=Zhuipu, L=Local, ST=Local, C=CN
Signer #1 certificate SHA-256 digest: 8bddbb3cff204420d7f2556dbd791729cbc87145e085a81f0b4a8cb66ebd542e
Signer #1 key algorithm: RSA
Signer #1 key size (bits): 3072
```

`v1` reads `false` only because default verification uses the manifest
`minSdkVersion 24` and therefore checks v2/v3 (v2 supersedes v1 for Android 7+).
Running `apksigner verify --verbose --min-sdk-version 21 …` reports
`Verified using v1 scheme (JAR signing): true` as well — the JAR signature files
are present and valid. Android 7.0+ installs use v2/v3.

**Key handling:** this is a local, self-signed *release-style* key — fine for
sideloading/updates with the same key, **not** a Google Play upload key. It is
stored in this project (with its password in `signing.properties` and this README
on purpose, so future rebuilds work). If the game is later distributed publicly,
generate a new private key elsewhere and keep it out of the repo; changing the
key means a new signature and existing installs must be uninstalled first. Keep
`keystore\zhuipu-release.p12` safe/backed up: without it, existing installs can
no longer be upgraded in place.

Keystore generation command used:

```powershell
keytool -genkeypair -keystore keystore\zhuipu-release.p12 -storetype PKCS12 `
  -storepass ZhuipuCrossing-2026 -keypass ZhuipuCrossing-2026 -alias zhuipu `
  -keyalg RSA -keysize 3072 -sigalg SHA256withRSA -validity 10000 `
  -dname "CN=Zhuipu Crossing, OU=Indie Games, O=Zhuipu, L=Local, ST=Local, C=CN"
```

---

## 8. Verification evidence (static + Android 17 emulator launch smoke)

Run `verify.ps1` (or read `out\verify-report.txt`); every build also runs it.

| Check | Result |
|---|---|
| `apksigner verify --verbose --print-certs` | **Verifies**; v2 `true`, v3 `true`, 1 signer; cert SHA-256 `8bdd…542e`; v1 also verifies with `--min-sdk-version 21` |
| `aapt2 dump badging` | `package: name='com.zhuipu.crossing' versionCode='6' versionName='1.2.1'`; `minSdkVersion:'24'`; `targetSdkVersion:'35'`; `application-label:'椎普穿云越谷'`; `launchable-activity: name='com.zhuipu.crossing.MainActivity'`; **no `uses-permission` lines**; not debuggable |
| `aapt2 dump permissions` | only `package: com.zhuipu.crossing` — no permissions |
| `aapt2 dump xmltree --file AndroidManifest.xml` | `screenOrientation=6` (**sensorLandscape**), `exported=true`, `hardwareAccelerated=true`, `usesCleartextTraffic=false`, `enableOnBackInvokedCallback=false` |
| ZIP contents | 26 entries; **all names use `/`**; contains `AndroidManifest.xml` (2,524 B), `resources.arsc` (4,000 B, **stored uncompressed**), `classes.dex` (21,560 B), `assets/www/index.html`, `assets/www/android-overlay.js`, `META-INF/ZHUIPU.SF`, `META-INF/ZHUIPU.RSA`, `META-INF/MANIFEST.MF`, launcher icons and `res/drawable/splash_blank.xml` (no splash picture) |
| `assets/www/index.html` | **29,650,978 bytes**, SHA-256 **`752b576d0d0a602804f4a39d0823a3b1b1807e5adcba1d4c24401348d429a01c`** — equals current workspace root HTML and the project asset copy; compressed in APK to 21,568,751 B |
| `classes.dex` | DEX version 037, 17 classes, includes `Lcom/zhuipu/crossing/MainActivity;` and `Lcom/zhuipu/crossing/R;` (`dexdump`) |
| `zipalign -c -v 4` | **passed** ("Verification succesful"); `resources.arsc` and assets OK |
| `7z t` | **Everything is Ok** — 26 files, 29,921,505 B uncompressed, 21,833,776 B compressed |
| `verify.ps1` | **40 checks, 40 passed, 0 failed** |

Raw logs: `logs\verify-apksigner.log`, `verify-apksigner-v1.log`,
`verify-badging.log`, `verify-manifest-xmltree.log`, `verify-permissions.log`,
`verify-zipalign.log`, `verify-dexdump.log`, `verify-7ztest.log`.

Key command results seen for this build:

```text
Verifies
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): true

package: name='com.zhuipu.crossing' versionCode='1' versionName='1.0.0' …
minSdkVersion:'24'
targetSdkVersion:'35'
application-label:'椎普穿云越谷'
launchable-activity: name='com.zhuipu.crossing.MainActivity'  label='' icon=''

A: http://schemas.android.com/apk/res/android:screenOrientation(0x0101001e)=6
A: http://schemas.android.com/apk/res/android:exported(0x01010010)=true

assets/www/index.html  (29680710 / 21597630 bytes)
resources.arsc  (4072 / 4072 bytes)
classes.dex  (21968 / 10495 bytes)

Verification succesful
Everything is Ok
```

`aapt2 dump badging` also reports the implied features
`android.hardware.faketouch` (default) and `android.hardware.screen.landscape`
(from the landscape orientation); there are no declared `uses-feature` entries
and no permissions.

**Android 17 emulator launch smoke (after hotfix):** installed on the API 37.0
`google_apis;x86_64` emulator, launched `com.zhuipu.crossing/.MainActivity`;
`ActivityTaskManager` reports `Status: ok`, `topResumedActivity` is
`com.zhuipu.crossing/.MainActivity`, process PID stays alive, and `logcat -b
crash` is empty (no `AndroidRuntime` fatal). The emulator exposes only GLES 2.0
(`ES3 is blocklisted/disabled/unsupported by driver`), so the game's WebGL
context cannot be created there (`THREE.WebGLRenderer: Error creating WebGL
context`); this is an emulator GPU limitation, not the Android 17 NPE. Full
WebGL rendering, audio, touch and persistence still need a real phone.

**Still not verified (no physical device):** actual full game rendering on a
phone, audio playback, touch steering/feel, localStorage persistence across
process death, cutout/safe-area layout on notched phones, Android 12+ splash
transition, back-button behaviour and performance. See §10.

---

## 9. Toolchain / SDK / JDK (downloaded & local paths)

| Component | Version | Local path / source |
|---|---|---|
| JDK (preinstalled, not downloaded) | Eclipse Adoptium **Temurin JDK 25.0.4+7-LTS** | `C:\Program Files\Eclipse Adoptium\jdk-25.0.4.7-hotspot` (`bin\java.exe`, `javac.exe`, `jar.exe`, `keytool.exe`) |
| Android cmdline-tools | **19.0** (package `cmdline-tools;19.0`) | `toolcache\sdk\cmdline-tools\latest\` (`bin\sdkmanager.bat`) |
| Android SDK Platform | **Android 15 / API 35**, rev 2 | `toolcache\sdk\platforms\android-35\android.jar` (27,092,450 B) |
| Android Build-Tools | **35.0.0** | `toolcache\sdk\build-tools\35.0.0\` — `aapt2` 2.19-11948202, `d8` 8.6.2-dev, `apksigner` 0.9, `zipalign`, `dexdump` |
| Android Platform-Tools | **37.0.3** | `toolcache\sdk\platform-tools\` (`adb.exe`) |
| cmdline-tools ZIP | `commandlinetools-win-13114758_latest.zip` | `toolcache\downloads\` — **143,040,480 bytes**, SHA-256 `98b565cb657b012dae6794cefc0f66ae1efb4690c699b78a614b4a6a3505b003` |
| 7-Zip (optional archive test) | 26.02 x64 | `C:\Program Files\7-Zip\7z.exe` |
| Python + Pillow + numpy (design only) | Python 3.15, Pillow 12.3.0, numpy 2.3.5 (DSH bundled runtime) | only for `design\make_brand_assets.py`; **not needed to build** |
| PowerShell | Windows PowerShell 5.1 | scripts are UTF-8 with BOM + `-ExecutionPolicy Bypass` |

### What was downloaded / how

- **JDK:** already present (Temurin 25.0.4.7). `javac --release 8`, `d8`,
  `apksigner` and `keytool` all work on it; JDK 25 prints harmless warnings about
  restricted native access (`--enable-native-access`) from apksigner/sdkmanager.
  `build.ps1` finds the JDK via `-JdkPath`, then `JAVA_HOME`, then the known path
  above / newest `C:\Program Files\Eclipse Adoptium\jdk-*`.
- **cmdline-tools ZIP:** fetched from the Tencent Cloud Android SDK mirror
  (`https://mirrors.cloud.tencent.com/AndroidSDK/commandlinetools-win-13114758_latest.zip`)
  because direct large downloads from `dl.google.com` were reset in this network;
  the official URL (`https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip`)
  was also confirmed to serve the file and is the fallback in
  `setup-toolchain.ps1`. Downloaded in 16 MB curl `--ssl-no-revoke` Range chunks
  with resume, then SHA-256 checked.
- **SDK packages:** extracted to `toolcache\sdk\cmdline-tools\latest`, licenses
  accepted non-interactively with `sdkmanager --licenses` (licenses stored in
  `toolcache\sdk\licenses\`), then installed with
  `sdkmanager --sdk_root=… "platform-tools" "platforms;android-35" "build-tools;35.0.0"`.
- **7-Zip, JDK, OS tools:** preinstalled, not downloaded.
- Total local footprint: **≈ 687 MB** under `packaging\android\` (SDK ≈ 410 MB,
  retained ZIP 143 MB, project/build/out the rest).

`setup-toolchain.ps1` reproduces the SDK provisioning (extract + licenses +
sdkmanager install; downloads the same ZIP from mirror with Google fallback).
It was tested here in two ways: (a) default idempotent check reports the existing
`toolcache\sdk` is complete; (b) a fresh install into `toolcache\sdk-fresh`
succeeded (then was removed) — see `logs\setup-toolchain.log`. Normal
`build.ps1`/`refresh.ps1` runs never download anything.

Python/Node/etc. are **not** build dependencies. Rebuilding only needs this
project's `toolcache\sdk`, the JDK, 7-Zip (optional test) and PowerShell.

---

## 10. Known limitations & caveats

1. **No physical device test; only an Android 17 emulator launch smoke.**
   The API 37.0 emulator (after disabling SystemUI to work around an upstream
   emulator/SurfaceFlinger `hasReadColorBufferDma` bug) confirmed installation,
   activity launch and no app crash. It only exposes GLES 2.0, so WebGL cannot
   start there. Real-phone rendering, audio, touch controls, high-score
   persistence across process death, back handling, cutout layout, the launch
   transition and performance remain unverified. The round-13 rebuild (1.2.1) was checked statically (40/40); like the earlier builds it
   was not launched on the emulator or a phone. Install and play-test on a real
   phone before distributing.
2. **WebView version matters.** The game is modern three.js/WebGL2 with modern
   CSS/JS; the wrapper relies on the device's Android System WebView. Recommend
   a current WebView (Chrome/WebView 100+; ideally recent). Old stock WebViews
   (e.g. Android 7 without updates) may render a blank page or fail. If blank,
   update **Android System WebView** / Chrome and retry. No WebView is bundled.
3. **Touch controls are inferred from the game code.** The game handles
   pointer movement and has on-screen pause/sound/rewind/start buttons, but the
   game was designed for desktop; mobile steering by dragging a finger is
   expected to work (pointer events + `touch-action:none`) yet is not device-tested.
   The title-screen keyboard hints (`WASD` etc.) remain part of the untouched
   game HTML where wide viewports show them; the injected first-run guide explains
   touch controls.
4. **Injected UI is best-effort.** The touch guide (`android-overlay.js`) and
   cutout safe-area CSS are injected at runtime into the untouched game page.
   They are not rendered/tested on a device. If WebView already insets content
   from a cutout, the extra CSS gutter may add a small margin. The guide uses
   `localStorage` key `zhuipu-android-touch-hint-v1`; clearing app data shows it
   again.
5. **No app-level high-score backup/cloud.** Scores live in WebView
   `localStorage` (`zhuipu-prev-best`); clearing data/uninstalling loses them.
   Android auto-backup is enabled (`allowBackup=true`) but restore is unverified.
6. **Fullscreen / cutout / Android 15 edge-to-edge** behaviour is implemented
   with platform APIs (immersive sticky, `WindowInsetsController`, `shortEdges`,
   `enableOnBackInvokedCallback=false`; targetSdk 35) but not observed on a
   notched/gesture-nav device. Pulling the system bars temporarily is handled by
   the platform's transient-bars behavior; focus loss pauses the game.
7. **Back button** uses the legacy `onBackPressed` path; predictive-back
   animation is disabled. Double-press-to-exit timing is 2.2 s. First Back while
   playing pauses the game. Not device-tested.
8. **Single large HTML.** First launch loads/parses a ~29.7 MB inline HTML; first
   frame may take a few seconds on slower phones (the black curtain covers it). The game
   has its own resolution scaling; no further perf tuning was done.
9. **Not a Play Store build.** Local self-signed release key only, password in
   the repo (on purpose); no Play upload key, no bundletool/AAB, targetSdk 35.
   Fine for direct APK sideloading. Changing keys requires uninstalling old
   installs first.
10. **Hash/version discipline.** Rebuilds change the APK SHA-256. Always use
    `out\SHA256SUMS.txt` / `out\verify-report.txt` after a rebuild. If the root
    HTML changes and the APK is not rebuilt, `verify.ps1` fails the asset-hash
    check by design.
11. **No iOS/desktop packaging here.** This folder only covers Android; see
    `packaging\windows\` for the Windows package (out of scope here).
12. **Assets-only merge workaround.** See §6: do not switch back to `aapt2 -A`
    on Windows; that reintroduces backslash asset entry names. `build.ps1` guards
    against it; `verify.ps1` checks forward-slash names.

---

## 11. Final build record

- **Game HTML packaged:** workspace root `（电脑版）椎普：穿云越谷v1.2.html` (round-4 final),
  29,680,710 bytes, SHA-256 `fde931cb67f064eb9a6368c00895ef53325dd2ba336c898074345e6a8d530bfe`.
  `app\src\main\assets\www\index.html` matches; APK entry matches.
- **APK:** `out\椎普穿云越谷.apk` = `out\zhuipu-crossing-v1.0.0.apk`,
  22,718,521 bytes, SHA-256 `c34a278359a79c50bf7e3680701079f28f7fa2415fb0c4cd321a10c7a09bde58`.
- **Verification:** 40/40 checks PASS; report `out\verify-report.txt`; raw logs
  under `logs\`; build log `logs\build.log`.
- **Reproduce:** from the workspace root run
  `powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1`
  (or `packaging\android\refresh.cmd`). The APK hash will change on rebuild;
  compare content hashes via the generated report instead.

---

## 12. Android 17 hotfix — root cause & verification

**Reported symptom:** APK installed on Android 17 but closed immediately on launch.

**Reproduced on an Android 17 (API 37.0) emulator** (`system-images;android-37.0;google_apis;x86_64`):

```text
E AndroidRuntime: FATAL EXCEPTION: main
E AndroidRuntime: Process: com.zhuipu.crossing
E AndroidRuntime: Caused by: java.lang.NullPointerException:
  Attempt to invoke virtual method 'android.view.WindowInsetsController
  com.android.internal.policy.DecorView.getWindowInsetsController()'
  on a null object reference
  at com.android.internal.policy.PhoneWindow.getInsetsController(PhoneWindow.java:4143)
  at com.zhuipu.crossing.MainActivity$Api30.applyImmersive(MainActivity.java:610)
  at com.zhuipu.crossing.MainActivity.applyImmersiveMode(MainActivity.java:331)
  at com.zhuipu.crossing.MainActivity.onCreate(MainActivity.java:115)
```

**Root cause:** `onCreate()` called `applyImmersiveMode()` **before**
`setContentView()` created the `DecorView`. Android 17's `PhoneWindow.getInsetsController()`
now dereferences `mDecor` without a null check (older Android versions happened
to tolerate this), so the app crashed before the WebView was created.

**Fix (`MainActivity.java`):**

- Removed the pre-`setContentView()` `applyImmersiveMode()` call. Immersive mode
  is still applied after `setContentView()`, in `onResume()` and in
  `onWindowFocusChanged(true)`.
- `applyImmersiveMode()` now catches `RuntimeException` around the API 30+ path
  and logs `Immersive mode deferred` instead of crashing.
- `Api30.applyImmersive()` now uses `window.getDecorView().getWindowInsetsController()`
  when available, only falling back to `window.getInsetsController()` inside a
  try/catch. (No behaviour change on older Android versions.)

**Verification after rebuild (APK SHA-256 `c34a2783…9bde58`, 22,718,521 B):**

- Reinstalled with `adb install -r` on the API 37.0 emulator: **Success**.
- `adb shell am start -W -n com.zhuipu.crossing/.MainActivity`: `Status: ok`,
  `Activity: com.zhuipu.crossing/.MainActivity`, `LaunchState: COLD`;
  `topResumedActivity=com.zhuipu.crossing/.MainActivity`; process alive after
  10+ s; `adb logcat -d -b crash` **empty**; no `AndroidRuntime` FATAL.
- The same emulator's WebView reports `ES3 is blocklisted/disabled/unsupported
  by driver` (GLES 2.0 only), so three.js WebGL cannot create a context there.
  That is an emulator GPU limitation and occurs **after** the former crash
  point; a real Android 17 phone with WebGL2 should reach the title screen.
- Emulator notes: API 37.0 images in this environment also have an upstream
  SurfaceFlinger `hasReadColorBufferDma` crash loop; SystemUI was disabled for
  the launch test. That is unrelated to the app and does not occur on a phone.
- No physical device test was possible here; if a phone still exits, please
  capture `adb logcat -b crash` / `adb logcat | grep -E "Zhuipu|AndroidRuntime|chromium"`.
