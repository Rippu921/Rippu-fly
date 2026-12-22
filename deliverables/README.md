# 椎普穿云越谷 · 交付物

本目录放 **Android APK**、**Windows 单文件 exe** 和 **macOS 工程包**。根目录的 [`../（电脑版）椎普：穿云越谷v1.2.html`](../（电脑版）椎普：穿云越谷v1.2.html) 是同一份游戏的网页单文件（29,650,978 字节，SHA-256 `752B576D0D0A602804F4A39D0823A3B1B1807E5ADCBA1D4C24401348D429A01C`）：在 Windows 上双击用浏览器打开即可，无需安装、无需联网。

> 2026-12-20 按用户要求删除了 Electron 打包的 Windows 便携 ZIP（`椎普穿云越谷-Windows-x64.zip`，176,471,035 字节，`0B2A4767…`）和整个 `packaging/windows/` 工程；本项目里“Windows 版”从此指 HTML 单文件。

| 产物 | 大小 | SHA-256 | 怎么用 |
| --- | --- | --- | --- |
| [`（安卓版）椎普：穿云越谷v1.2.apk`](（安卓版）椎普：穿云越谷v1.2.apk) | 21,833,776 字节（20.82 MiB） | `436413B84487046F27E2197B41652D91197A4B2EC36F13CFCEDA579CB6A1E91F` | 复制到 Android 手机安装；第一次需允许“安装未知应用” |
| [`（电脑版）椎普：穿云越谷v1.2.exe`](（电脑版）椎普：穿云越谷v1.2.exe) | 22,462,976 字节（21.42 MiB） | `4207C3E65B26D44EF520257A422E406A611C43AA3A1DFBEF3F92FB30763E6DD4` | Windows 10/11 双击运行；需要系统自带的 Edge WebView2 运行时 |
| [`（Mac版）椎普：穿云越谷v1.2-工程.zip`](（Mac版）椎普：穿云越谷v1.2-工程.zip) | 22,280,118 字节（21.25 MiB） | `823194D8EADD28938BC635FF2311FBF855B57396D5BE18916E565BA547178AB4` | 解压到 Mac 后在 `packaging/macos` 下运行 `./build.sh`（需 Xcode 命令行工具）；未在 Mac 上构建过 |

> APK 内嵌的 HTML 与根目录成品是同一份（`752b576d…29a01c`），游戏内容与网页版完全一致。构建工程、脚本和更详细的报告在 `../packaging/android/`。

> **2026-12-20 第六轮更新**（该版 APK）：用户确认上一版 Windows 与 Android 均能正常运行后，提出两个问题——**俯冲时尾巴挡视野**、**潜水横幅太长**。已修：俯冲时追尾镜头会抬到龙身后段上方，前方视野不再被身体/尾羽盖住（屏幕正中心遮挡 75–94% → ≤12%）；入水横幅由 `贴水戏浪 · 自动避障 · 无敌`（2.4 s）缩短为 `贴水戏浪 · 无敌`（1.6 s），宽度在 1280×720 下 42% → 24%。自动避障与无敌行为不变。Android 覆盖安装即可（同一签名、同版本号）。详见 `../dragon-flight/RACCOON_NOTES.md`。

> **2026-12-20 第七轮更新**（该版 APK `A94D9CD9…9CD395`）：修「app 主页要滑动才能点到开始游戏」——面板一律不滚动，手机横屏下标题页改为左右两栏，开始按钮始终可见（8 种视口实测零溢出）；以及「暂停后返回主页」——世界与镜头本就冻结，本轮让冻结标题页的水/风噪声床也按暂停处理。覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §10。

> **2026-12-20 第八轮更新**（该版 APK `62EC2E58…9D97C3`）：修「主页不渲染、死亡后黑屏」（环绕镜头下相机变成 NaN）；「暂停 → 回主页」不再冻结，标题页继续飞（看头部视角），点「继续飞行」回到暂停时的位置与数据继续计分；标题面板去掉了「椎普」上方的龙图。覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §11。
> **2026-12-20 第九轮更新**（该版 APK `10574C82…3AF7C2`，**1.0.1**）：桌面图标换成用户提供的第 1 张图；应用名改为「椎普：穿云越谷」；游戏右上角血条三槽换成用户提供的图（开心 → 平静 → 晕）。同一签名，versionCode 2，直接覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §12。
> **2026-12-20 第十轮更新**（该版 APK `053643EF…39542F7`，**1.0.2**）：删除移动端启动图——原生侧改为纯黑幕，页面侧黑幕「加载中」经毛玻璃过渡到标题（桌面端不受影响）；碰到灵珠 +0.05 风息；云内风息 0.16/s → 0.24/s；删除标题页副标题那行字。同一签名，versionCode 3，直接覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §13。
> **2026-12-20 第十一轮更新**（该版 APK `7D0B7DE0…152363`，**1.1.0**）：新手教程改为圆环标识（穿云、戏水、移动端高空加速、桌面端按住左键），不再用一行字横幅；Safari 兼容与提示；灵珠碰撞箱加大；继续飞行天气不再跳变；横幅去"·"改国风；桌面端按住鼠标左键可像 Shift 一样加速。同一签名，versionCode 4，直接覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §14。
> **2026-12-20 第十二轮更新**（该版 APK `F5CECED1…D650483`，**1.2.0**）：灵珠判定加大到 12 × 10 × 9 m，撞墙判定不变；俯冲时后腿不再收成鳍式，改为像前爪一样下垂；每次打开游戏随机一个起点。同一签名，versionCode 5，直接覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §15。
> **2026-12-20 第十三轮更新**（本目录当前 APK `436413B8…6A1E91F`，**1.2.1**）："椎普上次游历的最高分"首次打开显示 106905，之后每次死亡改为那一局的分数；"玩家最高分"改为"本次启动游戏后的最高分"；贴水浪花加大；死亡后后腿回到正常姿态。同一签名，versionCode 6，直接覆盖安装即可。详见 `../dragon-flight/RACCOON_NOTES.md` §16。

## 1. Android APK

- 文件名：`（安卓版）椎普：穿云越谷v1.2.apk`（ASCII 同内容别名在 `packaging/android/out/zhuipu-crossing-v1.0.0.apk`）。
- 包名 / 应用名：`com.zhuipu.crossing` / **椎普：穿云越谷**；版本 `1.2.1`（versionCode `6`）。
- 系统要求：Android 7.0+（minSdk 24）；targetSdk/compileSdk 35；`sensorLandscape` 横屏；支持 32/64 位（纯 Java/DEX，无 native 库）。
- 权限：**不申请任何权限**（无 INTERNET）；纯离线，内嵌全部图片/音乐/JS。
- 行为：全屏沉浸式（刘海/挖孔安全区处理）、保持常亮、WebView 硬件加速；首次启动显示一次触屏指南（拖动屏幕飞行 / 回溯 / 暂停 / 静音）；返回键先暂停，再按确认退出；最高分 localStorage 存于应用数据。WebView 使用 `file:///android_asset/www/index.html` 加载，`assets/www/index.html` 与根 HTML 字节一致（`26e18bf1…823457`）。
- 签名：本地 release key `packaging/android/keystore/zhuipu-release.p12`，别名 `zhuipu`，RSA 3072，自签名；APK Signature Scheme **v1 + v2 + v3** 验证通过；证书 SHA-256 `8bddbb3cff204420d7f2556dbd791729cbc87145e085a81f0b4a8cb66ebd542e`。
- 安装：
  - 手机：把 `（安卓版）椎普：穿云越谷v1.2.apk` 传到手机，用文件管理器点开，按提示允许安装未知应用。
  - 或 adb（工具在 `packaging/android/toolcache/sdk/platform-tools/adb.exe`）：`adb install -r ".\deliverables\（安卓版）椎普：穿云越谷v1.2.apk"`。
  - 换签名/旧包冲突时先卸载 `com.zhuipu.crossing`。
- 验证：静态 **40/40 通过**（`packaging/android/out/verify-report.txt`）：zip 内容、HTML 哈希、清单 `screenOrientation=6`、启动 Activity、无权限、资源未压缩、`zipalign`、7-Zip 完整性、`apksigner`。见 `packaging/android/README.md`。
- 真机情况：用户已在真机实测**上一版**可正常运行（2026-12-19）；本轮新 APK 需覆盖安装后再确认。维护侧仍无设备/模拟器：WebView/WebGL、触屏拖拽、音频、localStorage 持久化、刘海布局、返回键行为按代码与静态检查交付。需要手机自带/可更新的 Android System WebView（一般 Android 7+ 都有）。
- **Android 17 实测范围**：API 37.0 模拟器复现并修复了启动闪退（`PhoneWindow.getInsetsController()` 空 `DecorView` NPE）；修复后 Activity 正常启动、进程存活、无 FATAL。该模拟器只有 GLES2（ES3 blocklisted），three.js WebGL 无法在模拟器创建上下文。若真机仍闪退，请提供 `adb logcat -b crash` 或 `adb logcat | grep -E "Zhuipu|AndroidRuntime|chromium"`。
- 重打：`powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1`（约 10 s；会复制根 HTML、重编、重签、重新验证；重打后 APK 哈希会因时间戳变化）。
- 详细说明：`packaging/android/README.md`。

## 2. Windows 单文件 exe

- 内嵌的页面与根目录网页成品相同（`752b576d…29a01c`）。窗口默认最大化，F11 切换无边框全屏。
- 需要系统里的 Microsoft Edge WebView2 运行时（Windows 11 预装；Windows 10 多数随 Edge 安装）；没有时程序会提示并给出下载页。
- 未签名：首次运行 SmartScreen 可能拦截，点“更多信息 → 仍要运行”。
- 存档在 `%LOCALAPPDATA%\ZhuipuChuanyunYuegu\WebView2`，与浏览器打开 HTML 的存档互不相通。
- 工程与重建方法：`../packaging/win-exe/`（`build.ps1`、`src/Program.cs`、`README.md`）。
- 没验证的：没有在真实桌面上用鼠标键盘完整试玩，只做了程序内自检与截帧；没有在 Windows 10 或缺少 WebView2 运行时的机器上测过。

## 3. macOS 工程包

- 内容：根目录的网页成品（`752b576d…29a01c`）和 `packaging/macos/`（WKWebView 宿主源码、清单、构建脚本、图标、说明），目录结构与项目一致。
- 用法：在 Mac 上解压，进入 `packaging/macos` 运行 `./build.sh`（需要 Xcode 命令行工具：`xcode-select --install`），得到 `build/椎普穿云越谷.app`。
- 不想装编译工具：用 Safari 直接打开解压出来的 `（电脑版）椎普：穿云越谷v1.2.html`。
- 这份工程没有在 Mac 上编译或运行过；Safari 方式已在 WebKit 内核上用 macOS Safari 配置验证（`../dragon-flight/test20.mjs`）。

## 4. 重新打包流程（改游戏后）

```powershell
# 1) 构建最终网页成品（更新根目录的网页成品 与 dragon-flight/dist/index.html）
cd dragon-flight
node build.mjs   # 本副本：Node v24.15.0 已在 PATH（也可用 ZHUIPU_NODE 指定）

# 2) 刷新 APK（~10 s）
powershell -NoProfile -ExecutionPolicy Bypass -File ..\packaging\android\refresh.ps1
```

`build.mjs` 之后根目录的网页成品（即 Windows 版网页）已是最新；`refresh.ps1` 会重新读取它、校验内嵌 HTML 哈希、重建并更新 `out/` 报告。不要直接用旧快照打包。

## 5. 与源码交接包的关系

- 游戏源码交接包在 `../handoff-2026-12-19/`（上一轮的最小合并包，本轮未更新）。
- 打包工程不放进最小源码交接包；它就在 `../packaging/android/`，可独立重编。所有打包均未修改游戏源码与根 HTML；成品与网页版内容一致。
