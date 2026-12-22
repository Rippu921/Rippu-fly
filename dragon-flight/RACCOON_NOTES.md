# Raccoon（商汤小浣熊）接手记录 · 第六轮

> 本文件是 2026-12-19 23:14 之后在**新工作区** `C:\Users\28459\RaccoonWork\zhuipu-game` 里的改动记录。
> 之前五轮的记录在 [`DEEPSEEK_NOTES.md`](DEEPSEEK_NOTES.md)（按时间顺序，末尾最新）；本轮只修两个问题并重打安装包。

## 0. 工作区搬迁与自包含

- 原 DeepSeek 工作区 `C:\Users\28459\Documents\deepseek-harness\default-workspace` **保持不动**；只复制项目路径：`dragon-flight/`、`packaging/`、`deliverables/`、`handoff-2026-12-19/`、根 `椎普穿云越谷.html`、`README.md`、`PROMPTS.md`、`NEXT-HARNESS-*`、`.workbuddy/memory/2026-12-18.md`。根目录里 DNS／微信／错题本等无关文件没有复制。
- 原 `packaging/windows/node_modules` 里有 **668 个目录联接（junction）指向原工作区的绝对路径**——原工程并不是自包含的。复制时它们先被解引用成实体目录，导致 electron-builder 解析不到 `app-builder-lib` / `yallist`；已把 668 个联接全部重建为指向**本副本** `.pnpm` 的目标（`find -type l` 计数 668，指向原工作区的 0 个）。
- 复制后用本机 Node v24.15.0 重新 `build.mjs`，产物与原成品逐字节一致（`fde931cb…530bfe`，29,680,710 B），说明工具链等价。
- 脚本里不再引用原工作区；只剩历史日志（`packaging/android/logs/`、`emulator/tmp/adb.log`）和 `packaging/windows/app/game-meta.json` 的 `sourcePath` 字段带旧路径，后者每次重打都会刷新。

## 1. 用户反馈（2026-12-19）

1. **Windows 与 Android 都已实测能正常运行**（上一版热修包，用户确认）。
2. **尾巴挡视野仍然存在**。
3. **潜水时出现的横幅太长**。

## 2. 尾巴挡视野

### 根因

龙身沿“已飞过的轨迹”排布（60 节脊环，龙头后 1.6–39.6 m，尾羽再向后 6–9.5 m），而追尾镜头固定在龙头后方 38 m、上方 12.5 m。俯冲时龙头下沉、尾部还留在原高度，后段龙身和尾羽正好横在镜头与前方之间；入水时 `dragon.reset` 把身体拉直只解决“入水之后”，俯冲过程中照样被挡。

### 量化（`diag-dive.mjs`，1280×720，真实游戏循环）

| 场景 | 修复前 | 修复后 |
| --- | --- | --- |
| 平飞 | 中心遮挡 0，镜头抬升 0 | 不变 |
| 俯冲（60 帧） | 屏幕正中心最多 75–94% 被盖；55/60 帧被挡；镜头距龙身最近 3.2 m | 正中心 ≤ 12%；镜头距龙身最近 ≥ 6.2 m；镜头最高抬到龙头上方约 53 m |
| 半空改平 | — | 中心遮挡 0，镜头回到 12.5 m |

### 改动（只改镜头，不动龙身造型／尾波）

- `src/dragon.js` 新增 `Dragon.sightLineFloor(head, camZ, lookZ, lookY, margin)`：返回“镜头至少要多高，镜头到前方注视点（龙头前 30 m、高 2 m）的视线才能越过龙身后段（≥ 8 m 的脊环）和尾羽”。
- `src/main.js` 相机段：目标高度取 `max(原高度, sightLineFloor(..., 余量 3))`；阻尼之后再加一道硬下限（余量 1.5），尾巴快速上升时镜头不会落后。`S.dbgForce` 固定相机钩子与标题环绕镜头（`b=0`）不抬升。
- 平飞／爬升时约束是松弛的，镜头高度保持 12.5 m，画面与原来一致。

### 副作用与取舍

- 俯冲时镜头会明显升高并俯视（世界坐标里镜头基本悬停在原高度，龙头俯冲离开），龙在画面下半部；这是“镜头留在尾巴上方”的必然结果。改平／入水后镜头平滑回落。
- 镜头不会升到比俯冲开始时更高的世界高度，所以不会因此钻进云层。
- 俯冲刚开始约 0.5 s，龙的前段身体仍贴着视线下方（正中心下方约 50 像素），不遮挡正中心。

## 3. 潜水横幅

- 文案 `贴水戏浪 · 自动避障 · 无敌`（2.4 s）→ `贴水戏浪 · 无敌`（1.6 s）。
- 宽度：1280×720 下 42% → 24%；844×390（手机横屏）约 64% → 37%。
- 行为不变：自动避障、无敌都还在，只是横幅不再写出“自动避障”。如果“太长”指的是停留时间，1.6 s 可以再调。

## 4. Windows 打包脚本的两处修正

1. `portable\build-portable.ps1` 原先把“内嵌 HTML 哈希”写死为旧值并标 `matches: true`；现在用 `tools\verify-asar.mjs` 从暂存的 `app.asar` 里**实测** `app/game.html` 的字节数与 SHA-256，不一致直接报错。
2. 启动脚本 `开始游戏.cmd` 原先只比对引擎 exe 的体积来决定是否重新复制；新旧引擎体积相同（251,015,680 B），**已装过旧版的机器解压新 ZIP 后会继续跑旧游戏**。现在 `app\build-id.txt`（内容为 `app.asar` 的 SHA-256）随包分发，脚本用 `fc /b` 比对解压目录与 LocalAppData 里的标记，不同就重新复制。
   - 隔离的假 `%LOCALAPPDATA%` 实测：首次运行复制并启动；标记不同 + 运行库是旧的 → 刷新为新包并启动；无变化 → 不复制。三次 `--smoke-test` 均 success。用户的真实 LocalAppData 未被触碰。

## 5. 环境

- Node：`C:\Users\28459\.office-raccoon\agent\box-agent-runtime\runtimes\node\versions\node-v24.15.0-win-x64\node.exe`（在 PATH）。
- pnpm：原先 Windows 打包需要（electron-builder 会调 `pnpm list`）；Windows 打包版已删除（§9），现在不需要 pnpm。
- 打包命令（只剩 Android）：`powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1`（系统 JDK 25 + `packaging/android/toolcache/sdk`）。
- 测试浏览器：CentBrowser（`BROWSER_PATH` 可换）。

## 6. 验证

- 回归：`test2/4/5/8/9/10/11/12/13`、`test.mjs` 全部 exit 0；新增 `test14.mjs` 9/9（平飞取景不变、俯冲／半空改平视野、贴水、横幅文案与宽度、无页面错误）。
- Android：`packaging\android\refresh.ps1` → 40/40 静态校验通过，APK 内 `assets/www/index.html` = 根 HTML（`fcbcd39f…`）。
- Windows：`refresh.ps1` 真实成品冒烟 PASS（主启动 + 两进程高分 4321 持久化）；`portable\build-portable.ps1` 重打 ZIP；启动脚本更新路径见 §4。
- 截图：`validation/2026-12-20-raccoon/01…07`（01 修复前俯冲、02/03 修复后俯冲、04 修复前横幅、05/06 修复后横幅桌面／手机横屏、07 改平后）。

## 7. 本轮交付物

| 文件 | 大小 | SHA-256 |
| --- | --- | --- |
| `（电脑版）椎普：穿云越谷v1.2.html`（Windows 版网页） | 29,650,978 B | `752b576d0d0a602804f4a39d0823a3b1b1807e5adcba1d4c24401348d429a01c` |
| `deliverables/（安卓版）椎普：穿云越谷v1.2.apk`（Android 版，1.2.1 / versionCode 6） | 21,833,776 B | `436413b84487046f27e2197b41652d91197a4b2ec36f13cfceda579cb6a1e91f` |
| `deliverables/（电脑版）椎普：穿云越谷v1.2.exe`（Windows 单文件，WebView2 宿主） | 22,462,976 B | `4207c3e65b26d44ef520257a422e406a611c43aa3a1dfbef3f92fb30763e6dd4` |
| `deliverables/（Mac版）椎普：穿云越谷v1.2-工程.zip`（macOS 工程：网页 + WKWebView 宿主源码，未在 Mac 上构建） | 22,280,118 B | `823194d8eadd28938bc635ff2311fbf855b57396d5be18916e565ba547178ab4` |

- 第十三轮（§16）后的值如上；第十二轮是 HTML `baed8406…00cb2d`（29,650,963 B）、APK `f5ceced1…d650483`（1.2.0 / versionCode 5）；第十一轮是 HTML `57fbc573…ad53f2`（29,650,803 B）、APK `7d0b7de0…152363`（1.1.0 / versionCode 4）；第十轮是 HTML `26e18bf1…823457`（29,643,073 B）、APK `053643ef…39542f7`（1.0.2 / versionCode 3）；第九轮是 HTML `43bdbbe6…`（29,642,108 B）、APK `10574c82…`（1.0.1 / versionCode 2）；第八轮是 HTML `71e2acd8…`（29,576,986 B）、APK `62ec2e58…`；第七轮是 HTML `14a641c0…`、APK `a94d9cd9…`，均已作废。

- Windows 打包版（ZIP `0b2a4767…`，176,471,035 B）已按用户要求删除，见 §9。
- 用户需要做的：Android 覆盖安装新 APK；Windows 直接双击根 `（电脑版）椎普：穿云越谷v1.2.html`，或运行 `deliverables/（电脑版）椎普：穿云越谷v1.2.exe`。新 APK 的真机效果需要用户再确认。

## 8. 没有改／没有验证

- 没有改龙身、尾波、侧风、入水逻辑、默认 BGM、云、继续飞行等既有规则。
- `handoff-2026-12-19/` 是上一轮的最小合并包，本轮没有更新它；本轮改动直接在 `dragon-flight/src/` 与 `packaging/windows/portable/`。
- 新 APK／新 ZIP 没有在真机、真实显卡上跑过；无头 SwiftShader 的截图与指标不代表真实帧率与听感。
- 原 WorkBuddy 工作区 `C:\Users\28459\WorkBuddy\2026-12-18-22-34-21` 与原 DeepSeek 工作区都没有动。

## 9. 取消 Windows 打包版（2026-12-20，用户决定）

用户指示：在这个项目里删除 Windows 版；以后说“Windows 版”就是指根目录的 `椎普穿云越谷.html` 单文件。

- **已删除**：`deliverables/椎普穿云越谷-Windows-x64.zip`（176,471,035 B，`0b2a4767…`）与整个 `packaging/windows/`（Electron 45.8.2 打包工程、脚本、`开始游戏.cmd`、`node_modules`、`work` 缓存、`out/` 产物，`du` 约 1.9 GB）。删除前已确认游戏源码、测试与 `packaging/android/` 脚本都不引用它。
- **保留**：`deliverables/椎普穿云越谷.apk`（Android 版）、`packaging/android/`、游戏源码与测试、根 `椎普穿云越谷.html`。
- **约定**：本项目里“Windows 版”= 根目录 `椎普穿云越谷.html`（29,681,187 B，`fcbcd39f…`），在 Windows 上双击用浏览器打开即可，无需安装、无需联网，不再打包 Electron。
- §4 记录的启动脚本与 `build-portable.ps1` 修正随工程一并删除，不再适用；§5 的 pnpm 也不再需要。
- **项目外残留（2026-12-20 已按用户要求删除）**：桌面旧 ZIP `椎普穿云越谷-Windows-x64.zip`、`%LOCALAPPDATA%\Programs\ZhuipuChuanyunYuegu` 旧运行库（387 MB）。仍未动：`%APPDATA%\ZhuipuChuanyunYuegu`（Electron 用户数据，13 MB，含旧最高分）、原 DeepSeek 工作区与原 WorkBuddy 工作区。

## 10. 移动端主页 UI 与“暂停后返回主页”（2026-12-20，用户反馈）

用户反馈：

1. app 主页要滑动才能点到“开始游戏”；应合理安排移动端 UI 并禁用滑动。
2. 几个版本前，暂停后返回主页会转换镜头看向椎普的脸，并不会全局暂停游戏；应修复。

### 10.1 移动端主页（`src/index.template.html`）

- **复现**（`diag-mobile.mjs`）：手机横屏（844×390、800×360、915×412、667×375、740×360）下标题面板内容比 `max-height:94vh` 高 121–296 px，面板 `overflow:auto` 可滚动，“开始飞行”按钮在可见区域之外；1024×600 也溢出 99 px。
- **改法**：
  - 面板一律不滚动：`.panel{overflow:hidden;touch-action:none;overscroll-behavior:none}`，`html,body{overscroll-behavior:none}`。
  - 高度 ≤700 px：紧凑单栏（隐藏键盘提示 `.keys`，缩小龙图、标题、按钮）。
  - 高度 ≤520 px（手机横屏）：标题页改左右两栏——左栏龙图 + 标题 + 副标题，右栏模式、曲目、换一首、开始飞行、最高分（HTML 用 `.tcol` 包两栏，桌面布局不变）。
  - HUD 底栏限制宽度并让曲目名可省略，避免与“回溯”按钮重叠；窄屏下 `#btnSkill` 的缩小规则挪到基础规则之后（原位置被后面的同优先级规则覆盖，窄屏按钮一直是 78 px）。
- **结果**：8 种视口下面板溢出均为 0、开始按钮可见、面板不可滚动、HUD 不重叠；1280×720 桌面布局不变。

### 10.2 暂停后返回主页

- **世界与镜头**：第四轮“回到标题 → 继续飞行”已经让它冻结（`home()` 置 `canContinue=true`，`frame()` 的 `titleHold` 跳过 `step()`），镜头保持在龙身后方约 38 m 的追尾视角，不会转去看脸。这一部分本就是修复状态，本轮用 `test15.mjs` 固定下来。
- **音频（本轮修的）**：冻结标题页原先调用 `sfx.setState('title')` 后水/风噪声床回到满音量（`windMul=1`，实测 0.0083 → 0.0274），听起来“并没有全局暂停”。现在 `Sfx.setHold(v)` + `applyState()` 在 `state==='title' && hold` 时把噪声床按暂停处理（×0.3）；`home()` 传入 `resumable`，`start()` 清除。BGM 在标题/暂停时照常播放（既有设计）。**（已被第八轮 §11 取代：标题不再冻结，`hold` 已移除，噪声床随标题飞行正常驱动。）**
- **回归**：`test15.mjs` 10/10（8 种视口布局、面板不滚动、HUD 不重叠、回主页后世界/镜头冻结且镜头在龙身后、噪声床保持暂停音量、继续飞行可恢复、无页面错误）。

## 11. 主页不渲染、死亡黑屏、暂停回主页与标题龙图（2026-12-20，用户反馈）

用户反馈：

1. 桌面端原来在主页就开始加载游戏，现在却在点击开始游戏后才加载。
2. 死亡后会黑屏，应该转为看向头部的视角继续飞行。
3. 通过暂停返回主页同样会出现“暂停画面”，应该转为看向头部的视角继续飞行，并在点击继续飞行后从上次的数据开始计分。
4. 删除标题面板里“椎普”字样上方的龙图，优化排版。

### 11.1 根因：环绕镜头下相机变成 NaN（第 1、2 条）

- 第六轮加的俯冲镜头下限写成 `want.y = Math.max(want.y, clearY * b)`。标题/结算用环绕镜头（`b = 0`），此时 `sightLineFloor()` 没有需要越过的龙身，返回 `-Infinity`，`-Infinity × 0 = NaN`，`Math.max(want.y, NaN)` 得到 `NaN`，相机位置与朝向随之变成 `NaN`，场景不渲染（主页空白、死亡后黑屏），直到进入游玩（`b = 1`）才恢复。
- 修复：只有 `Number.isFinite(clearY)` 为真才应用下限（硬下限同理）；`sightLineFloor()` 在 `span ≤ 1` 时直接返回 `-Infinity`。
- 回归：`test13` 的 `initialTitleRendersAndFlies`、`deathShowsHeadViewNotBlack`；`test15` 的 `titleSceneRendersAndFlies`（8 种视口）与 `deathShowsHeadViewNotBlack`——都检查相机位置/朝向有限、镜头在龙前方（看头部视角）、场景在飞。

### 11.2 暂停 → 回主页：标题继续飞，继续飞行恢复存档（第 3 条）

- 第四轮的“回到标题 → 继续飞行”是把整个世界冻结在标题页（用户看到的就是一张暂停画面）。现改为：
  - `home()`（从暂停返回）：把本局数据存进 `S.snap`（`snapshotRun()`：位置、速度、风息、生命、灵珠、风环、里程、奖励、连击、冷却、无敌、贴水状态、回溯历史等），标题页照常进入环绕镜头的演示飞行；`frame()` 不再对标题做冻结。
  - `start()` 在“继续飞行”时调用 `restoreRun(S.snap)`：回到暂停时的位置与数据（龙身沿当时航向重置，`world.restoreAfter()` 让前方的收集物重新可收集），然后从上次的数据继续计分；不重置、不换天气、不换曲目。
  - 死亡（`gameOver()`）清掉存档；死亡后回主页是普通演示飞行，按钮为“开始飞行”。暂停期间正在回溯时先 `finishRewind()` 再存档。
- 音频随标题飞行正常驱动；第七轮的 `Sfx.setHold()` 已移除。
- 回归：`test13` 15/15（标题继续飞且镜头在龙前方、存档数据、继续飞行后的位置/数据/天气/分数/回溯历史、死亡后重置、Q 复活后仍可继续）；`test15` 11/11。

### 11.3 标题面板去掉龙图（第 4 条）

- 删除 `<img id="art">` 与相关 CSS；`build.mjs` 只在模板仍含占位符时才内联 `assets/dragon.webp`。
- 排版：恢复单栏结构；高度 ≤700 px 紧凑单栏（隐藏键盘提示），≤520 px（手机横屏）居中紧凑单栏，≤340 px 再隐藏副标题与“上次最高分”；面板一律不滚动。

### 11.4 测试改动

- `test11.mjs`：噪声床测量改为先把循环停在 `paused` 并强制 `windMul = 1`（标题不再冻结）。
- `test4.mjs`：每次“换一首/新局”抽取前把当前曲目移出洗牌袋。测试里 40 次“只抽不播”会让下一次抽取偶尔落在正在播放的曲目上，`playTrack()` 视为“已在播放”不换曲，等待超时；这是与本轮改动无关的偶发问题。


## 12. 血条图标、手机图标、名称与版本（2026-12-20，用户提供 4 张图）

用户要求：

1. 手机端图标换成提供的第 1 张图。
2. 双端右上角血条的三个槽位，从 4 张里任选 3 张按喜欢的顺序填入并固定。
3. 手机端名字改成“椎普：穿云越谷”；版本号小步更新（不到 2.0.0），由我决定；以后每次更新也由我决定版本号。
4. （可选）研究电脑端单文件 .exe 如何把包体做到接近 30 MB。

### 12.1 选图与抠图

- 血条从左到右：第 2 张（3/4 侧脸、开心）→ 第 1 张（正面、平静）→ 第 3 张（闭眼、晕）。第 4 张是双人构图且背景带纹理，不适合做小图标，未用。
- 抠图：`dragon-flight/tools/make_life_icons.py`（Pillow + numpy + scipy）。把与边框连通的全白区域判为背景并透明化（脸部被黑色描边包围，不会被误删），裁切、缩放、居中，底部 13% 高度做 alpha 渐隐以免露出裁切线；第 2 张只保留最大连通块，去掉会被裁成碎片的闪光。
- 产物：`assets/lives/life1.png`、`life2.png`、`life3.png`（128×128 透明 PNG）、`head_front.png`（第 1 张的完整抠图，供手机图标用）、`preview.png`；原图在 `assets/lives/src/`。
- 接入：`main.js` 的 `LIFE_IMGS`（`__LIFE1__`…`__LIFE3__`）按槽位顺序内联，`build.mjs` 内联三张 PNG，`#lives img` 为 44 px（窄屏 34 px）。掉命时对应槽位仍是 `.lost`（变淡 + 灰度），从右往左依次变灰。

### 12.2 手机图标

- `packaging/android/design/make_brand_assets.py` 的图标部分改用 `head_front.png`：自适应前景（432×432，头像 236 px，位于 66dp 安全区内）、纯白背景层、单色层；传统 mipmap 图标（圆角方形 / 圆形，白底）。启动图（splash）当时仍用原来的 `title_art.webp`（第十轮已删，见 §13）。预览按启动器真实可见区域（72/108）裁切。

### 12.3 名称与版本

- `strings.xml`：`app_name` / `splash_desc` = 椎普：穿云越谷（`splash_desc` 第十轮已删）。
- `AndroidManifest.xml`：`versionCode` 1 → 2，`versionName` 1.0.0 → 1.0.1（图标、名称、血条图，属于小改动）。`verify.ps1` 的包名 / 版本 / 标签校验同步。
- **版本号约定（用户要求长期执行）**：以后每次更新由我自行决定版本号并写入 Manifest 与文档；改动小升 patch（如 1.0.1），有功能变化升 minor（如 1.1.0），不到 2.0.0 不升 major；每次 `versionCode` 至少 +1（保证能覆盖安装）。当前 1.2.1 / 6。

### 12.4 研究（可选事项 4）

- 报告：`research/single-exe-size_final.md`（计划：`research/research_plan_single-exe-size.md`）。结论：用系统 WebView2 的宿主（Tauri / Wails / 原生 WebView2）可把单文件 exe 做到约 25–33 MB；本机实测当前 HTML 压缩后 21.3–21.6 MB。未做原型。
## 13. 启动黑幕 + 毛玻璃加载、灵珠与云的风息、副标题删除（2026-12-20，用户反馈）

用户要求：

1. 删除移动端现有启动图，换成黑幕 loading（可自行发挥，例如毛玻璃过渡）。
2. 增加碰到灵珠的风息数值，增加接触云时的数值增长。
3. 删除「驾椎普穿越壮丽峡谷与层层云海」那行字。

### 13.1 启动：黑幕 → 毛玻璃 → 标题（仅触屏端）

- Android 原生层（`packaging/android`）：不再有启动图。`MainActivity.buildSplashView()` 返回纯黑 `View`；`values/styles.xml` 的 `windowBackground`/`colorBackground` 与 `values-v31` 的 `windowSplashScreenBackground` 都改为 `@color/boot_black`（`#000000`，原 `sky_deep` 已删），`windowSplashScreenAnimatedIcon` 改为全透明的 `@drawable/splash_blank`（Android 12+ 系统启动不再显示图标）；WebView 背景也改黑。
- 已删除：`drawable-nodpi/splash_logo.png`、`design/preview/splash_preview.png`、`design/title_art.webp`（启动图的源素材）、`strings.xml` 的 `splash_desc`。`design/make_brand_assets.py` 现在只生成启动器图标（不再需要 numpy 与字体）。
- 页面层（`src/index.template.html` + `src/main.js`）：新增 `<div id="boot">`（黑底、居中「加载中」，`z-index:99`）。只在触屏端启用（`touchMode`）；桌面端脚本直接移除该节点，桌面行为不变。
- 时序：原生黑幕在页面加载完成时 320 ms 淡出，露出页面自己的黑幕「加载中」；标题淡入完成（`S.fade>=1`）后 `bootTick()` 加 `.glass`（背景过渡到 `rgba(6,8,14,.36)` + `backdrop-filter: blur(18px) saturate(1.2)`，文字隐去），420 ms 后加 `.gone`（不透明度 → 0、模糊 → 0，0.9 s）并停止。观感是「黑幕 → 压暗的毛玻璃场景 → 清晰标题」。
- 坑：`#boot span` 的 `bootpulse` 关键帧在动画 `opacity`，CSS 动画的优先级高于普通声明，只写 `#boot.glass span{opacity:0}` 不会生效（文字会一直闪到遮罩淡出）。必须同时写 `animation:none`。

### 13.2 风息

- 新增 `WIND_ORB = 0.05`：`world.collect()` 收集灵珠时 `addWind(WIND_ORB)`（原来灵珠只加分与连击，不加风息）。已加入 `tune`。
- `WIND_CLOUD` 0.16 → 0.24：云内每秒 +0.24（含被动 +0.02/s，合计 0.26/s），仍是 `if(c>.5) addWind(WIND_CLOUD*dt)` 的线性来源。`WIND_GATE = 0.30`、`WIND_TIME = 0.02` 不变。
- `test9.mjs` 的 `cloudWindIsLinear` 改为按 `tune` 里的 `expectedPerSec`/`passive` 计算期望值，不再写死旧值。

### 13.3 副标题

- 删除标题面板的 `<p class="sub">驾椎普穿越壮丽峡谷与层层云海</p>` 及 `.sub` 的全部 CSS；短屏 `@media (max-height:340px)` 改为隐藏 `.best.prev`。

### 13.4 版本与验证

- 版本 1.0.1 → **1.0.2**（versionCode 2 → 3）：小改动，按约定升 patch。
- 构建 `26e18bf1…823457`（29,643,073 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16` 全部 exit 0。新增 `test16.mjs`（8 checks）：灵珠 +0.05、云内 0.26/s、副标题已删、桌面无 `#boot`、触屏黑幕含「加载中」→ `.glass` → 最终隐藏、0 pageerror；截图 `validation/2026-12-20-raccoon-r10/rev10-boot-glass.png`、`rev10-boot-fade.png`（毛玻璃阶段与淡出阶段）。
- APK `053643ef…39542f7`（21,829,679 字节），40/40 静态校验；未在真机或模拟器上运行（本工作区工具链没有模拟器镜像）。
## 14. 圆环式新手教程、Safari 兼容、灵珠碰撞箱、继续飞行天气与横幅文案（2026-12-20，用户反馈）

用户要求：

1. 模仿初次启动的圆环标识，把穿云和游泳也加入新手教程，移动端额外把在高空可以加速加入新手教程；拒绝一行字横幅的新手教程。
2. 对 Safari 浏览器进行优化，这个浏览器打不开这个 html 游戏。
3. 增加灵珠的碰撞箱，因为吃到灵珠有点难。
4. 修复点击继续飞行发生异常的天气切换的问题。
5. 检查所有含有"·"的横幅提示，改成国风表述，不要使用"·"。
6. 按住鼠标左键可以像 Shift 一样加速，写进新手教程（移动端不要写入）。

### 14.1 圆环式新手教程（`src/main.js` + `src/index.template.html`）

- `#coach`：与首启风环/灵珠圆环（`#marker`）同款的虚线旋转圆环，内嵌 SVG 图标，下方是标题纸牌与说明纸牌（与 HUD 统计牌同款的纸色 + 墨线）。一次只显示一个，优先级 戏水 > 凌空 > 穿云 > 按住左键。
- 四个主题（`COACH`）：

| 主题 | 标题 / 说明 | 平台 | 出现条件 | 学会 |
| --- | --- | --- | --- | --- |
| `water` | 戏水 / 俯冲贴水，踏浪无伤 | 双端 | 在河面上方、高度 < 46 m 且未入水；圆环落在前方水面 | 入水 |
| `high` | 凌空 / 飞越石峰，御风疾行 | 仅触屏 | 距自动加速高度（最高石柱 + 18 m）不足 14 m；圆环在龙头正上方 | 自动加速触发 |
| `cloud` | 穿云 / 穿入云中，风息自生 | 双端 | 前方 40–420 m 有云且投影在屏内；圆环落在云上 | 进入云层 |
| `mouse` | 按住左键 / 消耗风息，借风疾行 | 仅桌面 | 飞出 260 m 后且风息 ≥ 1 档；圆环跟随鼠标 | 按住左键 0.5 s，或用 Shift 加速 1.5 s |

- 每个主题只教一次，记在 `localStorage['zhuipu-coach-v1']`；网址加 `?coach=1` 可重播。显示满 5 s（鼠标 7 s）也算学会。
- 第一次真正做出动作时不再弹横幅，而是把圆环锁在龙头上几秒并换成结果说明（入水 3.2 s「踏浪而行，百害不侵」；自动加速 2.4 s）；之后横幅恢复。
- 删除了开局横幅「跟着金色灵珠飞，穿过青色风环加速」——首启的风环/灵珠圆环继续承担。
- 圆环位置限制在 HUD 行之下、左右各留 120 px，避免压住暂停/静音与回溯按钮。

### 14.2 Safari

- 用 Playwright 的 WebKit 27.2（Safari 同内核）实测：桌面与 iPhone 配置下成品都能正常加载、渲染、开始游戏，无报错。该构建没有 `AudioContext`，音频路径无法在此验证。
- 所以"打不开"不是现代 WebKit 内核的问题。常见原因是两类：iPhone/iPad 的文件预览不执行脚本；旧版 Safari 没有 WebGL2 时 three.js 直接抛错、页面失效。
- 改动：
  - WebGL2 不可用时显示说明（`#fatal`）并隐藏标题面板，不再白屏。
  - 加 `<noscript>` 提示（脚本被禁用时说明原因与替代办法）。
  - 画布与 HUD 不再依赖 `inset` 和 `100vh`（旧 Safari 无 `inset`；iOS Safari 的 `100vh` 高于可见区域，会拉伸画面）。
  - `-webkit-text-size-adjust:100%`：禁止移动端浏览器自动放大文字（实测会把圆环说明放大 1.7 倍并挤出屏幕）。
  - 音频解锁增加 `touchend` / `click`（iOS 只认这两个手势）；`decodeAudioData` 兼容回调写法；禁 `gesturestart` 捏合缩放。
- iOS 的系统限制：Safari 不能打开本地 HTML 文件，只能放到网址上打开或用 Android APK。

### 14.3 灵珠碰撞箱

- `world.js` 新增 `ORB_PICK = { x: 9, y: 7.5, z: 8 }`（米）。原来是以龙头为球心、半径约 5.5 m 的球，且只判当前帧位置；现在是以龙头为中心的椭球，并沿飞行方向在上一帧与当前帧之间做扫掠，低帧率高速时不会从灵珠中间穿过去。已加入 `tune.ORB_PICK`。

### 14.4 继续飞行的天气

- 根因：暂停 → 回到标题后，标题页的演示飞行会继续往前飞，而天气按飞行距离计算；点「继续飞行」回到存档位置时，天色会从演示飞行到的地方跳回存档处。
- 修复：有存档在标题页时，天气固定按存档位置计算（`applyPalette(S.mode === 'title' && S.snap ? -S.snap.z : -S.z)`），继续飞行前后天色不变。

### 14.5 鼠标左键加速（桌面）

- 按住鼠标左键与 Shift 等效：`S.mouseDown`（仅 `pointerType === 'mouse'` 且左键），`holdBoost = shiftDown || S.mouseDown` 参与加速、风息消耗、归零锁定、被动回填与前爪第三姿态；松开、窗口失焦、暂停、回到标题时清除。触屏与笔不触发。标题页键位说明改为「按住 Shift 或 鼠标左键 消耗风息加速」，触屏端隐藏整段键位说明（`html.touch`）。

### 14.6 横幅文案（去"·"，国风）

| 位置 | 原文 | 现文 |
| --- | --- | --- |
| 风息升档 | 风息 · N 档 | 风息渐盛，已入四档 |
| 穿过风环 | 风环 · 加速! | 借风疾行 |
| 入水 | 贴水戏浪 · 无敌 | 踏浪无伤 |
| 手机高空自动加速 | 高空疾风 · 自动加速 | 凌虚御风 |
| 回溯 | 空间环 · 回溯 5 秒 | 空间环动，回溯五秒 |
| 撞击 | 撞到了! 剩余 N 次 · 按 Q 回溯 | 撞上了！尚余二命，按 Q 回溯（触屏端不带 Q 提示） |
| 撞击（自在模式） | 撞到了! | 撞上了！ |
| 风息档位（HUD） | N 档 · 自动 | N 档（自动） |
| 曲目名 | 曲名 · 艺术家 | 曲名　艺术家 |
| 页面标题 | 椎普 · 穿云越谷 | 椎普：穿云越谷 |
| 标题页键位说明 | … · … | 改用逗号 |
| Android 首启指南 | 全程离线 · 最高分自动保存在本机 | 全程离线，最高分自动保存在本机 |

### 14.7 版本与验证

- 版本 1.0.2 → **1.1.0**（versionCode 3 → 4）：新增教程与操作方式，按约定升 minor。
- 构建 `57fbc573…ad53f2`（29,650,803 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16/17` 共 14 个脚本全部 exit 0。新增 `test17.mjs`（18 checks）：灵珠碰撞箱、继续飞行天气、鼠标左键加速与圆环、穿云/戏水/凌空圆环与首次不弹横幅、横幅无"·"、WebKit 桌面/iPhone 可运行、无 WebGL2 与无脚本时的提示。
- APK `7d0b7de0…152363`（21,833,777 字节），40/40 静态校验；未在真机或模拟器上运行。截图 `validation/2026-12-20-raccoon-r11/`。
## 15. 灵珠判定再加大（撞墙判定不动）、俯冲时后腿姿态、随机起点（2026-12-20，用户反馈 + 截图）

用户要求：

1. 调大龙对灵珠的判定，不要同时提高撞墙判定。
2. 俯冲时后腿仍是第二套动作，应当类似前爪的状态。
3. 首次启动不再是同样的起始点，应当随机，增加每次重新打开游戏的惊喜感。

### 15.1 灵珠判定

- `ORB_PICK` 由 `{ x: 9, y: 7.5, z: 8 }` 加大为 `{ x: 12, y: 10, z: 9 }`（米）。撞墙判定完全没有动：`world.collide()`、它的 1.1 m 调用半径、地形与石柱半径都保持原样。
- 证据：`test18` 在固定世界里对 `collide(x, 52, z, 1.1)` 取指纹（12,261 个探测点命中 4,671 个；18 根石柱的边界探测 17 通过 / 1 被相邻碰撞体覆盖），改动前后完全一致。基线由 `tools/find-starts.mjs` 在改动前打出。

### 15.2 俯冲时后腿

- 根因：后腿的"第二套动作"是鳍式姿态（后爪向后收成鳍状），按 26–34 秒的随机节奏出现；俯冲时它不退出。
- 修复：`dragon.js` 增加 `DIVE_VY = -10`（米/秒）；下沉速度超过它就算俯冲，此时后腿退出鳍式、像前爪一样自然下垂；按住 Shift / 鼠标左键加速时仍然强制鳍式。拉升后恢复原节奏。

### 15.3 随机起点

- `main.js` 新增 `START_Z`：每次打开页面随机选一段峡谷作为起点。四个时段（晨曦 / 正午 / 黄昏 / 月夜）各 86 个候选位置，共 344 个，都落在时段内不混色的稳定段；同一次打开里的所有局共用这个起点。
- 候选位置的前方 400 米中央走廊全部畅通（`test18` 逐一验证 344 个）。
- `?start=<米>`（或旧的 `?z=`）固定起点；全部回归脚本都加了 `&start=0`。
- 死亡后再飞仍在同一地点开始；暂停回标题后继续飞行回到存档位置，都不受影响。

### 15.4 版本与验证

- 版本 1.1.0 → **1.2.0**（versionCode 4 → 5）：随机起点是新功能，按约定升 minor。
- 构建 `baed8406…00cb2d`（29,650,963 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16/17/18` 共 15 个脚本全部 exit 0。新增 `test18.mjs`（11 checks）：灵珠判定、撞墙指纹、俯冲/拉升/加速时的后腿姿态、起点的固定/共享/随机/走廊。
- APK `f5ceced1…d650483`（21,833,775 字节），40/40 静态校验；未在真机或模拟器上运行。截图 `validation/2026-12-20-raccoon-r12/`（平飞鳍式 vs 俯冲）。
## 16. 最高分显示规则、贴水浪花加大、死亡后后腿姿态（2026-12-20，用户反馈 + 截图）

用户要求：

1. 三端把首次打开时"椎普上次游历的最高分"改为 106905，死亡后改为死亡时的分数；把"玩家最高分"的文本改成"本次启动游戏后的最高分"。
2. 贴水状态的浪花再大一点。
3. 死亡后有概率后腿仍是加速状态的鳍式动作，然而此时是缓慢状态，应当让后腿使用正常的动作。

### 16.1 最高分

- 页面与 APK 共用同一份 HTML，改一处三端生效。
- "椎普上次游历的最高分"现在是**最近一次死亡的分数**：新键 `zhuipu-last-score` 没有值时显示预设 `FIRST_PREV_BEST = 106905`；每次 `gameOver()` 把它改成那一局的分数并写入 `localStorage`，重新打开后保留。
- "玩家最高分"标签改为"本次启动游戏后的最高分"，数值仍是 `S.best`（本次打开页面以来的最高分，重新打开清零）。
- 旧的 `zhuipu-prev-best` / `bailong-best`（历史最高分及其迁移）不再读写，存储里的旧值原样保留。`test10.mjs` 按新规则重写（7 checks）。

### 16.2 贴水浪花

- `splash.js` 的贴水分支：船首浪与尾浪的目标半径 ×1.5（3.6–6.4 → 5.4–9.6），起始半径 ×1.5，寿命略延长；飞沫尺寸 ×1.5（0.14–0.36 → 0.21–0.54）、上扬速度 4–11 → 6–16.5、横向更散；环带加厚（`RingGeometry(0.64, 1.0)` → `(0.5, 1.0)`）。入水瞬间的爆发不变。
- 实测（贴水 3 秒）：最大目标半径 6.37 → 9.59，最大飞沫尺寸 0.36 → 0.53，最大上扬速度 10.9 → 16.5。

### 16.3 死亡后后腿

- `dragon.js` 增加 `SLOW_SPEED = 30`（米/秒）：速度低于它（结算时约 20、回溯过程中为 0、刚撞到东西减速时）后腿不使用鳍式姿态，改为自然下垂；正常飞行、俯冲与按住加速的规则不变（第十二轮）。
- `test19.mjs`：飞行中鳍式系数 1.0 / 1.0，死亡后速度 20 时 0.01 / 0。

### 16.4 版本与验证

- 版本 1.2.0 → **1.2.1**（versionCode 5 → 6）：显示规则调整与两处修正，按约定升 patch。
- 构建 `752b576d…29a01c`（29,650,978 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16/17/18/19` 共 16 个脚本全部 exit 0。
- APK `436413b8…6a1e91f`（21,833,776 字节），40/40 静态校验；未在真机或模拟器上运行。截图 `validation/2026-12-20-raccoon-r13/`。
## 17. Windows 单文件 exe（2026-12-20，用户要求）

用户要求：把 HTML 封装成 exe，大小不超过 40 MB。

### 17.1 成品

- `deliverables/（电脑版）椎普：穿云越谷v1.2.exe`：22,462,976 字节（21.42 MiB），SHA-256 `4207c3e6…63e6dd4`。内嵌的页面就是根目录的网页成品（`752b576d…29a01c`，29,650,978 字节）。
- 工程在 `packaging/win-exe/`：`src/Program.cs`（宿主）、`src/app.manifest`、`src/app.ico`（由安卓图标生成）、`build.ps1`、`vendor/`（Microsoft.Web.WebView2 1.0.3124.44 的 NuGet 包与解压文件）、`README.md`。

### 17.2 做法

- 宿主是 .NET Framework 4.x 的 WinForms 程序，用 Windows 自带的 `csc.exe` 编译（x64，不依赖 .NET SDK）。
- 页面用 deflate 压到 21,568,751 字节，连同 `Microsoft.Web.WebView2.Core.dll`（631 KB）和原生 `WebView2Loader.dll`（166 KB）作为资源内嵌进 exe，运行时解压到内存。
- 页面通过拦截 `https://app.local/` 的请求提供，运行在稳定的 https 原点上，localStorage 可用（最高分、圆环教程记录）。没有用 `NavigateToString`（2 MB 上限、没有原点），也没有用 WebView2 的 WinForms/WPF 控件（它会在 exe 旁自动建 `.WebView2` 配置目录）。
- `WebView2Loader.dll` 解压到 `%LOCALAPPDATA%\ZhuipuChuanyunYuegu\bin` 并按绝对路径预加载，exe 旁不产生文件。浏览器配置与存档在 `%LOCALAPPDATA%\ZhuipuChuanyunYuegu\WebView2`。
- 运行需要系统的 Edge WebView2 运行时，缺失时弹出说明和下载页。未签名，SmartScreen 可能拦截。

### 17.3 验证

- 程序内自检（`--selftest=<目录> [--userdata=<目录>]`）：页面加载、标题页、随机起点、开始游戏、死亡结算均正常；WebGL2 与 AudioContext 可用；`origin` 为 `https://app.local`；截帧画面正常。
- 跨进程存档：第一次运行显示预设 106905，死亡后存下 271；第二个进程标题页显示 271。
- exe 旁不产生文件。
- 没验证的：没有在真实桌面上用鼠标键盘完整试玩；没有在 Windows 10 或缺少 WebView2 运行时的机器上测过；音频只确认了 AudioContext 存在。

### 17.4 文件名变动（用户操作）

- 用户把根目录网页成品改名为 `（电脑版）椎普：穿云越谷v1.2.html`、把 APK 改名为 `deliverables/（安卓版）椎普：穿云越谷v1.2.apk`（内容未变，哈希与第十三轮一致）。
- 构建脚本仍按旧名工作：`dragon-flight/build.mjs` 输出 `../椎普穿云越谷.html`，`packaging/android/lib.ps1` 的 `DefaultHtml` 读同名文件。**下次重新构建会生成旧名文件，改名后的网页不会自动更新**；需要统一命名时再改脚本。
- `packaging/win-exe/build.ps1` 取根目录下最新的 `*.html`，exe 名沿用它的文件名。
## 18. 构建脚本跟随网页文件名、macOS 版本（2026-12-20，用户要求）

用户要求：

1. 按上一轮的建议，让构建脚本自动跟随改名后的网页。
2. 开发 macOS 可玩的版本（本地程序或 Safari 兼容版本）。

### 18.1 构建脚本跟随文件名

- 用户把根目录网页成品改名为 `（电脑版）椎普：穿云越谷v1.2.html`、APK 改名为 `deliverables/（安卓版）椎普：穿云越谷v1.2.apk`（内容未变）。
- `dragon-flight/build.mjs`：成品写回根目录下名为"（电脑版）…"的那个网页；没有时退回旧名 `椎普穿云越谷.html`。
- `packaging/android/lib.ps1`：新增 `Resolve-WorkspaceHtml`，同一规则解析 `DefaultHtml`（`build.ps1` / `verify.ps1` 不传 `-HtmlPath` 时使用）。
- `packaging/win-exe/build.ps1`：同一规则。
- 验证：`node build.mjs` 写回 `（电脑版）椎普：穿云越谷v1.2.html`（哈希仍为 `752b576d…29a01c`），根目录没有生成旧名文件；`Get-AndroidPaths` 的 `DefaultHtml` 指向同一个文件。网页内容没变，所以 HTML / exe / APK 都没有重打。

### 18.2 macOS：Safari 兼容（已在 WebKit 上验证）

- 新增 `dragon-flight/test20.mjs`（13 checks）：Playwright 的 WebKit（Safari 内核）配 macOS Safari 的 UA、1440×900、Retina 2 倍，页面从磁盘直接打开（`file://`，等同双击）。全部通过：标题页、预设 106905、画布与窗口同尺寸、实时飞行、鼠标转向、按住左键加速、键盘 P 暂停/继续与 Q 回溯、圆环教程、死亡结算显示本局分数、刷新后存档保留、窗口缩放、无报错。
- 这台机器上的 WebKit 构建没有 `AudioContext`，音频路径无法在此验证。
- 没有在真实的 Mac 和真实的 Safari 上运行过。

### 18.3 macOS：本地程序工程（未实测）

- `packaging/macos/`：`Sources/main.swift`（WKWebView 宿主，自定义协议 `zhuipu://app/index.html`）、`Info.plist`、`build.sh`、`AppIcon.icns`、`README.md`。
- 构建：macOS 11+，安装 Xcode 命令行工具后运行 `./build.sh`，得到 `build/椎普穿云越谷.app`（约 30 MB，页面未压缩放入）。
- 交付包：`deliverables/（Mac版）椎普：穿云越谷v1.2-工程.zip`（22,280,118 字节），内含网页成品与工程，目录结构与项目一致。
- **没有在 Mac 上编译或运行过**：Windows 上没有 Apple 编译器和 SDK；只做了结构检查（`Info.plist` 可解析、`bash -n` 通过、Swift 源码括号配平）。
- 游戏内容未变，APK 仍是 1.2.1 / versionCode 6。
