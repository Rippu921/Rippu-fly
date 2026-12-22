# 椎普穿云越谷 — 开发与接手说明

本目录是原 WorkBuddy 工作区 `C:\Users\28459\WorkBuddy\2026-12-18-22-34-21\dragon-flight` 的完整副本，生成于 2026-12-19；已包含 DeepSeek 第二、第三、第四轮的全部改动并重新构建。原工作区未被修改。

项目是**纯前端、纯静态**的三维飞行小游戏：没有服务端和后端 API。three.js 场景、程序化白龙、碰撞/计分/回溯/风息/音乐/水戏都在浏览器本地运行。

## 快速开始

```powershell
cd dragon-flight

# 本机 PATH 里没有 node；DSH 环境可使用自带 Node v24.22.3：
$node = 'C:\Users\28459\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
# 本副本（Raccoon 工作区）不依赖 DSH 运行时：Node v24.15.0 已在 PATH，直接 `node build.mjs` 即可
& $node build.mjs

# 原项目环境里若 node 可用，直接：
# node build.mjs
```

- 构建会重新生成 `src/music/tracks.data.js`、`dist/index.html`，并把它写回根目录的网页成品（名为“（电脑版）…”的那个文件；没有时创建 `../椎普穿云越谷.html`）。
- 直接双击根目录的 `（电脑版）椎普：穿云越谷v1.2.html` 即可游玩；不需要服务器或联网。**本项目里「Windows 版网页」就是这个单文件**（Electron 打包版已于 2026-12-20 按用户要求删除；另有单文件 exe 封装，见 `../packaging/win-exe/`）。
- URL 调试参数：`?q=1` 锁定画质，`?auto=1` 跳过标题；`?touch=1` 强制移动端/自动加速逻辑（测试用，真实手机由 `pointer: coarse` 或 `touchstart` 自动识别）。
- 当前成品（第十三轮修改后，2026-12-20）：**29,650,978 字节**；SHA-256 `752B576D0D0A602804F4A39D0823A3B1B1807E5ADCBA1D4C24401348D429A01C`；`dist/index.html` 同哈希。上一版（第十二轮）29,650,963 字节 `BAED8406…00CB2D`。
- 旧成品（历史）：第三轮 29,679,854 字节 `BD0FE9A6…DCE3A1`；第二轮 29,673,234 字节 `A42EE1F6…B12DFB`。接手基线：29,669,285 字节 `3EE56D1B…4FD8A9F`。

## 目录

| 路径 | 作用 |
| --- | --- |
| `src/main.js` | 入口；`S` 状态机、输入、自动/手动加速、贴水模式与自动选道、碰撞/风息/回溯/最高分、镜头、主循环、`window.__game` |
| `src/core.js` | 数学工具、噪声、赛道中心线 `pathX`、峡谷宽度 `halfWidth`、高度场 `terrainH`、`WATER_Y=-3.2` |
| `src/world.js` | 无限峡谷分块、地形/河道/石柱/天生桥/巨石/树、灵珠、风环、云、碰撞 `collide`、收集 `collect`、`cloudAt`、`maxSpireTop()` |
| `src/dragon.js` | 程序化白龙：头/眼/眉/耳/角/鬃毛/龙须/腹甲/肚脐/生殖腔线、四肢/爪/肉垫、空间环、动态躯干与延迟波、尾部侧风 `gust`、嘴部开合、云粒 `Puffs` |
| `src/shaders.js` | 卡通材质、平滑地形着色、法线/深度通道、合成后处理（墨线、速度线、穿云白屏、回溯特效）、`Pipeline` |
| `src/splash.js` | 本轮新增：`WaterFx` 戏水特效（水面白环涟漪、船首环、水滴/水花、入水 burst） |
| `src/audio.js` | WebAudio：默认 BGM（仅夜晚自然曲终概率出现）、曲库、穿云低通、状态音量、水/风噪声床随高度调音量、风/水/环/碰撞音效 |
| `src/music.js` | 曲库随机池（仅 7 首曲库曲目；默认 BGM 不在池内）、洗牌袋、响度/首尾归一、文件名解析 |
| `src/music/tracks.js` | 7 首曲目清单（人工可改歌名/艺术家） |
| `src/music/tracks.data.js` | **构建生成**的 28 MB base64 音频数据；不要手改 |
| `src/index.template.html` | 页面结构、HUD/标题/暂停/结算/按钮和 CSS（已删除 `#btnBoost`/`.boostbtn`；第十轮新增 `#boot` 启动黑幕、删除副标题 `.sub`；第十一轮新增 `#coach` 圆环教程与 `<noscript>` 提示） |
| `assets/` | `lives/`（血条三图标 `life1/2/3.png`、手机图标用 `head_front.png`、原图 `src/`、`preview.png`）、`head.jpg`（第九轮起不再使用）、`dragon.webp`（第八轮起不再内联）、原始预览、7 首 mp3、转换缓存 |
| `tools/add-music.mjs` | 转码并登记新 BGM（128 kbps） |
| `tools/make_life_icons.py` | 第九轮：从用户提供的白底图抠出三个血条图标与手机图标头像（Pillow + numpy + scipy） |
| `tools/p1_shaders.py` … `p4_ink.py` | 已执行过的一次性补丁脚本，不是构建步骤；**不要重跑** |
| `build.mjs` | esbuild 打包 + 内联图片/音乐 + 写 `dist/index.html` 和根成品 |
| `test*.mjs`、`sim.mjs` | Playwright/CentBrowser 回归、截图和机器人快进；`test9/10` 第二轮新增，`test11/12` 第三轮新增，`test13` 第四轮新增，`test14` 第六轮、`test15` 第七轮、`test16` 第十轮、`test17` 第十一轮、`test18` 第十二轮、`test19` 第十三轮、`test20` macOS/Safari 新增（`test17`/`test20` 另用 Playwright 的 WebKit 内核） |
| `black.mjs`、`high.mjs`、`inside.mjs`、`puff.mjs` | 排查黑圈/墨线/云粒用的专项诊断脚本 |
| `preview/` | 当前构建的 5 张最终预览（标题/晨曦/正午/黄昏/月夜） |
| `reference/` | 3 张参考图（原龙图、摩尔纹反馈、黑圈反馈） |
| `validation/` | 接手冒烟 2 张；`2026-12-19-revision/` 第二轮 11 张；`2026-12-19-revision3/` 第三轮 9 张；`2026-12-19-revision4/` 第四轮 9 张（含 Windows exe 实机截图、Android 图标）；`2026-12-20-raccoon-r10/` 第十轮 2 张（启动黑幕 → 毛玻璃 → 标题）；`2026-12-20-raccoon-r11/` 第十一轮 7 张（四个圆环教程、WebKit 桌面/iPhone、无 WebGL2 提示）；`2026-12-20-raccoon-r12/` 第十二轮 2 张（平飞鳍式后腿 vs 俯冲）；`2026-12-20-raccoon-r13/` 第十三轮 4 张（浪花、死亡后后腿、首次打开与结算的分数行） |
| `../packaging/android/` | **第四轮新增**：APK 封装工程、构建脚本与产物报告（见 `../packaging/android/README.md`）。Windows 版就是根 `../椎普穿云越谷.html` 单文件；Electron 打包工程（`packaging/windows/`）已于 2026-12-20 按用户要求删除 |
| `docs/baseline.sha256` | 接手基线（修改前）的 49 项 SHA-256 清单 |

## 运行时速览

- `S.mode`：`title` / `playing` / `pause` / `over`；`S` 保存位置 `z/lx/y`、速度、风息、连击、生命、分数、回溯历史 `hist`、`best`/`prevBest`、`autoHigh/autoBoost`、`spireTop`、`waterMode/water/waterLane` 等。
- 核心函数：`start()`、`pause()`、`resume()`、`home()`、`resetRun()`、`crash()`、`gameOver()`、`tryRewind()`、`finishRewind()`、`teleport(z)`、`step(dt)`、`frame()`。
- `start()`：若 `S.mode==='title' && S.canContinue && S.lives>0`，走**继续飞行**（不 `resetRun`、不清位置/天气/风息/生命/分数/cd/hist，只切回 playing）；否则（初始标题、死亡后开始）`resetRun()`，新一局风息回到 3 档；`S.best` 同页保留、重新打开清零。
- `window.__game` 暴露 `{ S, world, dragon, puffs, waterFx, camera, pipe, G, sfx, start, pause, resume, home, crash, gameOver, tryRewind, step, resetRun, teleport, addWind, score, renderer, pathX, terrainH, halfWidth, waterLevelAt, pickWaterLane, isTouch, maxSpireTop, tune }`；`tune` 含风息/尾延迟/自动加速/水面/水声/`NIGHT_DEFAULT_CHANCE` 常量。
- **回到标题 → 继续飞行**（第八轮改）：
  - 从暂停点「回到标题」→ `home()` 在 `S.lives>0` 且非 over 时用 `snapshotRun()` 把本局数据存进 `S.snap`（z/y/lx、速度、风息、生命、灵珠、风环、里程、奖励、连击、cd、invuln、贴水状态、hist 等），按钮文字改「继续飞行」；标题页**不冻结**，照常进入环绕镜头的演示飞行（看头部视角）。
  - 点击继续：`start()` 走 resume 分支，`restoreRun(S.snap)` 回到暂停时的位置与数据（龙身沿当时航向重置、`world.restoreAfter()`），从上次的数据继续计分；不 `resetRun`、不 `teleport`、不 `world.addIntro`、不 `sfx.playNext`。
  - **只有 3 滴血扣光**：`crash()` → `gameOver()` 置 `canContinue=false` 并清 `S.snap`；死亡后回标题按钮显示「开始飞行」，再开始才 `resetRun`；`tryRewind()` 从 over 复活会补 `canContinue=true`。`S.snap` 仅在内存，重新打开页面即新局。
  - 暂停期间正在回溯时，`home()` 先 `finishRewind()` 再存档。
- 世界按 `z` 分块，`POOL = 9`、每块 `CHUNK_LEN = 160`；`world.restoreAfter(z)` 服务于回溯/传送；`world.maxSpireTop()` 返回当前 loaded chunks 里的最高石柱顶 `y1`。
- **风息**：开局 **3.0 档**，上限仍 **5 档**（5.99）；穿环 **+0.30**、灵珠 **+0.05**（第十轮新增）、被动 **+0.02/s**、云内 **+0.24/s**（第十轮由 0.16 上调；线性）；升档触发手环填充；回溯清一档。
- **启动过渡（第十轮，仅触屏端）**：页面带 `#boot` 黑幕「加载中」；标题淡入完成（`S.fade>=1`）后 `bootTick()` 加 `.glass`（压暗 + `backdrop-filter: blur(18px)`），420 ms 后加 `.gone` 淡出并停止。桌面端 `touchMode` 为假，脚本直接移除 `#boot`。Android 原生侧同步去掉了启动图（纯黑幕 + 透明的系统启动图标），见 `RACCOON_NOTES.md` §13。
- **圆环式新手教程（第十一轮）**：`#coach` 与首启风环/灵珠圆环同款的虚线旋转圆环 + 图标 + 标题/说明纸牌，一次只显示一个。主题：戏水、凌空（仅触屏）、穿云、按住左键（仅桌面）；每个只教一次（`localStorage['zhuipu-coach-v1']`，`?coach=1` 重播）。第一次入水/自动加速时用锁在龙头上的圆环代替横幅，之后横幅恢复。开局横幅已删除。
- **鼠标左键加速（第十一轮，仅桌面）**：按住左键与 Shift 等效（`S.mouseDown` → `holdBoost`）；触屏与笔不触发，触屏端隐藏键位说明（`html.touch`）。
- **灵珠碰撞箱（第十一轮引入，第十二轮加大）**：`ORB_PICK = { x: 12, y: 10, z: 9 }`（米）的椭球，沿飞行方向扫掠；原为半径约 5.5 m 的球且只判当前帧。撞墙判定（`collide`、1.1 m 半径）不在此列，`test18` 用指纹锁定它不变。
- **继续飞行天气（第十一轮）**：有存档在标题页时天气按存档位置计算，演示飞行不再把天色带跑。
- **Safari（第十一轮）**：Playwright WebKit 27.2（桌面 / iPhone 配置）实测可正常运行；无 WebGL2 时显示说明而不是白屏，脚本被禁用时有 `<noscript>` 提示；不再依赖 `inset` / `100vh`；禁用移动端文字自动放大；音频解锁补 `touchend` / `click`，`decodeAudioData` 兼容回调写法。
- **俯冲时后腿（第十二轮）**：下沉速度超过 `DIVE_VY = -10` m/s 时后腿退出鳍式"第二套动作"、像前爪一样下垂；按住 Shift / 鼠标左键时仍强制鳍式，拉升后恢复。
- **随机起点（第十二轮）**：每次打开页面从 344 个候选位置里随机选一个起点（四个时段各 86 个，前方 400 米走廊全部畅通），同一次打开里的所有局共用；`?start=<米>` 或 `?z=<米>` 固定起点（回归脚本用 `&start=0`）。
- **手动加速（桌面）**：`boosting = playing && (ShiftLeft|ShiftRight) && S.wind > 0.03`；Shift 按住时不回填；≤0.03 归零并保持到松开 Shift；再回填 >0.03 后可再次冲刺。
- **手机自动加速**：`touchMode = q.has('touch') || matchMedia('(pointer: coarse)').matches || 曾 touchstart`。`S.y > maxSpireTop() + 18` 触发（滞回 8 m）；`autoBoost = autoNow && !shiftDown && S.wind > 1.0`；每次 drain 下限 `AUTO_FLOOR=1.0`，到 1.0 即停、且 `autoNow && wind>=1` 时无被动回填；降到高度以下后恢复被动回填。触发 toast「高空疾风 · 自动加速」，HUD 档位显示 `N 档 · 自动`；桌面不触发。
- **最高分（第十三轮）**：「椎普上次游历的最高分」= 最近一次死亡的分数（`zhuipu-last-score`，没有值时显示预设 106905），每次 `gameOver()` 覆盖写入；「本次启动游戏后的最高分」= `S.best`，每次载入清零。旧的 `zhuipu-prev-best` / `bailong-best` 已不再读写。
- **尾部延迟 + 侧风**（`dragon.update(..., boostHeld)`）：
  - 延迟：记录世界速度 `up=vel.y/58`、`side=vel.x/58`；脊环按 `delay≈tailLag*s + s*平滑噪声漂移` 取 `lagAt(t-delay)`；`TAIL_LAG_SEC=2.0`（中部约 1 s、尾部约 2 s）；位移 `lagUpGain=5.6` / `lagSideGain=3.4` × `s^1.25`；`reset()` 清 `lagHist`。
  - 侧风：`dragon.gust = { side, cur, left, power, amp, lift }`，每 1.6–4.1 s 左右交替，`damp(...,3.2)`；`amp=2.4+7.4*smooth(.12,.85,lift)+1.5*smooth(50,160,head.y)`，`lift=max(0,lagAt(t-tailLag,'up'))`；`x += (gust.cur+0.35*flutter)*amp*s^1.35`。
  - 之后 3 点空间平滑（0.52/0.24/0.24，从 i=8 起）与 `spineBendLimit=0.16` 的 6 次交替曲率限制。`test2` 的 1416 面 winding 通过；人工极端抖动仍有少量瞬时内向面（见注意事项）。
- **嘴**：开 3.1–5.2 s / 闭 1.2–2.2 s（≈30% 闭）；`jaw.rotation.x=lerp(.015,.2,amt)`。
- **爪**：无 Shift 时前爪随机 kind 0=横向摆动 / 1=捏肉垫；按住 Shift 时 `g.fin→1`，前爪第三套破风姿态、后腿强制鳍式；松开前爪 `fin→0`，后腿恢复随机 `stream`。第三套不参与随机序列，AutoBoost 不触发第三套（保持「只在 Shift」）。
- **全屏后处理**：已移除 paper grain、vignette、纸色 tint（`col*=1-.30*...`、`col*=vec3(1,.988,.958)` 等）；保留墨线、速度线、穿云白屏、回溯 wash、`uFade` 入场淡入（1.2 s 后为 1）。
- **云**：**低层无云**。`world.js` 的云循环 `t<0.2` 直接 `continue`（原低层 y34–94 的 t<.2 全部不生成）；中高层 `t<.66 → y150..200`、`t≥.66 → y215..260` 仍用原 `CLOUDS` 几何与 `mats.cloud`（layer0、原墨线）。每 chunk 仍抽 6–8 次，实际约 3–8 团/块（9 块共 49，全部 y≥120）。第二轮的低云 layer1 美术已撤回，`mats.cloudLow`/`low` 标记已删。
- **默认 BGM / 夜晚曲终**：
  - `Library.pool` **仅 7 首曲库曲目**；首次手势、标题「换一首」、死亡后新局都只 `lib.pick()`，默认 BGM 不可在主页选到、不占曲库轮换。
  - 每帧 `applyPalette(-S.z)` 后 `sfx.setNight(stageName === '月夜')`。只有**自然曲终**（`loopTick()` 的 `i.end - XFADE - 1.2` / 默认曲 `defEnd - 1.2 - XFADE`）调用 `autoNext()`，经 `pickAfterEnd()`：`!afterDefault && night && rnd < NIGHT_DEFAULT_CHANCE(0.35)` → 默认 BGM，否则下一首曲库曲。
  - 默认 BGM 自己播完强制回曲库（`afterDefault:true`），不连续自循环；手动「换一首」不会进入默认。默认曲仍在 `onTrack` 显示「默认BGM · 穿云越谷」，可在标题/游玩/暂停/结算自然响起。
- **水声**：唯一噪声床（旧名 wind，用户听感为水声）使用 `waterMul = 0.3 + 0.7*waterK`；`waterK=waterLevelAt(S.y)=1-smooth(6,55,S.y-WATER_Y)`。高/中空 0.3，贴水 1.0；暂停仍再乘 0.3 的 `windMul`。`Sfx.wind(k, waterK)` 第二参数省缺沿用存储值；`S.waterSound` 每帧保存。
- **贴水戏水**：
  - `WATER_Y=-3.2`；`WATER_SURFACE_Y=WATER_Y+1.8=-1.4`（身体中心）；`WATER_ENTER_Y=-0.4`；`WATER_EXIT_Y=4.8`。`S.y` 下限、鼠标 `ty=clamp(95+my*105, WATER_SURFACE_Y, 236)`、键盘 `ty` 下限均已放开；水面只在河床 `terrainH < WATER_Y-0.8` 且 `y<=ENTER` 时进入。
  - `S.waterMode` 下：`crash()` 直接 return 且 `S.invuln` 至少 0.25；`S.ty` 不由水模式强制（向上拉即可出水）；`S.tx=S.waterLane` 强制自动选道。
  - `pickWaterLane()`：33 条 lane（-32..32 每 2 m）；前瞻 120 m；先 4 m 粗筛再 1 m 细扫；碰撞半径 **1.9**（测试用 1.6）；每 .08 s 规划；评分为 `|ox-S.lx| + .02|ox| - 1.5(同当前 lane)`。无安全 lane 时回退 0。
  - 入水：先把 `head` 设到入水点并 `dragon.reset(head, (-pathDX,0,-1))`（收束俯冲留下的高空拖尾；同时清 `lagHist`、清 `puffs`）；然后 `waterFx.burst(wx,z,1)` + `sfx.splash()` + toast「贴水戏浪 · 无敌」（1.6 s，第六轮缩短）；`S.water` damp 到 1；`WaterFx.update` 在头前 4–26 m 生成船首白环、左右涟漪与水滴，水下不生成普通云粒 `puffs`。
  - **俯冲镜头（第六轮）**：龙身沿已飞轨迹排布，俯冲时后段身体与尾羽会横在追尾镜头与前方之间。`dragon.sightLineFloor(head, camZ, lookZ, lookY, margin)` 返回“视线越过龙身后段（≥8 m 脊环）与尾羽所需的最小镜头高度”，`main.js` 把它作为镜头高度的下限（目标余量 3 m，阻尼后硬下限余量 1.5 m）。平飞/爬升不触发，镜头保持 12.5 m；`S.dbgForce` 固定相机与标题环绕镜头不抬升。详见 `RACCOON_NOTES.md` §2。
  - 出水：`y>4.8` 或离开河床；`waterMode=false`；残环/水滴自然消散；`resetRun/tryRewind/finishRewind/teleport` 与**非继续态** `home()` 会清 `waterFx`/water 状态；暂停→回到标题的继续态会保留（标题冻结时停在原帧）。

## 构建链与单文件约束

1. `build.mjs` 从 `src/music/tracks.js` 读取 7 个文件，生成 `src/music/tracks.data.js`（base64）。
2. esbuild 将 `src/main.js` 打成 IIFE 并 `minify`；替换 `__HEAD_IMG__`。
3. 把 JS 和 `__DRAGON_IMG__` 内联进 `src/index.template.html`，并转义 `</script`、`<!--`。
4. 写 `dist/index.html`，随后写回根目录的网页成品（名为“（电脑版）…”的文件；没有时创建 `../椎普穿云越谷.html`）。

**不要**把资源改成外链/动态 import，也不要手改 `tracks.data.js` 或 `dist/index.html`；改源码后重新构建。

新增音乐：

```powershell
node tools/add-music.mjs "C:\path\to\Artist - Song.mp3"
node build.mjs
```

文件名格式是 `音乐家 - 歌名.mp3`（按第一个 ` - ` 分割），也可手改 `src/music/tracks.js` 覆盖。新增曲目会同时进入随机池，并受统一穿云低通影响。

## 回归测试与调试

当前副本的测试脚本已去掉原工作区绝对路径，统一读取本目录的 `dist/index.html`；浏览器默认 `C:/Program Files/CentBrowser/Application/chrome.exe`，可用环境变量 `BROWSER_PATH` 覆盖。它们会创建/覆盖 `shots/`（未随副本保留，跑完可删）。

| 命令 | 用途 |
| --- | --- |
| `node test.mjs q=1 tag` | 截图：`STEPS=title,play1,play2,tour,panels,rewind,face`；`W`/`H` 可设视口 |
| `node test9.mjs` | 第二轮：尾波时序、云风息线性、零风息 Shift、开局 3 档、云/窄区石峰、嘴 30%、爪第三姿态、Q 全身隐藏（14 checks） |
| `node test10.mjs` | **第十三轮重写**：首次打开 106905、死亡后为本局分数、标签改名、同页保留本次最高分、重开后保留上一局分数（7 checks） |
| `node test11.mjs` | **第三轮**（云检查已更新为第四轮）：自动加速/无按钮/桌面不触发、入水/无敌/18 s 自动避障/戏水 FX/出水、尾部双向风/抬尾增幅、**低层0云/其余原墨线**、水声 30%→100%、真实 coarse-pointer（17 checks） |
| `node test12.mjs` | **第三轮**：z=0/900/1800/2600/3800/5300/7900 七处下潜，各 12 s；校验全部入水、1.6 m 余量下 0 碰撞、3 条命、自动换道（3 checks） |
| `node test13.mjs` | **第八轮**：主页场景立即渲染并飞行；暂停→回主页后标题继续飞（镜头在龙前方）且本局存入 `S.snap`；继续飞行恢复位置/数据/天气/分数/回溯历史；死亡后头部视角非黑屏、「开始飞行」与新局重置；Q 复活后仍可继续（15 checks） |
| `node test14.mjs` | **第六轮**：俯冲时前方视野不被龙身后段/尾羽遮挡（平飞取景不变、俯冲到水、半空改平、贴水）、入水横幅文案与宽度（桌面 + 手机横屏）（9 checks） |
| `node test15.mjs` | **第七/八轮**：手机横屏等 8 种视口下标题/暂停/结算面板不滚动、开始按钮可见、HUD 不重叠、主页场景在飞；暂停→回主页后标题继续飞（头部视角）、继续飞行恢复存档；死亡后头部视角非黑屏（11 checks） |
| `node test16.mjs` | **第十轮**：灵珠 +0.05 风息、云内 0.26/s、副标题已删、桌面无 `#boot`、触屏端黑幕「加载中」→ `.glass` → 最终隐藏（8 checks） |
| `node test17.mjs` | **第十一轮**：灵珠碰撞箱与扫掠、继续飞行天气不变、鼠标左键加速与圆环、穿云/戏水/凌空圆环与首次不弹横幅、横幅无"·"、WebKit 桌面/iPhone 可运行、无 WebGL2 与无脚本提示（18 checks） |
| `node test18.mjs` | **第十二轮**：灵珠判定 12×10×9 m 与扫掠、撞墙指纹不变、俯冲/拉升/加速时的后腿鳍式系数、起点的固定/共享/随机与 344 条走廊（11 checks） |
| `node test19.mjs` | **第十三轮**：贴水浪花尺寸（环半径、飞沫尺寸与上扬速度）大于上一轮、飞行中鳍式、死亡后缓慢状态下后腿回到正常姿态（4 checks） |
| `node test20.mjs` | **macOS / Safari**：WebKit 内核配 macOS Safari 的 UA、Retina 2 倍，从磁盘直接打开；标题、实时飞行、鼠标转向与按住加速、键盘暂停/回溯、圆环教程、死亡结算、刷新后存档、窗口缩放（13 checks） |
| `node diag-mobile.mjs [tag]` | 诊断脚本（非回归）：各视口的面板溢出/按钮可见性/HUD 重叠，以及暂停→回主页的世界、镜头、噪声床快照 |
| `node diag-dive.mjs [tag] [--series]` | 诊断脚本（非回归）：真实循环下逐帧统计屏幕中央被龙身后段遮挡的比例，并在指定帧截图到 `shots/diag-<tag>-*.png` |
| `node sim.mjs lazy+casual 240` | 快进逻辑模拟（机器人）；`orb`、`wild`、`lazy` 等策略 |
| `node test2.mjs` | 龙身面朝向 1416 全朝外；回溯、冷却、结算复活 |
| `node test4.mjs` | **第四轮**：曲库池排除默认 BGM、首次/换一首/新局不出现默认；白天曲终→曲库；月夜曲终强制默认；默认曲结束回曲库；概率表/云低通/暂停/解码（16 checks） |
| `node test5.mjs` | 风息升档/封顶、灵珠计分、回溯清档（注：它手动 `addWind(0.55)` 只做函数级测试） |
| `node test7.mjs` | 腿部/肉垫/手环/胡须/腹部/生殖腔线特写；`ONLY=belly` |
| `node test8.mjs` | 前爪随机 wiggle/pinch、后腿随机 fin、胡须间隙、云粒距离、颈部间隙自检 |
| `node test6.mjs` | **已过时**：仍引用更早版本的 `l.wave`，会报错；用 test8/test9 |
| `node black.mjs`、`high.mjs`、`inside.mjs`、`puff.mjs` | 黑圈/墨线/云粒专项诊断 |

所有测试都是无头 SwiftShader，听不到真实声音，也不能代表真实显卡帧率；音频用 AnalyserNode 验证信号/截止/增益，截图靠人工查看。

**第四轮最终验证（构建 `FDE931CB…530BFE`）**

- `test13.mjs` 13/13：初始 `canContinue=false` +「开始飞行」；暂停→回到标题 →「继续飞行」、标题显示/HUD 隐藏；标题停留 1.7 s 后 z/t/月夜/风息/分数/冷却严格不变；`lives=2, orbs=4, gates=1, dist=321, bonus=77, wind=2.37, cd=5, y=111, lx=7, hist=6` 完整保留；继续后 z 仍在 -7800 附近（不是出发点）、月夜不变、数据保留、`cd≈4.8`、hist 增长；命撞光→over、`canContinue=false`、成绩保留、回标题显示「开始飞行」；再开始才重置（z≈-11、3 命、0 灵珠、风息 3、晨曦）；Q 复活后 `canContinue=true`、可再回标题「继续飞行」；0 pageerror。
- `test4.mjs` 16/16：pool 只有 7 首曲库、无默认；首次手势/40 次随机 pick/3 次换一首/死亡后新局都没有默认；白天曲终→曲库；`teleport(7800)` 得到 `timeName=月夜`、`sfx.night=true`；强制 `Math.random=0.01` 让曲终→默认 BGM（label「默认BGM · 穿云越谷」、`defaultOn=true`）；默认曲再结束→回曲库（即使仍在月夜且低随机）；纯函数表 `dayLow=library, nightLow=默认BGM, nightHigh=library, afterDefault=library, chance=0.35`；云低通 14400→~1006、暂停 `windMul=.3`、音乐 RMS 非静音、7 首解码、无 pageerror。
- `test11.mjs` 17/17：原自动加速、入水/无敌、18 s 自动避障、戏水 FX、尾部侧风、水声 30%→100%、真实手机环境均保持；云检查 `noLowClouds`：云数 >0、全部 `mask=1` 原墨线、0 个 `y<120`。
- `test9.mjs` 14/14：云统计 `[4,6,6,3,5,7,8,4,6]`、`cloudMin=3, cloudMax=8, cloudTotal=49, cloudBelow120=0`；其余 13 项不变。
- `test12.mjs` 3/3：七处贴水 0 碰撞、满命；`test2.mjs` `outward:1416, inward:0`；`test10.mjs` 7/7；`test5.mjs`、`test8.mjs`、`test.mjs` 全 exit 0。
- 预览已重拍；第四轮截图 `validation/2026-12-19-revision4/01…09`：01 继续飞行标题（月夜）、02 夜晚曲终默认 BGM 标题、03 月夜游玩（低层无云）、04 白天标题、05 晨曦（低层无云）、06 晨曦飞行、07 继续后恢复游玩、08 Windows exe 实机标题截图、09 Android 图标。
- 建议后续至少跑：`test2`、`test4`、`test9`、`test10`、`test11`、`test12`、`test13`。

第二轮（构建 `A42EE1F6…B12DFB`）14/14、7/7 的记录保留在 `DEEPSEEK_NOTES.md`。

## 踩过的坑（不要回退）

1. **单文件**硬约束：`file://` 不能加载外部 module/贴图；全部图片/音乐内联。
2. **远景没颜色**曾因天空穹顶深度测试；天空材质已 `depthTest/depthWrite=false`。
3. **同心摩尔纹**来自最近邻深度贴图 + 带小数偏移的拉普拉斯模板；`vzL()` 双线性原始深度修复，不要改回最近邻。
4. **龙身透明/看到内部**是管面索引写反；`test2` 断言 1416 面朝外。改躯干/尾波/侧风后必跑。
5. **断颈/露缝**由颈部前几节固定头骨后 + 颈圈球解决；尾巴动态摆动不得破颈部。
6. **全屏 45° 斜纹**（hatch）已从后处理移除；`uHatch` 与调色板 `hatch` 是未用遗留，勿启用。
7. **黑圈**仅加防护：障碍墨线减细/远淡、成片抑制、NaN guard、云粒近相机淡出；根因未确认。
8. **坡面深色三角碎屑（第二轮“杂乱线条”）**：地形颜色改用平滑顶点法线（`computeVertexNormals` + layer0 + `SMOOTH_TERRAIN` 分支 `vNormal`）；合并障碍改用独立 `mats.rock` 保留平法线。不要改回 `nmFlat`/删 `normal` 属性。
9. **第二轮墨线收敛值**：wob 1.5/1.2、th .78/.42、eN .92–1.50、rock .28、面积抑制 .96、edge .82、sky dry-brush .36、岩层 .78/.6。改动前对比 `validation/2026-12-19-revision/02-clean-cliffs.png` 与旧 `verify-play1.png`。
10. **第三轮全屏覆盖层**：`shaders.js` 已删 `grain`、`vignette`、`col*=vec3(1,.988,.958)`；当前只剩墨线/速度线/穿云白屏/回溯 wash/入场 `uFade`。再加任何全屏乘法/混合都会重新变脏；`uFade` 1.2 s 后必须为 1。
11. **尾波**：不要改回每环独立随机延迟（起皱）；用 `vnoise(s*2.6+4.7,t*.19)` 平滑 drift；`lagAt` 历史不足返回 0；`reset()` 清历史。侧风 `gust` 也必须是低空间频率、连续 damp；不要把 `gust.power` 写成每帧随机，否则会破坏平滑与 winding。
12. **Q 回溯显隐**：`tryRewind` 先 `root.visible=false + S.blink=0`；`step` 里 `visible=!S.rewind&&!blinkHidden`；`finishRewind` 置回 true；head 不要搬出 root。
13. **最高分（第十三轮改）**：`LAST_KEY='zhuipu-last-score'` 没有值时显示 `FIRST_PREV_BEST=106905`，每次 `gameOver()` 写入本局分数（不是取最大值）；`S.best` 是本次启动的最高分，不要在 `resetRun` 清它，也不要把两者混用。旧的双 key 已停用。
14. **风息空条**：WIND_MIN=.03；Shift 按住时不走被动回填；≤.03 归零并保持；WIND_START=3 在初值/`resetRun`/`start` 一致；标题/结算不蓄风息。
15. **云风息线性**：`if(c>.5) addWind(WIND_CLOUD*dt)` 是唯一来源；不要在 `!S.inCloud` 里一次 `+0.18`。`S.inCloud` 只做音效/提示。
16. **标题面板高度**：两行最高分加入后需 panel padding 16/14、keys line-height 1.75；1280×720 `scrollHeight==clientHeight`（标题龙图已在第八轮删除）。加文案后重测窄窗/720p 与手机横屏（`test15`）。
17. **手机自动加速**：`touchMode` 才启用（`?touch=1` 为强制测试口）；阈值 = `maxSpireTop()+18`，滞回 8；下限 **1.0 档**；到下限后 `autoBoost` 变 false 且必须禁用被动回填（`!(autoNow && wind>=AUTO_FLOOR)`），否则 1.0 附近抖动；不要依赖 `S.touch`（按钮已删）。桌面仍 Shift，不得被自动逻辑影响。
18. **贴水自动避障**：必须用 **粗筛 4 m + 细扫 1 m**（只有 6 m/2 m 扫描会漏掉薄石柱）；lane 需 -32..32 每 2 m 且规划碰撞半径 1.9（1.6 是测试余量）；`S.tx` 要直接设 `S.waterLane`，不要单帧 damp（鼠标分支每帧会重置 `S.tx`，曾导致只挪 0.5 m、撞柱）；`waterPlanT=.08`；无安全 lane 回退 0。改动后必跑 `test12` 七处。
19. **贴水状态**：`S.waterMode` 触发条件（`overWater && y<=WATER_ENTER_Y`）在 `step` 开头用上一帧位置判断，之后本帧自动选道才生效；**入水瞬间要 `dragon.reset(head, (-pathDX,0,-1))` + 清 `puffs`**，否则陡直俯冲的旧轨迹会让身体/尾巴从上方压住镜头；`crash()` 中需 `|| S.waterMode` 并保持 `S.invuln>=.25`；`resetRun/tryRewind/finishRewind/teleport` 及非继续态 `home()` 清 water/auto 状态与 `waterFx`（暂停→继续态保留并冻结），出水靠向上拉（不要在水模式强压 `S.ty` 到水面，否则无法出水）。
20. **戏水特效**：白环生成在 `dragon.spine[0]` 前方 4–26 m（相机后 38 m，生成在身体后半会被相机/身体挡掉）；入水 burst 用 `waterFx.burst`；水下不生成云粒 `puffs`；`WaterFx` 的环/水滴为 `/layer 1` 透明 MeshBasic，不参与墨线。
21. **水声声压**：唯一噪声床是 `windG`（旧名 wind）；`waterMul=.3+.7*waterK`；`waterK=1-smooth(6,55,y-WATER_Y)`；`Sfx.wind(k, waterK)` 存储 waterK，`applyState` 暂停时再乘 `.3`。在 `main` 的 playing 块每帧调用 `sfx.wind(speedK, waterLevelAt(S.y))`；`waterLevelAt(52)=0`、`(-1.4)=1`、10≈.942。别把参数颠倒成 z。
22. **云（第四轮改）**：**低层不生成云**——`world.js` 云循环在 `t<0.2` 直接 `continue`；中高层保持原 `mats.cloud` layer0 + 原墨线；`mats.cloudLow`、`layer1` 低云、`low` 标记在第三轮做过、第四轮已删，**不要恢复**。云数统计现在约 3–8/块、总数 <63，`test9`/`test11` 的旧「低云无墨层」断言已改。改云后看 `validation/2026-12-19-revision4/05-dawn-low-layer-empty.png`。
23. **测试脚本**：`test6` 是旧版残留；`test5` 手动 `addWind(.55)` 只测函数；`test4` 的 `wind` 字段是乘过高度系数的水/风增益，RMS 随曲目/乐段变化，阈值别写太高；`test11` 的 390×844 hasTouch 页面需给足导航 timeout；`test13` 在标题冻结时读 S，需等真实 rAF 稳定；`BROWSER_PATH` 可换浏览器。
24. **默认曲库（第四轮改）**：`Library.pool` 只含 7 首曲库，不含 default；`playNext()`（首次/换一首/新局）永远只抽曲库；只有 `loopTick→autoNext→pickAfterEnd` 在**自然曲终 + 夜晚 + rnd<.35 + 上一首不是默认**时选默认 BGM；默认曲结束后必回曲库。不要退回「默认参与随机池」，也不要让 `playNext` 走 `pickAfterEnd`。首次手势去重 250 ms 保留；`tracks.data.js` 28 MB 避免整文件打开；`tools/p1…p4` 一次性脚本勿重跑；长 heredoc 会截断，大改用小步 patch。
25. **继续飞行（第四轮定规则，第八轮改实现）**：`home()` 来自暂停且 `lives>0` 时必须 `snapshotRun()` 存 `S.snap`、按钮「继续飞行」，标题**不再冻结**（`frame()` 里没有 `titleHold`）；`start()` 的 resume 分支必须 `restoreRun(S.snap)`（回到存档位置与数据继续计分），不得 `resetRun/teleport/addIntro/playNext`；`gameOver()` 必须置 `canContinue=false` 并清 `S.snap`；`tryRewind()` 从 over 复活补 true；死亡后回标题按钮「开始飞行」并在再开始时重置。改后必跑 `test13`/`test15`。
25b. **相机下限**：`sightLineFloor()` 可能返回 `-Infinity`，乘以 `b = 0`（标题/结算的环绕镜头）会变成 `NaN`，相机与场景就废了；应用下限前必须 `Number.isFinite()`。
26. **打包**：只有 Android APK 封装在 `../packaging/android/`（不在 `src` 内）；改 HTML 后先 `node build.mjs`，再用 `packaging\android\refresh.ps1` 重打，不要把旧 HTML 打进包。**Android 17** 已修 `DecorView` 空 `WindowInsetsController` 的启动 NPE（见 `packaging/android/README.md` §12）。Windows 版就是根 `../椎普穿云越谷.html` 单文件；Electron 打包工程（`packaging/windows/`）已于 2026-12-20 按用户要求删除，不要恢复。
27. **俯冲镜头（第六轮）**：龙身沿已飞轨迹排布，俯冲时后段身体与尾羽会横在追尾镜头与前方之间。`dragon.sightLineFloor()` 给出“视线越过龙身后段（≥8 m 脊环）与尾羽所需的最小镜头高度”，`main.js` 把它作为镜头高度下限（目标余量 3 m，阻尼后硬下限余量 1.5 m）。**不要**为了“让镜头别乱动”把它去掉：去掉后俯冲时屏幕正中心 75–94% 被盖住。平飞/爬升不触发（镜头保持 12.5 m），`S.dbgForce` 与标题环绕镜头不抬升；改 `dragon.js` 的脊环/尾羽几何后要重跑 `test14.mjs`。
28. **入水横幅（第六轮）**：文案是 `贴水戏浪 · 无敌`（1.6 s），不要再写回 `贴水戏浪 · 自动避障 · 无敌`（2.4 s）；自动避障与无敌的行为在 `S.waterMode` / `pickWaterLane` / `crash()` 里，不在横幅文案里。
29. **面板不滚动（第七轮）**：`.panel` 是 `overflow:hidden` + `touch-action:none`；短屏靠自适应布局放得下（高度 ≤700 px 紧凑单栏并隐藏 `.keys`，≤520 px 标题页左右两栏 `.tcol`）。不要改回 `overflow:auto`（手机横屏下“开始飞行”会被挤出可见区域），也不要把 `#btnSkill` 的窄屏缩小规则挪回基础规则之前（会被后面的同优先级规则覆盖）。
30. ~~冻结标题页的噪声床（第七轮）~~：已随第八轮“标题不再冻结”删除（`Sfx.setHold` / `hold` 不再存在），噪声床随标题飞行正常驱动。
31. **血条图标（第九轮）**：三个槽位固定为 `assets/lives/life1.png`（开心）、`life2.png`（平静）、`life3.png`（晕），顺序与图不要换；换图时改 `tools/make_life_icons.py` 重新生成。`setLives()` 按 `LIFE_IMGS` 顺序填槽，掉命仍从右往左加 `.lost`。
32. **灵珠风息与云风息（第十轮）**：灵珠收集时 `addWind(WIND_ORB=0.05)`；`WIND_CLOUD` 现为 0.24（云内合计 0.26/s）。两者都在 `tune` 里，`test9`/`test16` 按 `tune` 计算期望；不要改回「灵珠不加风息」或 0.16。
33. **启动黑幕（第十轮）**：`#boot` 只在触屏端启用，桌面端直接移除；`.glass`/`.gone` 由 `bootTick()` 在 `S.fade>=1` 之后触发，顺序不要颠倒（黑幕必须在标题可见前盖住画面）。想让「加载中」在 `.glass` 时隐去，必须给 `#boot.glass span` 同时写 `animation:none`，否则 `bootpulse` 的 opacity 关键帧会盖掉 `opacity:0`。Android 侧不要再放回启动图（`splash_logo.png`、`title_art.webp` 已删）。
34. **新手教程（第十一轮）**：教程一律用 `#coach` 圆环标识，不要再拿一行字横幅当教程（用户明确拒绝）。每个主题只教一次（`zhuipu-coach-v1`，`?coach=1` 重播）；`high` 只在触屏、`mouse` 只在桌面出现。圆环坐标要留出 HUD 与说明纸牌的边距（左右 120 px、上 110 px、下 150 px）；"凌空"圆环锚在龙头屏幕位置的正上方，不要锚前方世界坐标（镜头偏侧时会压到右上角按钮）。
35. **文字自动放大（第十一轮）**：`html,body` 必须保留 `-webkit-text-size-adjust:100%`，否则移动端浏览器会把小段文字放大（实测约 1.7 倍）并挤出屏幕。
36. **灵珠碰撞箱（第十一轮引入，第十二轮加大）**：`ORB_PICK = { x: 12, y: 10, z: 9 }` + 沿 z 扫掠；不要改回 `dx*dx+dy*dy+dz*dz < 30`（半径 5.5 m 且不扫掠，高速低帧率会漏）。调它时不要碰 `world.collide()` 和它的 1.1 m 调用半径（撞墙判定），`test18` 的指纹会兜住。
37. **继续飞行天气（第十一轮）**：有存档在标题页时 `applyPalette` 用 `-S.snap.z`；不要改回 `-S.z`，否则演示飞行会把天色带跑，继续飞行时跳变。
38. **Safari**：WebGL2 缺失要显示 `#fatal` 而不是白屏；画布/HUD 不用 `inset` / `100vh`；音频解锁要 `touchend` / `click`。
39. **俯冲后腿（第十二轮）**：`dragon.js` 的 `diving = vel.y < DIVE_VY` 只作用于后腿鳍式目标 `forced || (stream.on && !diving)`；不要删掉它（用户截图里俯冲时后腿收成鳍状），也不要顺手让前爪在俯冲时进入第三套姿态（那只在按住加速时出现）。
40. **随机起点（第十二轮）**：`START_Z` 在页面加载时定一次，`resetRun()` 与初始 `S.z` 都用它；不要改回 `q.get('z') || 0`，否则每次打开都是同一处。改了起点逻辑就要同步给所有回归脚本的 `&start=0`。
41. **贴水浪花（第十三轮）**：`splash.js` 的贴水分支里环的 `s0/s1` 与飞沫的 `size`/上扬速度已放大约 1.5 倍、环带加厚；改回旧数值会回到用户嫌小的浪花。入水瞬间的 `burst()` 不在这条规则里。
42. **缓慢状态后腿（第十三轮）**：`slow = vel.length() < SLOW_SPEED(30)` 与 `diving` 一样只作用于后腿鳍式目标；结算（速度约 20）时后腿必须回到正常姿态，不要为了"让鳍式多出现"而放宽它。

## 交接与可移植性

- 原始未改工作区：`C:\Users\28459\WorkBuddy\2026-12-18-22-34-21`。
- 任何 DeepSeek 改动见 [`DEEPSEEK_NOTES.md`](DEEPSEEK_NOTES.md)；最小合并包为工作区根目录 `handoff-2026-12-19/`（累计当前全部改动）。
- 相对基线累计改动文件：`src/main.js`、`dragon.js`、`world.js`、`shaders.js`、`index.template.html`、`audio.js`、`music.js`，新增 `src/splash.js`；新增 `test9.mjs`、`test10.mjs`、`test11.mjs`、`test12.mjs`、`test13.mjs`、`test14.mjs`、`test15.mjs`、`test16.mjs`、`test17.mjs`、`test18.mjs`、`test19.mjs`、`test20.mjs`；重拍 `preview/`；新增三轮 validation；`src/core.js`、`build.mjs`、`assets/` 未改（13 个旧测试脚本只做路径可移植性小改）。`node_modules` 不需回拷。
- 若只交付游戏改动：同步以上 8 个 `src` 文件（含 `splash.js`）并重新构建，带成品 HTML + `dist/index.html` + `DEEPSEEK_NOTES.md`；测试可一并带。
- 基线清单 `docs/baseline.sha256` 记录接手时 49 项；当前副本与其不同属预期（源码/测试/preview/成品改动）。原工作区仍与基线 49/49 完全一致。
- `reference/`、`validation/`、README、DEEPSEEK_NOTES 是 DeepSeek 新增，不需合并回原工作区。
- 构建/验证环境：Node v24.22.3（DSH 路径见上；本副本用 PATH 上的 Node v24.15.0），CentBrowser `C:/Program Files/CentBrowser/Application/chrome.exe`（`BROWSER_PATH` 可换），无头 SwiftShader；真实 GPU 帧率与真实听感未验证。
- APK 封装说明、签名/运行/刷新命令与产物校验见 `../packaging/android/README.md`（以及根 `../README.md` 的交付物表）。Windows 版就是根 `../椎普穿云越谷.html`，没有单独的封装工程。

## 原始上下文

- 完整用户提示词：`../PROMPTS.md`
- 原模型记忆：`../.workbuddy/memory/2026-12-18.md`
- 工作区总说明：`../README.md`
- 全部改动与验证：[`DEEPSEEK_NOTES.md`](DEEPSEEK_NOTES.md)
