# 椎普穿云越谷 · 工作区（DeepSeek 接手 → Raccoon 第六轮）

> 接手整理时间：2026-12-19；第四轮修改与 APK/Windows 封装于同日 21:05 完成；**Android 17 启动闪退与 Windows 解压后打不开分别在 21:36 / 21:53 热修**。  
> 原项目工作区：`C:\Users\28459\WorkBuddy\2026-12-18-22-34-21`（未改动）  
> 原 WorkBuddy 会话：`c42f21cf-e9af-413a-8a5a-319da6f916f3`，标题「从零开始开发白龙飞行3D小游戏」，原模型 `minimax-m4`  
> 当前工作区：`C:\Users\28459\RaccoonWork\zhuipu-game`（2026-12-19 23:14 起；由 DeepSeek 工作区 `C:\Users\28459\Documents\deepseek-harness\default-workspace` 的项目部分复制而来并做成自包含，原工作区保持不动）  
> **第六轮（2026-12-20）**：用户确认 Windows 与 Android 均能正常运行后，修「俯冲时尾巴挡视野」与「潜水横幅太长」并重打安装包，见 [`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md)。**同日按用户要求删除了 Electron 打包的 Windows 版**：本项目里「Windows 版」= 根目录 `椎普穿云越谷.html` 单文件（双击用浏览器打开）。**第七轮（同日）**：修「移动端主页要滑动才能点到开始」与「冻结标题页噪声床未暂停」，见同文件 §10。**第九轮（同日）**：血条三槽换成用户提供的图（开心 → 平静 → 晕）、手机图标换成第 1 张、应用名改为「椎普：穿云越谷」、版本 1.0.1；另附「单文件 .exe 体积」研究报告，见同文件 §12。**第八轮（同日）**：修「主页不渲染／死亡后黑屏」（环绕镜头下相机变成 NaN）、「暂停回主页」改为标题继续飞并在继续飞行时恢复存档、删除标题龙图，见同文件 §11。**第十轮（同日）**：删除移动端启动图，改为黑幕「加载中」+ 毛玻璃过渡；灵珠 +0.05 风息、云内风息 0.16→0.24；删除副标题那行字；版本 1.0.2，见同文件 §13。**第十一轮（同日）**：圆环式新手教程（穿云、戏水、移动端凌空、桌面端按住左键）、Safari 兼容、灵珠碰撞箱加大、继续飞行天气不再跳变、横幅去"·"改国风；版本 1.1.0，见同文件 §14。**第十二轮（同日）**：灵珠判定加大（撞墙判定不变）、俯冲时后腿不再收成鳍式、每次打开页面随机起点；版本 1.2.0，见同文件 §15。**第十三轮（同日）**：最高分显示规则（首次打开 106905、死亡后为本局分数、标签改名）、贴水浪花加大、死亡后后腿回到正常姿态；版本 1.2.1，见同文件 §16。**同日**：把网页成品封装成 Windows 单文件 exe（22,462,976 字节，WebView2 宿主），见同文件 §17。**同日**：构建脚本改为跟随改名后的网页；新增 macOS 版本（Safari 兼容已在 WebKit 上验证，另附未实测的 WKWebView 本地程序工程），见同文件 §18。

## 先看这几份

- **开发、构建、架构与踩坑**：[`dragon-flight/README.md`](dragon-flight/README.md)
- **原用户的 8 条提示词（原文完整摘录）**：[`PROMPTS.md`](PROMPTS.md)
- **原模型留下的记忆（更新到第五轮）**：[`.workbuddy/memory/2026-12-18.md`](.workbuddy/memory/2026-12-18.md)
- **DeepSeek 修改记录 / 给原负责模型的备注**：[`dragon-flight/DEEPSEEK_NOTES.md`](dragon-flight/DEEPSEEK_NOTES.md)
- **Raccoon 第六轮修改记录（最新，2026-12-20）**：[`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md)
- **单文件 .exe 体积研究（2026-12-20）**：[`research/single-exe-size_final.md`](research/single-exe-size_final.md)
- **给原模型的最小可拷贝合并包**：[`handoff-2026-12-19/`](handoff-2026-12-19/)（累计四轮的改动源码 + 新测试 + 最终 HTML + 合并说明 + SHA-256 清单）
- **可直接打开的游戏成品**：[`（电脑版）椎普：穿云越谷v1.2.html`](（电脑版）椎普：穿云越谷v1.2.html)（**29,650,978** 字节，SHA-256 `752B576D0D0A602804F4A39D0823A3B1B1807E5ADCBA1D4C24401348D429A01C`）
- **APK 封装工程与产物**：[`packaging/android/`](packaging/android/)（详见下文「第四轮交付物」与 `packaging/android/README.md`）。Windows 版 = 根目录 HTML 单文件（Electron 打包工程已删除）
- **最新改动截图**：[`dragon-flight/validation/2026-12-20-raccoon/`](dragon-flight/validation/2026-12-20-raccoon/)（第六轮：修复前后俯冲与横幅）；上一轮：[`2026-12-19-revision4/`](dragon-flight/validation/2026-12-19-revision4/)
- 旧轮截图：[`validation/2026-12-19-revision3/`](dragon-flight/validation/2026-12-19-revision3/)；[`validation/2026-12-19-revision/`](dragon-flight/validation/2026-12-19-revision/)；接手冒烟：[`validation/verify-title.png`](dragon-flight/validation/verify-title.png)
- **跨 Harness 交接入口**（2026-12-19 22:55）：[`NEXT-HARNESS-START-HERE.md`](NEXT-HARNESS-START-HERE.md) 与可直接粘贴的 [`NEXT-HARNESS-PROMPT.txt`](NEXT-HARNESS-PROMPT.txt)
- **可上传的源码/上下文交接包**：`next-harness-handoff-2026-12-19.zip`（101.9 MiB，2026-12-19 22:58 的快照；**本副本未复制**，需要时在原 DeepSeek 工作区取；本副本直接作为项目根使用）

## 当前进度

### macOS 版本（2026-12-20）

- **Safari 兼容**：直接用 Safari 打开根目录的 `（电脑版）椎普：穿云越谷v1.2.html` 即可。已在 WebKit 内核（Safari 同内核）上用 macOS Safari 的配置验证完整流程（`dragon-flight/test20.mjs` 13/13）；没有在真实的 Mac 和 Safari 上运行过。
- **本地程序（未实测）**：[`packaging/macos/`](packaging/macos/) 是用系统 WKWebView 的 Swift 宿主工程，在 Mac 上装好 Xcode 命令行工具后运行 `./build.sh` 即可得到 `椎普穿云越谷.app`。这份工程没有在 Mac 上编译或运行过。
- 交付包：[`deliverables/（Mac版）椎普：穿云越谷v1.2-工程.zip`](deliverables/（Mac版）椎普：穿云越谷v1.2-工程.zip)（22,280,118 字节，含网页成品与工程）。

### Windows 单文件 exe（2026-12-20）

把网页成品封装成一个 exe：`deliverables/` 下的 `（电脑版）椎普：穿云越谷v1.2.exe`，22,462,976 字节（21.42 MiB），内嵌的就是根目录那份 HTML（`752b576d…29a01c`）。宿主用系统的 Edge WebView2，页面通过 `https://app.local` 原点提供，存档可用；工程在 [`packaging/win-exe/`](packaging/win-exe/)。详见 [`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md) §17。

### 第十三轮（2026-12-20 用户反馈 + 截图）— 已完成

1. **最高分显示规则**（页面与 APK 共用同一份 HTML，三端一起生效）："椎普上次游历的最高分"首次打开显示 106905，之后每次死亡改为那一局的分数（存在 `zhuipu-last-score`，重新打开保留）；"玩家最高分"标签改为"本次启动游戏后的最高分"，数值仍是本次打开以来的最高分。
2. **贴水浪花加大**：浪花环与飞沫的尺寸放大约 1.5 倍、飞沫上扬更高、环带加厚（实测最大环半径 6.37 → 9.59、飞沫 0.36 → 0.53）。
3. **死亡后后腿**：速度低于 30 米/秒（结算时约 20）时后腿不再收成鳍式，改为正常下垂。版本 1.2.0 → **1.2.1**（versionCode 5 → 6）。

### 第十二轮（2026-12-20 用户反馈 + 截图）— 已完成

1. **灵珠判定再加大**：`ORB_PICK` 由 9 × 7.5 × 8 m 加大为 12 × 10 × 9 m。撞墙判定没有动（`collide` 与 1.1 m 半径原样），`test18` 用改动前后的指纹证明一致（12,261 个探测点命中 4,671 个）。
2. **俯冲时后腿**：下沉速度超过 10 m/s 时后腿退出鳍式"第二套动作"，像前爪一样下垂；按住 Shift / 鼠标左键时仍强制鳍式，拉升后恢复。
3. **随机起点**：每次打开页面随机选一段峡谷作为起点（四个时段各 86 个候选，共 344 个，前方 400 米走廊全部畅通），同一次打开里的所有局共用；`?start=<米>` 可固定。版本 1.1.0 → **1.2.0**（versionCode 4 → 5）。

### 第十一轮（2026-12-20 用户反馈）— 已完成

1. **圆环式新手教程**：模仿首启的风环/灵珠圆环，新增 `#coach` 圆环标识（虚线旋转圆环 + 图标 + 标题/说明纸牌）：戏水（双端）、凌空（仅移动端，高空自动加速）、穿云（双端）、按住左键（仅桌面）。每个只教一次（`?coach=1` 可重播）；第一次入水/自动加速时用圆环代替横幅，之后横幅恢复；开局的一行字横幅已删除。
2. **Safari**：用 Playwright 的 WebKit 27.2（Safari 同内核）实测桌面与 iPhone 配置都能正常运行。补了 WebGL2 缺失与脚本被禁用时的说明提示，去掉 `inset`/`100vh` 依赖，禁用移动端文字自动放大，音频解锁与解码兼容。iPhone/iPad 的 Safari 不能打开本地 HTML 文件（系统限制）。
3. **灵珠碰撞箱**：从半径约 5.5 m 的球加大为 9 × 7.5 × 8 m 的椭球，并沿飞行方向扫掠。
4. **继续飞行天气**：暂停回标题后演示飞行不再把天色带跑，继续飞行前后天气一致。
5. **横幅文案**：全部去掉"·"并改为国风表述（见 `dragon-flight/RACCOON_NOTES.md` §14.6）。
6. **鼠标左键加速**：桌面端按住左键与 Shift 等效，已写进标题页键位说明（触屏端不显示）。版本 1.0.2 → **1.1.0**（versionCode 3 → 4）。

### 第十轮（2026-12-20 用户反馈）— 已完成

1. **移动端启动图删除**：Android 原生侧改为纯黑幕（`buildSplashView()` 返回黑 `View`，窗口背景与系统启动底色 `#000000`，系统启动图标为透明占位），`splash_logo.png`、`splash_preview.png`、`title_art.webp` 已删；页面侧新增 `#boot` 黑幕「加载中」，标题淡入后经毛玻璃（压暗 + 模糊）过渡到清晰标题。仅触屏端启用，桌面端不受影响。
2. **风息**：碰到灵珠 +0.05（原来不加）；云内 +0.16/s → +0.24/s（含被动合计 0.26/s）。穿环 +0.30、被动 +0.02/s 不变。
3. **副标题**：删除标题面板「驾椎普穿越壮丽峡谷与层层云海」那行字。
4. **版本**：1.0.1 → 1.0.2（versionCode 2 → 3）。详见 [`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md) §13。

### 第九轮（2026-12-20 用户提供图片）— 已完成

1. **手机图标**：换成用户提供的第 1 张图（正面头像）；自适应前景 / 白底 / 单色层与 5 档 mipmap 均由 `packaging/android/design/make_brand_assets.py` 从抠图重新生成。
2. **血条三槽**（双端右上角）：从 4 张里选 3 张，固定顺序为 第 2 张（开心）→ 第 1 张（平静）→ 第 3 张（晕）；第 4 张是双人构图且背景带纹理，未用。抠图脚本 `dragon-flight/tools/make_life_icons.py`，产物在 `dragon-flight/assets/lives/`；掉命仍从右往左变灰。
3. **应用名与版本**：应用名改为「椎普：穿云越谷」；版本 1.0.0 → **1.0.1**（versionCode 1 → 2，可覆盖安装）。以后每次更新由维护者自行决定版本号（小改动 patch、功能变化 minor、不到 2.0.0 不升 major，versionCode 每次至少 +1）。
4. **研究（可选）**：电脑端单文件 .exe 如何把包体做到接近 30 MB——结论是用系统 WebView2 的宿主（Tauri / Wails / 原生），预计 25–33 MB，报告见 [`research/single-exe-size_final.md`](research/single-exe-size_final.md)。


### 第八轮（2026-12-20 用户反馈）— 已完成

1. **主页不渲染、死亡后黑屏**：根因是第六轮的俯冲镜头下限在标题／结算的环绕镜头（`b = 0`）下算出 `NaN`（`-Infinity × 0`），相机失效、场景不渲染，点击开始后才恢复。已加 `Number.isFinite()` 保护；主页与死亡后都是正常场景 + 头部视角的飞行。
2. **暂停 → 回主页**：不再冻结成一张暂停画面——`home()` 把本局存进 `S.snap`，标题页继续演示飞行（镜头看向龙头）；点「继续飞行」时 `restoreRun()` 回到暂停时的位置与数据，从上次的数据继续计分。死亡后回主页仍是「开始飞行」。
3. **删除标题面板的龙图**：去掉「椎普」上方的图并优化排版（单栏；短屏紧凑，面板不滚动）。
4. 详见 [`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md) §11。

### 第七轮（2026-12-20 用户反馈）— 已完成

1. **移动端主页要滑动才能点到“开始游戏”**：手机横屏下标题面板内容超出 `max-height:94vh` 且可滚动。现在面板一律不滚动（`overflow:hidden`、`touch-action:none`），并按高度自适应：≤700 px 紧凑单栏（隐藏键盘提示），≤520 px 标题页改左右两栏（左：龙图 + 标题；右：模式、换一首、开始飞行、最高分）。8 种视口实测面板零溢出、按钮可见、HUD 不重叠；1280×720 桌面布局不变。
2. **暂停后返回主页**：世界与镜头自第四轮起已冻结、镜头不会转去看脸（本轮用测试固定）；本轮修的是音频——冻结标题页的水/风噪声床原先回到满音量，现在按暂停处理（×0.3）。`test15.mjs` 10/10。

### 第六轮（2026-12-19 用户反馈，2026-12-20 完成）— 已完成

1. **用户实测结论**：上一版热修包的 Windows 与 Android 均能正常运行。
2. **俯冲时尾巴挡视野**（只改镜头，不动龙身）：龙身沿已飞轨迹排布，俯冲时后段身体和尾羽横在追尾镜头与前方之间。新增 `Dragon.sightLineFloor()`，`main.js` 把它作为镜头高度下限（目标余量 3 m、阻尼后硬下限 1.5 m）；平飞／爬升不触发，镜头保持 12.5 m。量化（1280×720）：屏幕正中心被遮挡 75–94% → ≤12%，镜头距龙身最近 3.2 m → ≥6.2 m。代价是俯冲时镜头升高俯视、龙在画面下半部。
3. **潜水横幅太长**：文案 `贴水戏浪 · 自动避障 · 无敌`（2.4 s）→ `贴水戏浪 · 无敌`（1.6 s）；宽度 1280×720 下 42% → 24%，手机横屏约 64% → 37%。自动避障与无敌行为不变。
4. **重打 Android APK**：`a0bb7b92…`（40/40 静态校验，内嵌 HTML = 根成品）。
5. **删除 Windows 打包版（用户决定）**：Electron 便携 ZIP（`0b2a4767…`，176,471,035 B）与整个 `packaging/windows/` 已从项目移除；**本项目里「Windows 版」= 根目录 `椎普穿云越谷.html` 单文件**，双击用浏览器打开。详见 [`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md) §9。

### 第四轮（2026-12-19 20:21 用户消息）— 已完成

1. **回到标题 → 继续飞行**：`S.canContinue` 初始 false；暂停点「回到标题」时保留整局所有数据（位置、天气、风息、生命、灵珠、分数、bonus、cd、回溯历史、水面/自动状态），按钮文字改为「继续飞行」；标题停留期间**冻结整个 `step`**（z、S.t、天气、镜头、粒子都不动），所以不会回到出发点也不会换天气；点击继续走 `start()` 的 resume 分支，不 `resetRun`、不 `teleport`、不 `sfx.playNext`、不清 hist/cd。**只有三滴血撞光** → `gameOver()` 才置 `canContinue=false`、结束本局；从结算回标题按钮为「开始飞行」，再开始才重置；Q 复活会把 `canContinue` 补回 true。重新打开页面不保留（无跨会话存档）。
2. **默认 BGM 改规则**：`Library.pool` 改为仅 7 首曲库（默认 BGM 不在随机池）——首次手势、标题「换一首」、死亡后新局都抽不到默认 BGM；主循环每帧把 `stageName==='月夜'` 同步给 `sfx.setNight`；只有**一首歌自然播完**时 `loopTick → autoNext → pickAfterEnd` 才在「夜晚 + `rnd < 0.35` + 上一首不是默认」时切到默认 BGM；默认 BGM 自己播完必定回曲库曲（不会连续自循环）。
3. **回退云改动，低层不再出现云**：删除第三轮的 `mats.cloudLow`/layer1 无墨线低云/`low` 标记，低层 `t<0.2` 云直接不生成；中高层保留原 `CLOUD` 几何、`mats.cloud` layer0 与原墨线。每块云数由 7–9 抽→实际约 3–8 团；9 块统计共 49 团、全部 y≥120、0 个低层云。
4. **APK / EXE 封装**：详见下文「第四轮交付物」与 [`packaging/android/`](packaging/android/)；APK 为侧载安装包（内嵌最终 HTML 并离线运行）。Windows 便携版（Electron）已于 2026-12-20 按用户要求删除，Windows 版改为根目录 HTML 单文件。

### 第三轮（2026-12-19 19:46 用户消息）— 已完成

1. **手机端自动加速**：删除 `#btnBoost` 按钮与相关 CSS/事件；触屏设备（`pointer: coarse`、`?touch=1` 测试口或任意 `touchstart`）在 **高于当前最高石柱顶 + 18 m** 时自动触发与 Shift 同倍率的加速（8 m 滞回）；加速只把风息消耗到 **1.0 档**，不会清零，到档位后停住且不回填；回到低处后恢复被动回填。触发时提示「高空疾风 · 自动加速」，HUD 档位显示 `· 自动`。桌面端仍用 Shift，满幅测试确认桌面不会自动加速。
2. **清除全屏脏覆盖层**：后处理移除 paper grain（`0.935+0.105*grain`）、vignette（`1-0.30*...`）和全屏纸色 tint（`vec3(1,.988,.958)`）；保留墨线、岩层、纸纹不再压全屏，画面明显通透。
3. **尾部随机侧风**：新增 `gust` 状态机：左右交替、随机停留 1.6–4.1 s、随机力度；基础幅度 2.4，随延迟抬升 `gust.lift` 放大到约 10，并叠加高度项；与既有头→中→尾延迟波、空间平滑和 `spineBendLimit` 重叠。抬尾越高，左右摆幅越强，把尾巴甩出追尾视野。
4. **低层云画风**：`t < 0.2` 的低层云改用 `mats.cloudLow`（同 `F_CLOUD` 光照但 **layer 1**，不参与法线/墨线通道），保留柔和云雾体积但不再有凌乱描边；中高层云保持原描边风格（仍为 layer 0）。
5. **水声随高度**：现有唯一噪声床（代码里原叫 wind，用户听到的是水声）全局最低 30%；`waterLevelAt(y)=1-smooth(6,55,y-WATER_Y)`，随高度降低逐渐增大，贴水面为 100%（原常态音量）。`Sfx.wind(k, waterK)` 使用 `waterMul=0.3+0.7*waterK`，暂停仍乘旧 `windMul=0.3`；实测高/低增益 0.027→0.0895（3.31×）。
6. **贴水戏水**：可下潜到水面（`WATER_SURFACE_Y = WATER_Y + 1.8 = -1.4`，`S.y` 下限与鼠标/键盘向下目标均已放开）；到达水面进入 `S.waterMode`：入水瞬间把旧的高空拖尾收束为沿水面的直线（避免俯冲镜头被身体/尾巴挡住），**自动选道避障**（33 条 lane，-32..32 每 2 m；4 m 粗筛 + 1 m 细扫，前瞻 120 m；向最近安全 lane 转）并获得**无敌**（`crash()` 在 waterMode 直接返回、`S.invuln` 保持）；同时出现 `WaterFx` 戏水特效：持续白环涟漪、船首环、左右水花/水滴，以及入水 burst；入水有 toast 与 `sfx.splash()`。拉起离开水面 `y > 4.8` 自动退出。

上一轮（第二轮：延迟尾波、竖线生殖腔、云/石峰、风息平衡、最高分、地形平滑、Q 全身隐藏、嘴/爪姿态）全部保留。详见 [`DEEPSEEK_NOTES.md`](dragon-flight/DEEPSEEK_NOTES.md)。

## 关键判断

- 这是一个**纯前端、纯静态**的单文件 three.js 游戏：没有服务端、API、数据库或独立后端。以后若说“后端”，在本项目里应理解为游戏逻辑、状态机、碰撞、计分、风息、回溯、音频等本地运行时逻辑，主要在 `dragon-flight/src/main.js`、`world.js`、`dragon.js`、`core.js`、`shaders.js`、`splash.js` 里。
- 原工作区里**没有 README.md**；唯一原有交接材料是 `.workbuddy/memory/2026-12-18.md`。当前 README 与项目 README 是 DeepSeek 接手时补写的。
- 没有 git 仓库；`从零开始开发白龙飞行3D小游戏.miora` 是 WorkBuddy 的 miora 画布快照，不是运行依赖。
- 交付约束是**单文件**：`file://` 下 ES module 和外部贴图会被 CORS 拦，所以 JS、图片、音乐都内联在 HTML 里。

## 来源定位

- WorkBuddy 数据库：`C:\Users\28459\.workbuddy\workbuddy.db`（`sessions` / `workspaces` 表确认了工作区和会话）。
- 会话原文：`C:\Users\28459\.workbuddy\projects\C-Users-28459-WorkBuddy-2026-12-18-22-34-21\c42f21cf-e9af-413a-8a5a-319da6f916f3.jsonl`。
- `PROMPTS.md` 直接从会话 JSONL 抽取 8 条直接用户输入，保留原文、重号与附件路径。
- WorkBuddy 另有一个名为「游戏」的 Space，目录 `C:\Users\28459\WorkBuddy\spaces\2026_12_19_10-49-02` 是空的，不是源码目录。

## 已复制到本工作区的内容

| 内容 | 说明 |
| --- | --- |
| [`dragon-flight/`](dragon-flight/) | 原项目完整副本 + DeepSeek 四轮改动；含 `src/`、`assets/`、`tools/`、`dist/`、`preview/`、`node_modules/`、测试与诊断脚本 |
| [`（电脑版）椎普：穿云越谷v1.2.html`](（电脑版）椎普：穿云越谷v1.2.html) | 当前成品（第十三轮修改后）；与 `dragon-flight/dist/index.html` 同哈希 |
| [`PROMPTS.md`](PROMPTS.md) | 8 条直接用户输入，逐条注明时间与原始 line |
| [`.workbuddy/memory/2026-12-18.md`](.workbuddy/memory/2026-12-18.md) | 原记忆文件原样副本 |
| `从零开始开发白龙飞行3D小游戏.miora` | 原画布快照（1 KB，WorkBuddy 画布索引；**本副本未复制**，与构建／运行无关） |
| [`dragon-flight/reference/`](dragon-flight/reference/) | 3 张参考图：原龙图、云间摩尔纹截图、黑圈截图 |
| [`dragon-flight/validation/`](dragon-flight/validation/) | 接手冒烟 2 张；`2026-12-19-revision/` 11 张；`2026-12-19-revision3/` 9 张；`2026-12-19-revision4/` 9 张 |
| [`dragon-flight/docs/baseline.sha256`](dragon-flight/docs/baseline.sha256) | 接手时（改动前）的 49 项 SHA-256 清单 |
| [`handoff-2026-12-19/`](handoff-2026-12-19/) | 最小合并包（累计当前所有四轮改动源码、test9/10/11/12/13、最终 HTML、两份说明、SHA256SUMS） |
| [`packaging/android/`](packaging/android/) | **第四轮新增**：Android APK 工程、构建/刷新脚本与说明（Windows EXE 工程已于 2026-12-20 删除） |
| [`packaging/win-exe/`](packaging/win-exe/) | Windows 单文件 exe 宿主工程（2026-12-20） |
| [`packaging/macos/`](packaging/macos/) | macOS WKWebView 本地程序工程（2026-12-20，未在 Mac 上构建） |
| [`deliverables/`](deliverables/) | **第四轮新增交付物**：`（安卓版）椎普：穿云越谷v1.2.apk`、`（电脑版）椎普：穿云越谷v1.2.exe`、`（Mac版）椎普：穿云越谷v1.2-工程.zip` 与本目录 README |

未复制：原 `dragon-flight/shots/`（126.4 MB 调试图，测试可重新生成）；原工作区未改动。

## 接手时的原始状态（历史记录）

- 原始 memory 只写到「第五轮修改」，对应 `PROMPTS.md` 第 7 条（2026-12-19 01:52）。
- 原会话最新一条用户输入是 `PROMPTS.md` 第 8 条（2026-12-19 02:26，共 11 项）。原会话随后改了 `src/`、重新构建、跑了回归，`preview/` 也在 03:10 更新；但会话记录最后停在 line 882 的 `Interrupted by user`，没有最终回复，也没有把这一轮写进 memory。
- 接手时基线成品：29,669,285 字节，SHA-256 `3EE56D1BE4BF7802395DDCB4B374DB58162EB6CD9CC2F1B532C7C49D24FD8A9F`；Baseline 清单记录的 49 项原始文件均与原工作区一致。
- 接手时发现原项目没有后端、没有 README，且 13 个测试/诊断脚本硬编码了原工作区绝对路径；这些脚本已改为加载副本自己的 `dist` 并支持 `BROWSER_PATH`。

## 验证记录

- 第六轮（2026-12-20）构建 `fcbcd39f…dec3a`（29,681,187 字节）；`test2/4/5/8/9/10/11/12/13`、`test.mjs` 全 exit 0，新增 `test14.mjs` 9/9；APK 40/40 静态校验；截图 `dragon-flight/validation/2026-12-20-raccoon/`。
- 第七轮（2026-12-20）构建 `14a641c0…14a1a`（29,683,509 字节）；`test2/4/5/8/9/10/11/12/13/14/15`、`test.mjs` 全 exit 0；APK `a94d9cd9…` 40/40 静态校验；截图 `dragon-flight/shots/rev6-title-phone-landscape.png`、`rev6-home-after-pause.png`。
- 第八轮（2026-12-20）构建 `71e2acd8…59476`（29,576,986 字节）；`test2/4/5/8/9/10/11/12/13/14/15`、`test.mjs` 全 exit 0（test13 15/15、test15 11/11）；APK `62ec2e58…9d97c3` 40/40 静态校验；截图 `dragon-flight/shots/continue-title.png`、`over-head-view.png`、`rev8-title-phone-landscape.png`。（Windows 打包版当天重打并通过真实 EXE 冒烟与持久化，随后按用户要求删除。）
- 第九轮（2026-12-20）构建 `43bdbbe6…91534`（29,642,108 字节）；12 个测试全 exit 0；APK `10574c82…3af7c2`（1.0.1 / versionCode 2，标签「椎普：穿云越谷」）40/40 静态校验；截图 `dragon-flight/validation/2026-12-20-raccoon-r9/`。
- 第十轮（2026-12-20）构建 `26e18bf1…823457`（29,643,073 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16` 共 13 个脚本全 exit 0（新增 `test16` 8/8）；APK `053643ef…39542f7`（1.0.2 / versionCode 3）40/40 静态校验；截图 `dragon-flight/validation/2026-12-20-raccoon-r10/`。
- 第十一轮（2026-12-20）构建 `57fbc573…ad53f2`（29,650,803 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16/17` 共 14 个脚本全 exit 0（新增 `test17` 18/18，含 WebKit 桌面/iPhone 实测）；APK `7d0b7de0…152363`（1.1.0 / versionCode 4）40/40 静态校验；截图 `dragon-flight/validation/2026-12-20-raccoon-r11/`。
- 第十二轮（2026-12-20）构建 `baed8406…00cb2d`（29,650,963 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16/17/18` 共 15 个脚本全 exit 0（新增 `test18` 11/11）；APK `f5ceced1…d650483`（1.2.0 / versionCode 5）40/40 静态校验；截图 `dragon-flight/validation/2026-12-20-raccoon-r12/`。
- 第十三轮（2026-12-20）构建 `752b576d…29a01c`（29,650,978 字节）；`test`、`test2/4/5/8/9/10/11/12/13/14/15/16/17/18/19` 共 16 个脚本全 exit 0（`test10` 按新分数规则重写，新增 `test19` 4/4）；APK `436413b8…6a1e91f`（1.2.1 / versionCode 6）40/40 静态校验；截图 `dragon-flight/validation/2026-12-20-raccoon-r13/`。

- 最终（第四轮）构建：`music: 7 tracks, 21.7 MB`，`built dist/index.html 28985 KB`；根成品与 `dist/index.html` SHA-256 同为 `FDE931CB…530BFE`，字节数 **29,680,710**。
- `test13.mjs`：**13/13** 通过（标题冻结 1.7 s 后 z/t/天气/风息/分数严格不变；继续后位置仍在 z≈-7800 与月夜、2 命/4 灵珠/321 m/77 bonus/cd≈4.8/hist 保留；死亡后回标题「开始飞行」；再开始重置到 z≈0、3 命、0 分、风息 3；Q 复活后可继续；0 pageerror）。
- `test4.mjs`：**16/16** 通过（pool 7 首且无默认；首次/40 次 pick/3 次换一首/新局均无默认；白天曲终→曲库；`teleport(7800)` 得月夜；强制 `Math.random=0.01` 曲终→默认 BGM 且 `defaultOn=true`；默认播完回曲库；概率表 dayLow=library/nightLow=默认BGM/nightHigh=library/afterDefault=library/chance=.35；云低通、暂停、RMS、解码、0 pageerror）。
- `test11.mjs` 17/17（云检查改为 `noLowClouds`：云数>0、全部 mask=1 原墨线、0 个 y<120）；`test9.mjs` 14/14（云统计 `[4,6,6,3,5,7,8,4,6]`、共 49、低层 0）；`test12.mjs` 3/3（七处贴水 0 碰撞）；`test2.mjs` `outward:1416, inward:0`；`test10.mjs` 7/7；`test5.mjs`、`test8.mjs`、`test.mjs` 全 exit 0。
- 预览已重拍并覆盖 `preview/`；第四轮截图位于 `validation/2026-12-19-revision4/01…09`（继续飞行标题、夜晚默认 BGM 标题、月夜无低云、白天标题、晨曦无低云、晨曦飞行、继续后游玩、Windows exe 实机截图、Android 图标）。
- 打包验证：APK 静态 40/40 PASS（v1+v2+v3 签名、`zipalign`、清单 `sensorLandscape`、无权限、内嵌 HTML=最终 HTML）；Windows 热修 ZIP 的 `开始游戏.cmd` 在 Low Mandatory Level 目录 + `ELECTRON_RUN_AS_NODE=1` 环境下启动成功，转发烟雾 PASS（WebGL/NVIDIA、音频、F11/Esc、截图）、经 cmd 两进程高分 4321→4321 PASS；内嵌 HTML 与最终根 HTML 字节一致。
- 已知边界见 [`DEEPSEEK_NOTES.md`](dragon-flight/DEEPSEEK_NOTES.md)：`NIGHT_DEFAULT_CHANCE=0.35` 是自选概率；`canContinue` 仅内存态（重开页面/应用后重新开始）；标题继续态为冻结的追尾画面；人工极端满幅抖动下尾波仍可能有瞬时内向三角；`test6.mjs` 是旧版残留；真实手机 GPU 帧率、真实听感与真机 APK 运行未验证。
- 原 DeepSeek 环境 `node` 不在 PATH，使用 `C:\Users\28459\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.22.3）；**本副本**用 PATH 上的 Node v24.15.0，不依赖 DSH 运行时。

## 交付物与打包

**交付目录：[`deliverables/`](deliverables/)（内含更完整的使用说明 [`deliverables/README.md`](deliverables/README.md)）**

| 产物 | 大小 | SHA-256 | 说明 |
| --- | --- | --- | --- |
| [`（电脑版）椎普：穿云越谷v1.2.html`](（电脑版）椎普：穿云越谷v1.2.html)（**Windows 版网页**） | 29,650,978 字节 | `752B576D0D0A602804F4A39D0823A3B1B1807E5ADCBA1D4C24401348D429A01C` | 单文件网页游戏；在 Windows 上双击用浏览器打开，无需安装/联网 |
| [`（安卓版）椎普：穿云越谷v1.2.apk`](deliverables/（安卓版）椎普：穿云越谷v1.2.apk)（Android 版） | 21,833,776 字节 | `436413B84487046F27E2197B41652D91197A4B2EC36F13CFCEDA579CB6A1E91F` | Android 7.0+；`com.zhuipu.crossing` **1.2.1**（versionCode 6）；应用名「椎普：穿云越谷」；横屏全屏 WebView；无权限/离线；v1+v2+v3 签名；40/40 静态校验 |
| [`（电脑版）椎普：穿云越谷v1.2.exe`](deliverables/（电脑版）椎普：穿云越谷v1.2.exe)（Windows 单文件） | 22,462,976 字节 | `4207C3E65B26D44EF520257A422E406A611C43AA3A1DFBEF3F92FB30763E6DD4` | Windows 10/11 双击运行；WebView2 宿主、页面内嵌；需系统的 Edge WebView2 运行时；未签名 |
| [`（Mac版）椎普：穿云越谷v1.2-工程.zip`](deliverables/（Mac版）椎普：穿云越谷v1.2-工程.zip)（macOS 工程包） | 22,280,118 字节 | `823194D8EADD28938BC635FF2311FBF855B57396D5BE18916E565BA547178AB4` | 含网页成品与 WKWebView 宿主工程；需在 Mac 上构建，未实测 |

- **Windows 版**：网页就是根目录的单文件 HTML；另有单文件 exe 封装（`packaging/win-exe/`，见上）。Electron 便携 ZIP 与 `packaging/windows/` 已于 2026-12-20 按用户要求删除（删除前最后一个包：176,471,035 B，`0b2a4767…`）。 |

- **APK**：由 `packaging/android/` 构建（本地 JDK 25 + Android SDK 35/build-tools 35.0.0，`toolcache/`）；`assets/www/index.html` 与最终根 HTML 字节一致（`752b576d…29a01c`）；首次有触屏指南，Back 先暂停再退出；用户已在真机实测上一版可正常运行，本轮新 APK 需覆盖安装后再确认；重打 `packaging\android\refresh.ps1`（~10 s）。详见 [`packaging/android/README.md`](packaging/android/README.md)。
- **APK Android 17 热修（21:36）**：首版 `12dcd8d2…` 在 Android 17 上 `onCreate` 调 `window.getInsetsController()` 时因 `DecorView` 为空触发 NPE 闪退（在 API 37.0 模拟器复现）。已移除 `setContentView()` 之前的沉浸式调用、改用 `DecorView.getWindowInsetsController()` 并加保护；新 APK `c34a2783…9bde58` 在 API 37.0 模拟器上可正常启动并保持运行、无 FATAL；该模拟器只有 GLES2，WebGL 无法创建（所以完整画面仍需真机验证）。详见 `packaging/android/README.md` §12。
- **Windows 打包版（历史，已删除）**：2026-12-19 21:53 的启动热修把 ZIP 改为根目录 `开始游戏.cmd` + `app\`（首次复制到 `%LOCALAPPDATA%\Programs\ZhuipuChuanyunYuegu\app` 再启动，规避 Low Mandatory Level 与继承的 `ELECTRON_RUN_AS_NODE`）；该 ZIP 与整个 `packaging/windows/` 已于 2026-12-20 按用户要求删除，详见 `dragon-flight/RACCOON_NOTES.md` §9。
- 刷新脚本会读取工作区根当前的网页成品（名为“（电脑版）…”的文件）并校验内嵌哈希；改游戏后先 `node build.mjs`（Windows 版随即最新），再刷新 Android。打包工程不放进 `handoff-2026-12-19/` 最小源码包。

## 后续修改约定

1. 先看 [`dragon-flight/DEEPSEEK_NOTES.md`](dragon-flight/DEEPSEEK_NOTES.md)；每次改动都在末尾追加：用户需求、改了哪些文件、为什么、验证结果、原模型合并提示。第六轮起的改动记在 [`dragon-flight/RACCOON_NOTES.md`](dragon-flight/RACCOON_NOTES.md)。
2. 游戏改动只改 `dragon-flight/src/`（必要时 `assets/`、`tools/`），运行 `node build.mjs`，让构建脚本同步更新 `dist/index.html` 与根目录成品。
3. 不破坏单文件内联约束，不手改 28 MB 的生成文件 `src/music/tracks.data.js`。
4. 交付时优先同步 `src/` 变更 + 重新生成的成品 + `DEEPSEEK_NOTES.md`；最小合并包在 `handoff-2026-12-19/`，回拷步骤见其中 README。
5. 改了游戏后要同步重新打 APK：先 `node build.mjs` 生成最新根 HTML（Windows 版随即最新），再运行 `packaging\android\refresh.ps1`（见其 README）；不要把旧 HTML 留在安装包里。
6. 版本号由维护者自行决定并写入 `packaging/android/app/src/main/AndroidManifest.xml`、`packaging/android/verify.ps1` 与文档：小改动升 patch（1.0.x），功能变化升 minor（1.x.0），不到 2.0.0 不升 major；每次 `versionCode` 至少 +1（保证能覆盖安装）。当前 1.2.1 / 6。

## 跨 Harness 交接（2026-12-19 22:55，不是 DSH）

如果之后改用别的编程 harness/agent，按 [`NEXT-HARNESS-START-HERE.md`](NEXT-HARNESS-START-HERE.md) 交接；首条消息直接粘贴 [`NEXT-HARNESS-PROMPT.txt`](NEXT-HARNESS-PROMPT.txt) 即可。摘要：

- **同一台电脑、能访问本工作区**：把工作区路径和提示词给新 agent；只让它操作 `dragon-flight/`、`packaging/`、`deliverables/`、`handoff-2026-12-19/`、根 HTML、三份根文档与 `.workbuddy/memory/`。根目录其他文件（DNS、微信、错题本等）是别的任务，不要给/不要动。
- **新机器/沙盒/上传**：本副本直接作为项目根上传即可（`dragon-flight/`、`packaging/android/`、`deliverables/`、根 HTML 与文档）；上一轮的 `next-harness-handoff-2026-12-19.zip`（约 102 MiB；校验值见随附的 [`next-harness-handoff-2026-12-19.zip.sha256`](next-harness-handoff-2026-12-19.zip.sha256)；包内 `MANIFEST.md` 有文件数和各关键文件哈希；1635 文件、解压 150.9 MB；含根 HTML、`dragon-flight` 源码/测试/资产/预览/验证、打包工程源码与脚本、`handoff-2026-12-19`、README/notes、PROMPTS、原记忆、MANIFEST/SHA256SUMS；含 `dragon-flight/node_modules`，**不含**打包工具链缓存和 APK/Windows ZIP 二进制），它不含本轮改动，需要时从原 DeepSeek 工作区取。已解压该 zip 重新运行 `build.mjs`，产出 HTML 与 `FDE9…` 完全一致，验证包完整（重新生成 bundle 后校验值会变，以 sidecar 文件为准）。
- 当前成品哈希：网页（Windows 版）`FCBCD39F…DEC3A`（29.68 MB）；APK `A0BB7B92…A0E4ED`（22.7 MB）。Windows 打包版已删除。最新未决事项：本轮新 APK 的真机效果待用户覆盖安装后确认。
- 不要交接整段 DSH 聊天记录、DSH 安装目录/会话库、无关根文件或近 1.8 GB 的 `toolcache`/`node_modules`/`work` 缓存；这些都可重新生成。打包工具链只在当前 Windows 机器上现成可用；换机器重打 APK 需按 `packaging/android/README.md` 重装（Android SDK/JDK）。
