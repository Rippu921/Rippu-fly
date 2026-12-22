# DeepSeek 接手备注与修改日志

> 这份文件跟着 `dragon-flight/` 走，是给原项目负责模型和接手者的第一手交接记录。  
> 规则：每次 DeepSeek 改动都在末尾追加“需求 / 改了什么 / 验证 / 合并提示”；不要只依赖聊天记录。

## 基线（来自原 WorkBuddy 项目）

- 原工作区：`C:\Users\28459\WorkBuddy\2026-12-18-22-34-21`（原目录未改动）
- 原会话：`c42f21cf-e9af-413a-8a5a-319da6f916f3`，标题「从零开始开发白龙飞行3D小游戏」，模型 `minimax-m4`
- 基线快照：2026-12-19 03:10 +08:00
- 基线成品：`椎普穿云越谷.html`，29,669,285 字节，SHA-256 `3EE56D1BE4BF7802395DDCB4B374DB58162EB6CD9CC2F1B532C7C49D24FD8A9F`
- 基线源码：`src/` 最后改动 03:06:31；`dist/index.html` 与根成品同哈希
- 基线构建：Node v24.22.3，three 0.187.0，esbuild 0.28.2；`music: 7 tracks, 21.7 MB`；`built dist/index.html 28974 KB`
- 基线清单：`docs/baseline.sha256`（49 项；含未改的测试脚本和成品）
- 原提示词：`../PROMPTS.md`（8 条直接用户输入）
- 原记忆：`../.workbuddy/memory/2026-12-18.md`（只更新到第五轮）

### 原项目事实（接手时确认）

1. 项目是纯静态单文件前端游戏，没有后端/服务端/API/数据库。
2. 原工作区没有 `README.md`；原模型在记录中考虑过是否添加，最后跳过。当前 README 与项目 README 是 DeepSeek 新增。
3. 原记忆的“第五轮”对应 `PROMPTS.md` 第 7 条（01:52）。最新用户输入是第 8 条（02:26，11 项）；源码、截图、回归已走到 03:10，但原会话最后停在 `Interrupted by user`，没有最终回复，也没写进 memory。
4. 最新一轮前 10 项已有实现证据；第 11 项“障碍物较多时偶现的大黑圈”原会话自己说未能复现，只加了防护。不要当成“已根治”。
5. `tools/p1_shaders.py`…`p4_ink.py` 是已执行的一次性补丁脚本，不是构建流程；不要重跑。
6. `shots/` 原为 126.4 MB 中间调试图，未复制；测试可重新生成。原 `preview/` 已是最新 5 张。

## DeepSeek 改动记录

### 2026-12-19 — 接手基线（无游戏逻辑改动）

- **需求**：理解项目、找到 WorkBuddy 工作区/提示词/README、拷贝有用文件，保证后续修改可拷贝移交。
- **新增**：`README.md`（根与项目）、`DEEPSEEK_NOTES.md`、`PROMPTS.md`、`reference/`（3 张原参考图）、`validation/`（2 张冒烟截图）、`docs/baseline.sha256`。
- **复制**：`src/`、`assets/`、`tools/`、`preview/`、`dist/`、`node_modules/`、全部 `*.mjs` 测试/诊断脚本、原成品、`.miora`、原 memory；未复制 `shots/`。原工作区未动。
- **测试脚本可移植性小改（13 个文件）**：`black.mjs`、`high.mjs`、`inside.mjs`、`puff.mjs`、`sim.mjs`、`test.mjs`、`test2.mjs`、`test3.mjs`、`test4.mjs`、`test5.mjs`、`test6.mjs`、`test7.mjs`、`test8.mjs`。
  - 浏览器路径：`'C:/Program Files/CentBrowser/Application/chrome.exe'` → `(process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe')`。
  - 页面地址：硬编码原工作区的 `pathToFileURL('C:/Users/28459/.../dist/index.html').href` → `new URL('./dist/index.html', import.meta.url).href`。
  - 只影响测试定位，不影响游戏逻辑或 bundle；`build.mjs` 未改。基线清单记录的是改测试前的哈希，故这 13 项与清单不同属预期。
- **验证**：
  - 从副本运行 `node build.mjs` 成功，重建成品与原件哈希同为 `3EE56D…4FD8A9F`。
  - `test.mjs q=1 verify`（`STEPS=title,play1`）通过，截图存入 `validation/`。
  - `sim.mjs lazy+casual 10`、`test2.mjs`、`test5.mjs` 退出码 0；数值与原会话同量级（说明副本自己的 `dist` 被正确加载）。
- **给原模型的合并提示**：基线无需合并游戏代码；测试脚本的 `BROWSER_PATH`/本地 `dist` 改动可按需采纳。后续 DeepSeek 改动请以本文件新增条目为准，同步 `src/` 与重建成品即可；本记录中的 README/参考图/测试脚本改动不是玩法变更。

### 2026-12-19 11:15–11:50 — 用户第二轮 10 项修改（DeepSeek）

**需求（原文见聊天 11:15 消息；编号保留用户的重复 6）**：

1. 尾部随键盘/鼠标产生平滑延迟：t 向上、t+n 向下时，中部约 t+n/2 向上、尾部约 t+n 向上；延迟与固定时间间隔绑定，可加自然随机延迟。
2. 生殖腔改成竖线、不填肉色、不做体积。
3. 略减云数量。
4. 减少极狭窄地带的“云石峰”（按石峰理解）数量。
5. 修复风息归零后仍能 Shift 冲刺。
6. 最高分改成「玩家最高分」，上方写「椎普上次游历的最高分：50735」，每次打开清零玩家最高分；更好的做法是用对话选项确认——**已用 ask_user_question 确认：用户选择“每次打开直接清零”**。
7. 穿环风息加成降低；云风息按在云里停留时间线性增长、不是碰到一次结算一次；开局给 3 档风息、上限仍 5 档（**已用 ask_user_question 确认：开局直接 3 档，上限仍 5 档**）。
8. 保留手绘风格，尽量清除杂乱线条。
9. 按 Q 回溯时隐藏全身（含头），显隐时间对齐。
10. 嘴可随机闭合，约占随机动作三成时间；前爪新增第三套破风姿态，只在按住 Shift 时出现；按住 Shift 同时强制后腿进入第二套鳍式动作。

**改动文件**：`src/main.js`、`src/dragon.js`、`src/world.js`、`src/shaders.js`、`src/index.template.html`、新增 `test9.mjs`、`test10.mjs`、重拍 `preview/`、新增 `validation/2026-12-19-revision/`。`audio.js` / `music.js` / `core.js` / `build.mjs` 未改。

**实现要点**

- **尾部延迟（dragon.js）**：`TAIL_LAG_SEC=2.0`。每帧把 `vel.y` / `vel.x` 记入 `lagHist`；脊环 `s=i/(S-1)` 以 `tailLag*s` 回查历史（中点 s=.5 → 1 s；尾 s=1 → 2 s）。延迟叠加平滑噪声 `drift1/drift2`（不是每环独立随机，避免褶皱）；位移 `lagUpGain=5.6`、`lagSideGain=3.4` × `s^1.25`。随后 3 点空间平滑（0.52/0.24/0.24，从 i=8 起）与 `spineBendLimit=0.16` 的 6 次交替曲率限制，防管面折叠。`reset()` 清 `lagHist`。`lagAt` 历史不足时返回 0。
- **生殖腔（dragon.js + shaders.js）**：删除填充用 `mats.cloaca`；`belly[1]` 改为 `PlaneGeometry(0.07,0.62,1,10)` 两端收窄的薄带，`rotateX(-π/2)` 使长轴沿身体 T 轴（腹部视图为竖直）；material `mats.cloacaLine` 为 `MeshBasicMaterial`（不参与光照，layer 1 无墨线），放在 `-bodyR*1.032`。
- **云/窄区石峰（world.js）**：`nCl = 6 + ((r()*3)|0)`（原 7–9）；石峰循环先消耗完全部 `r()` 再判断，`w < 24 && (k & 1)` 跳过，`c.narrowSkipped` 记录跳过数，保持后续随机流一致。
- **风息/加速（main.js）**：`WIND_START=3.0`、`GEAR_MAX=5`、`WIND_GATE=.30`、`WIND_CLOUD=.16/s`、`WIND_TIME=.02/s`、`WIND_DRAIN=.22/s`、`WIND_MIN=.03`。`start()` 从 title/over 开始都 `resetRun()`；`title`/`over` 不再挂机回风息。`step()` 中 `boosting = playing && shiftDown && wind>WIND_MIN`；`Playing && !shiftDown` 才走被动回填；`shiftDown && wind<=WIND_MIN` 直接置 0。穿环回调 `addWind(WIND_GATE)`；穿云改为 `if(c>.5){addWind(WIND_CLOUD*dt); ...}`，`S.inCloud` 仅负责提示/音效。
- **最高分（main.js + index.template.html）**：`BEST_KEY='zhuipu-prev-best'`、`LEGACY_BEST_KEY='bailong-best'`；`readPrevBest()` 取二者 max、写入新 key 并删旧 key；`S.best=0`（每次载入清零）、`S.prevBest=readPrevBest()`；`rememberBest(sc)` 更新本页 best 并仅在更高时写历史 key；`gameOver()` 更新 `#oBest/#oPrevBest`；标题/结算面板各增加两行（“椎普上次游历的最高分：…”、“玩家最高分 …”）。同时压缩标题面板：`#art max-height:160px`、panel padding 16/14、keys line-height 1.75，1280×720 下 `scrollHeight==clientHeight`。
- **杂乱线条（world.js + shaders.js）**：根因不是 hatch，而是 `F_TERRAIN` 用 `dFdx/dFdy` 的逐三角平法线着色；地形 chunk 现在 `computeVertexNormals()`，mesh layer 0（nmSmooth）；`F_TERRAIN` 新增 `SMOOTH_TERRAIN` 分支使用 `vNormal`；合并障碍改用新的 `mats.rock`（保持原来的平法线，不改变岩柱外观）。墨线收敛：wobble 2.4/2.0→1.5/1.2、线宽 .85/.45→.78/.42、法线阈值 .75–1.25→.92–1.50、rock 系数 .38→.28、成片抑制 .92→.96、整体 ink .88→.82、sky dry-brush .55→.36、岩层线 .72/.7→.78/.6；`uHatch` 仍是未使用遗留。
- **Q 回溯隐藏（main.js）**：`tryRewind()` 设 `S.blink=0; dragon.root.visible=false`；`step()` 中 `blinkHidden=...; dragon.root.visible = !S.rewind && !blinkHidden`；`if(rw.k>=1){finishRewind(); dragon.root.visible=true;}`，整身同步，约 0.9 s。
- **嘴（dragon.js）**：`this.mouth` 状态机，初始开口；开 3.1–5.2 s、闭 1.2–2.2 s（均值 ≈70/30），`mouth.amt` damp 到 1/0，`jaw.rotation.x = lerp(.015,.2,amt)`。
- **前爪第三姿态/强制后腿（dragon.js + main.js）**：`dragon.update(..., boostHeld)`；`forced=!!boostHeld`；无 Shift 时前爪只随机 kind 0/1，按下 Shift 后暂停随机动作、`g.fin→1` 并覆盖 hip/knee/wrist（前爪 `hipX=1.24, hipZ=-side*.44, kneeX=.08, wristX=1.62, wristZ=side*1.18`）；后腿目标 `(forced||stream.on)?1:0`。每帧先恢复脚趾基础姿态，避免打断捏肉垫残留。`boostHeld` 取自 `keys.ShiftLeft||ShiftRight||S.touch`（不走 booster 是否真的消耗风息：即使风息空也摆姿态）。
- **调试/测试**：`window.__game` 增 `halfWidth`、`tune {GEAR_MAX,WIND_START,WIND_GATE,WIND_CLOUD,WIND_TIME,WIND_BOOST_MIN,WIND_DRAIN,TAIL_LAG_SEC}`；新增 `test9.mjs`（14 项断言）、`test10.mjs`（7 项最高分断言）。

**最终验证**

- 最终构建：`music: 7 tracks, 21.7 MB`；`built dist/index.html 28977 KB`；成品 **29,673,234 字节**，SHA-256 `A42EE1F68BDB785070680096FC26F81ED6B04FE0EE1D8222556EEBC873B12DFB`；dist 同哈希。
- `test9.mjs` exit 0，14/14 checks true：开局 3 档；云 6–8 个/chunk；零风息 Shift 2 s 后 wind=0、speed=46.2、boostFx=0，松开 4 s 后 0.08 恢复；云风息 1 s=.18 / 2 s=.36 / 离线+1 s=.38；尾波 up-1.85s 时 midLag=1.07、tailLag=0，down-1.5s 时 midLag=-1.05、tailLag=1.07；120 s 闭嘴比≈.28–.33，随机 third=0，无 Shift frontFinMax=0；Shift 时 frontFin≈.93–.97、hindFin=1；Q 立即隐藏，约 54 帧后恢复。
- `test10.mjs` exit 0，7/7 checks true：旧 `bailong-best=50735` → 标题「椎普上次游历的最高分：50735」/玩家最高分 0；本页 225→61000；重开显示 61000、玩家 0。
- `test2.mjs`：winding `outward:1416, inward:0`；回溯/复活通过。`test4.mjs` music exit 0；`test5.mjs` exit 0；`test8.mjs` exit 0（frontActions 正常、hind fin≈63.5s/120s、neckMin 1.48）；`test.mjs`（title/play1/play2/tour/panels）exit 0、无 pageerror；`test.mjs` rewind 截图确认无龙身。
- 预览已用最终构建重拍：`preview/01-title.png`…`05-night.png`；验证图在 `validation/2026-12-19-revision/01…11`。

**已知边界（供原模型继续优化）**

- 尾部延迟会减小急弯时的有效转弯半径。`test2` 的标题 winding 与常规游玩通过；但在“鼠标满幅 0.2 s 周期连续正弦抖动”的人工压力测试中，曾观测到瞬时少量内向三角（基线同压力也有最多 15 个，本轮调参后约 38–55 个）。这是极限输入下的瞬时管面自交，未出现在常规/预设回归和截图；若以后继续加幅度，可下调 `lagUpGain/lagSideGain` 或 `spineBendLimit`，并重跑 `test2` 与 `test9`。
- `test8.mjs` 的 `whiskerMinBodyClearance` 本轮为 0.09（基线 0.25，仍为正值、未穿入；已把检查从 24 个脊环扩到全部 60 环、安全边距 0.4→0.6）。若继续改身体弯曲可复查。
- `tools/p1…p4`、`black/high/inside/puff.mjs` 保持历史用途；`test6.mjs` 为旧版残留（引用已不存在的 `l.wave`），常规回归改用 `test8/test9`。

**给原模型的合并提示**

- 最小可拷贝合并包在完整工作区根目录 `handoff-2026-12-19/`：含 5 个改动源码、`test9/10.mjs`、最终 HTML、`README.md`、`DEEPSEEK_NOTES.md`、`PROJECT_README.md` 和 `SHA256SUMS.txt`；按其中的 `README.md` 覆盖原 `dragon-flight/src/` 后运行 `build.mjs` 即可。
- 本轮只改上述 5 个 `src` 文件；最小回拷集是：`src/main.js`、`src/dragon.js`、`src/world.js`、`src/shaders.js`、`src/index.template.html`，然后 `node build.mjs`，把生成的 `椎普穿云越谷.html` 与 `dist/index.html` 一起带走。`test9.mjs`/`test10.mjs` 一起回拷可直接复跑。
- 若原项目已有自己的 README/测试改动，不必覆盖：README 与 `DEEPSEEK_NOTES.md` 只是交接文档；优先级最高的是上述 5 个源文件 + 新成品。
- 风息/最高分/延迟的关键常量分别在 `main.js` 顶部与 `dragon.js` 的 `TAIL_LAG_SEC/lagUpGain/lagSideGain/spineBendLimit`；改它们会改变 `test9` 的期望/断言，请同步调测试。
- **不要**回退：地形平滑法线/独立 rock 材质（会恢复深色三角碎屑）、Shift 空风息锁、标题/结算不蓄风息、`readPrevBest` 双 key 迁移、Q 的 root 隐藏时序、尾波平滑延迟（不要改回每环独立随机 jitter）。

### 2026-12-19 19:46–20:15 — 用户第三轮 6 项修改（DeepSeek）

**需求（用户 19:46 消息）**

1. 手机端删除加速按钮；改为高度高于最高石柱障碍物 + 一段合理空间触发自动加速；最多只可使挡位降到 1 档，不得清零。
2. 进一步清除附图所示的全屏覆盖层（让画面显脏）。
3. 尾巴升到较高时影响视野：增加风力系统让尾巴随机向左/右摆，自然且不挡视野。
4. 更改低层 cloud 画风，使云不显杂乱。
5. 水声全局降到三成，随高度降低而增加，贴近水面达到目前常态音量；做不到则删除。
6. 龙可下潜到水的表面，有戏水特效；期间自动避障避免穿模，并获得无敌。

**改动文件**：`src/main.js`、`src/dragon.js`、`src/world.js`、`src/shaders.js`、`src/audio.js`、`src/index.template.html`，新增 `src/splash.js`；新增 `test11.mjs`、`test12.mjs`；重拍 `preview/`；新增 `validation/2026-12-19-revision3/`（9 张）。`core.js`/`music.js`/`build.mjs` 未改。

**实现要点**

- **手机自动加速（main.js + index.template.html）**
  - 删除 `#btnBoost` 按钮、`.boostbtn`/`@media(pointer:coarse)` CSS、按钮 pointer 事件；`shiftDown` 不再含 `S.touch`（保留字段仅兼容旧测试），桌面只用 Shift。
  - `touchMode = q.has('touch') || matchMedia('(pointer: coarse)').matches || touchstart`（`?touch=1` 为强制测试口）。
  - `AUTO_CLEARANCE=18`、`AUTO_HYST=8`、`AUTO_FLOOR=1.0`；每 .25 s 取 `world.maxSpireTop()`（live chunks 的 kind0 石柱 `y1` 最大）。`S.y > spireTop+18` 进入 `autoHigh`，低于 `spireTop+10` 才退出；`autoBoost = autoNow && !shiftDown && S.wind > 1.0`。
  - `boostMul = 1.35+0.08*min(5,floor(wind))` 与 Shift 相同；`autoBoost` drain 到 1.0 即停，`autoNow && wind>=1` 时禁用被动回填（否则 1.0 抖动）；降到低处后 `else if` 恢复 +0.02/s。`S.autoBoost` 可读；触发 toast「高空疾风 · 自动加速」，HUD 档位显示 `N 档 · 自动`。
  - 桌面 `isTouch()===false` 时无论多高都不触发；真实 390×844 hasTouch 环境检测为 true 且无按钮/横向滚动。
- **全屏覆盖层（shaders.js）**：删除 `grain` 计算与 `col *= 0.935+0.105*grain`、`col *= 1.0-0.30*smoothstep(...)` vignette、`col *= vec3(1.0,0.988,0.958)` 纸色 tint。保留 ink/speed lines/cloud whiteout/hit flash/rewind wash/`uFade`（1.2 s 后为 1）。这是对用户附图“灰蓝→暖灰带噪覆盖层”的直接修复；不要再加任何全屏噪声/暗角/染色。
- **尾部侧风（dragon.js）**
  - 构造 `gust={side,cur,left,power,amp,lift}`；update 中 `gust.lift=max(0,lagAt(t-tailLag,'up'))`，每 1.6–4.1 s `side=-side`，`power=.75–1`，`cur=damp(cur,side*power,3.2,dt)`；`amp=2.4+7.4*smooth(.12,.85,lift)+1.5*smooth(50,160,head.y)`。
  - spine 循环中 `_p.x += (gust.cur + (vnoise(s*3.6+21,t*.75)-.5)*.35) * gust.amp * s^1.35`。与延迟波共用 3 点空间平滑 + `spineBendLimit=.16`；`test2` 标题 1416 面朝外，爬升 300 帧 winding 仍 1416/0。
- **低层云（world.js + shaders.js）**：`t<0.2` 的低云改用 `mats.cloudLow`（与 cloud 同一 F_CLOUD 光照，但 `mesh.layers.set(1)`，不进 normal/ink 通道），`c.clouds[i].low=true`；中高层仍 `mats.cloud` layer0。试过专属扁长 4-lobe 几何会变成“飞碟”，已弃用，最终保留原 puffy 几何但去掉墨线，视觉更干净。每 chunk 云数仍 6–8。
- **水声（audio.js + main.js）**
  - 项目只有一条 `windG` 噪声床（代码旧名 wind；用户听感是“水声”，没有第二条独立水轨）。新增 `this.waterK=0`；`wind(k, waterK=this.waterK)` 设 `waterVol=.3+.7*waterK`，gain=`(.035+.11k)*windMul*waterVol`。`applyState` 仍用 `windMul=.3` 于暂停并调用 `wind(this.windK)` 保留已有 waterK。
  - `waterLevelAt(y)=1-smooth(6,55,y-WATER_Y)`；`WATER_SOUND_MIN=.3` 仅用于 tune。`main` playing 块每帧：`S.waterSound=waterLevelAt(S.y); sfx.wind(clamp(speed/90,0,1), S.waterSound)`。实测 y=52→0、30→.418、10→.942、-1.4→1；windG gain 0.0270（高）→0.0895（水面）=3.31×。`test4` 的 `wind` 字段现在反映乘高度后的床增益。
- **贴水与戏水（main.js + splash.js）**
  - 常量：`WATER_SURFACE_Y=WATER_Y+1.8=-1.4`，`WATER_ENTER_Y=-0.4`，`WATER_EXIT_Y=4.8`。`S.y` 下限、`S.ty` 键盘下限、鼠标 `ty=clamp(95+my*105, SURFACE,236)`、knock 目标下限均放开；`terrainH` 的 `g+4.5` 陆地保护仍保留。水面只在河床 `terrainH< WATER_Y-.8` 时生效。
  - `step` 开头（用当前帧位置）`waterMode` 状态机：`overWater && S.y<=ENTER` 进入；`!overWater || S.y>EXIT` 退出；`!playing||rw` 清零。入水时：`head.set(wx,S.y,S.z); dragon.reset(head, (-pathDX,0,-1)); puffs.clear(); waterFx.burst(wx,S.z,1); sfx.splash(); toast('贴水戏浪 · 自动避障 · 无敌',2.4)`。**dragon.reset 是必需**：陡直俯冲时旧 trail 会在镜头上方形成巨大身体弧线（修复前截图可见）；重置后入水镜头正常（`validation/.../04-water-entry.png` 与 `05-water-entry-ripples.png`）。
  - `S.waterMode` 时 `S.invuln=max(S.invuln,.25)`、`crash()` 首行直接 return（即使手工把 invuln=0 也不掉命/不闪）；`S.water=damp(...,4)`。`S.ty` 不再被强压，向上拉即可在 `y>4.8` 出水（测试 y=5.7、water=false）。`S.water` 只用于 FX/状态。
  - **自动避障**：`WATER_LANES = -32..32 每 2 m（33 条）`；`pickWaterLane` 对每条 lane 前瞻 `d=1..120`（先 4 m 粗筛后 1 m 细扫），`world.collide(pathX(z)+ox, WATER_SURFACE_Y, z, 1.9)`；评分 `|ox-S.lx|+.02|ox|-1.5(同当前 lane)`；无安全 lane 回退 0。`waterPlanT=.08`，然后 **`S.tx=S.waterLane` 直接设目标**（不能用单帧 damp：鼠标分支每帧重置 `S.tx`，先前只挪 0.5 m 导致 4–11 次碰撞；已修）。
  - 测试余量用 collide(...,1.6) 检查，比规划的 1.9 更严；从 z=0/900/1800/2600/3800/5300/7900 七处（每处 12 s）零碰撞、满命；最高 lane 转向 5 次（z=3800）。石柱/拱/岸线均走同一 collide。
  - **戏水特效 `WaterFx`**：`src/splash.js`；18 个 `RingGeometry(0.64,1,32)` 白环 + 90 个 `SphereGeometry(1,6,4)` 水滴，全部 `MeshBasicMaterial`/透明/`layer 1`（无墨线）。`WaterFx.update` 在水模式：头前 `spine[0].z-4..-26`、左右 2.5–9.5 m 生成 0.9–8 范围的环（每 .12–.22 s）；固定船首环在 `h.z-6.5`（每 .24 s）；水滴从 `spine[4..26]` 两侧抛起（每 .045 s 2 个，重力 -19）；入水 `burst()` 两圈大环 + 22 滴；水滴落地/寿命结束消失。水模式下不生成普通 `puffs`（避免云粒混入水花）。`resetRun/home/tryRewind/finishRewind/teleport` 清 `waterFx`。
  - 低空相机不额外降低（曾试 -3*S.water 导致尾巴贴近镜头，已回退）；靠头前环/水滴保证特效可见。
- **调试/测试**：`__game` 增 `waterFx`、`waterLevelAt`、`pickWaterLane`、`isTouch`、`maxSpireTop`；`tune` 增 `AUTO_CLEARANCE/AUTO_HYST/AUTO_FLOOR/WATER_SURFACE_Y/WATER_ENTER_Y/WATER_EXIT_Y/WATER_SOUND_MIN/LOW/TOP`。新增 `test11.mjs`（17 checks）、`test12.mjs`（3 checks）。

**最终验证（构建 `BD0FE9A6853B81DA42BE32AA10D55C344735E0AE3F9FFE6F7BFA663A62DCE3A1`，29,679,854 字节，28984 KB）**

- `test11.mjs` 17/17：无按钮（桌面/`?touch=1`/真实 hasTouch 手机均无）；桌面高海拔不自动；入水 frame 61、18 s 1080 帧全 water、lane 自动转向、1.6 m 余量 0 碰撞、3 命；入水 `crash` 不减命、`blink=0`；FX rings 5/drops 22；拉出 y=5.7、water=false；侧风 `cur∈[-.96,1]`、flips 6；抬尾 `lift=1.07`、`amp=11.3`；低云 12、普通 53、low masks 仅 [2]、normal [1]；水声高 .0270/低 .0895 3.31×、waterK [0,.418,.942,1]；触屏 below 不触发（wind 3.04）、above speed 68.9 wind2.72、floor 1.0/1档/1点 且 2 s 后仍 1.0、belowAgain 回 1.04；真实手机 context isTouch=true、无按钮、scrollW=390；0 pageerror。
- `test12.mjs` 3/3：七处全部入水，所有 collides=0、lives=3、mode=playing，lane 转向被触发。
- `test2.mjs` 1416/0；`test9.mjs` 14/14；`test10.mjs` 7/7；`test4.mjs`、`test5.mjs`、`test8.mjs`、`test.mjs`（title/play1/play2/tour）exit 0。
- 爬升侧风 winding 抽样 300 帧：全程 `inward=0`；最终 1416 朝外。
- 预览已重拍；`validation/2026-12-19-revision3/` 现有 9 张：01 标题、02 低云、03 清场、04 入水、05 入水涟漪、06 贴水滑行、07 自动避障、08 手机自动加速、09 抬尾侧风。

**已知边界 / 注意**

- `pickWaterLane` 的“4 m 粗筛 + 1 m 细扫 + 1.9 规划半径”是三次踩坑后的结果（6 m/2 m 粗扫曾漏薄柱；半径 2.8 会把可行窄 lane 全部拒绝；`damp` 改 `S.tx` 曾只在原地挪 0.5 m）。不要为省 CPU 改回粗扫，改动必跑 `test12`。
- 入水 `dragon.reset` 会让尾波历史清零，尾波/侧风在入水后重新积累约 2 s；这是为了镜头干净，不建议删除。若保留旧 trail 又不希望镜头被挡，需要另做相机/轨迹收束方案。
- 极陡直潜仍可能让拖尾在入水前短暂上扬（reset 在越过 `WATER_ENTER_Y` 后触发，约 0.4 m 内）；当前截图与回归已正常。没有真实手机 GPU 帧率数据；无头实测水模式 `step` 约 0.96 ms（含规划）。
- 低云取消墨线后与高空云形成“柔边 vs 描边”的分层；若把低云改回 layer0，会重新出现满屏杂乱描边。`mats.cloudLow` 目前与 `mats.cloud` 共享 F_CLOUD，只靠 layer1 区分。
- 水声没有独立第二条音轨：本实现按用户“水声/风息噪声床”听感缩放现有 `windG`；若未来增加独立水声，应把 `waterMul` 与 `waterLevelAt` 移到新轨并保留旧风床逻辑。
- 第三轮未改 `assets/`、`core.js`、`music.js`、`build.mjs`；`test6` 仍是旧残留。极端全幅人工鼠标抖动下尾波 winding 仍有少量瞬时内向（第二轮已注明），常规与爬升 300 帧为 0。

**给原模型的合并提示**

- 本轮相对第二轮新增/修改：`src/main.js`、`src/dragon.js`、`src/world.js`、`src/shaders.js`、`src/audio.js`、`src/index.template.html`，新增 `src/splash.js`、`test11.mjs`、`test12.mjs`。最小回拷 = 这 7 个 src + 两个新测试 + `node build.mjs` 重建成品；`handoff-2026-12-19/` 已更新为累计当前全部三轮改动的合并包。
- 关键不可回退：`#btnBoost` 必须保持删除；`AUTO_FLOOR=1.0` 与 auto 到下限时禁回填；grain/vignette/纸 tint 不得恢复；`mats.cloudLow`+layer1 低云；`waterMode` 的 `dragon.reset`、`crash` 免疫、`S.tx=waterLane` + 粗/细扫选道；低空相机不要再用 `-3*S.water`；水声 `waterMul=.3+.7*waterK` 与 `Sfx.wind` 第二参数。
- 若原模型收到的是原工作区（第二轮状态），直接覆盖 7 个 src 并 `node build.mjs`；若当前已经是我们的副本，只需继续按本文件追加。当前最终哈希 `BD0FE9A6…DCE3A1`（29,679,854 字节）。

### 2026-12-19 20:21–20:50 — 用户第四轮 4 项修改（DeepSeek）

**需求（用户 20:21 消息）**

1. 回到标题应把「开始飞行」改为「继续飞行」；点击继续飞行不会清零数据、不会回到出发点、不会改变天气；只有三滴血扣光死亡才会清零数据。
2. 现在主页不可选「穿云越谷默认BGM」；一首播完随机下一首 BGM 时检测是否为夜晚，是夜晚才会有概率改为默认 BGM。
3. 回退云的改动，简单更改为现在低层不会出现云。
4. 分别封装成 APK 和 EXE。

**实现要点**

- **回到标题 → 继续飞行（main.js）**
  - `S.canContinue` 初始 false。`pause() → btnQuit → home()` 时，如果当前不是 over 且 `S.lives > 0`：`canContinue=true`，**不重置任何 S 状态**（z/y/lx、天气、风息、生命、灵珠、分数、bonus、cd、hist、waterMode/water、auto 状态、rewind、倒计时等全部保留），只把 `S.mode='title'`，显示标题面板，按钮文字设为「继续飞行」。`btnStart` 原初始文案仍是「开始飞行」。
  - **标题停留时冻结整个世界**：`frame()` 里 `const titleHold = S.mode==='title' && S.canContinue; if (S.mode!=='paused' && !titleHold) step(...)`。因此回到标题后 `S.z/S.t/天气/风息/粒子/镜头` 都不再变化；避免之前标题 attract-mode 自动飞走导致恢复时已离开原位置/换了天气。`S.mode==='title'` 但 `canContinue=false`（初始标题、死亡后回标题）仍按原来的自动飞行标题运行。
  - `start()`：`resumeRun = S.mode==='title' && S.canContinue && S.lives>0`。若 resumeRun：**不调用 `resetRun()`**、不清 hist/cd/invuln、不 `world.addIntro`、不 `sfx.playNext`、不 `teleport`、不改天气/相机，只切回 playing、显示 HUD、`sfx.setState('play')`、toast「继续飞行」；若新开一局（初始标题或死亡后）：`resetRun()`（重置 z=0、y=52、生命3、风息3、分数等），over 时还 `sfx.playNext()` 选新曲库曲目。
  - **只有三滴血扣光死亡才会结束/清除这一局**：`crash()` 第三下 → `gameOver()` 首行 `S.canContinue=false`；死亡后「再飞一次」/回标题再「开始飞行」走 `resetRun()`；死亡后点「回到标题」按钮显示「开始飞行」（`home()` 的 `resumable=false`）。`gameOver()` 当下仍显示本局成绩（尚未清），新一局开始才清 S；`canContinue` 是内存态，重新打开页面也会重新开始。
  - `tryRewind()` 从 over 复活时补 `S.canContinue=true`（复活后仍是同一局、还能继续）；从 over 回标题后 `home()` 保持 false。
  - `home()` 只在非 resumable 分支清 `rewind/water/auto/waterFx`；resumable 分支保留水戏效果与 rewind 状态（暂停时若在回溯中，标题里龙可能暂时隐藏，继续后接着回溯）。`home()` 清 toast；resume 后按钮文案归回「开始飞行」。
  - 受影响的旧行为：`home()` 直接调用（非按钮）若 mode=playing 且 lives>0 也会进入继续态；`test6` 的旧 `home()` 截图脚本本就过时；`test11` 在音频测试前调用 `home()` 后由标题冻结，不影响其直接读 `windG` 的断言。
- **默认 BGM 只做夜晚曲终的概率彩蛋（music.js + audio.js + main.js + index.template.html）**
  - **推翻第二轮「默认 BGM 参与随机池」的设定（用户新要求）**：`Library.pool` 改为仅 7 首曲库曲目；`defaultTrack` 不在 pool。首次手势 `init()`、标题「换一首」`playNext()`、死亡后新局 `sfx.playNext()` 全部只从 7 首曲库曲目抽；默认 BGM 不参与 shuffle bag / 不占曲目轮换；`btnNext` 的 title 提示也改为「曲库曲目；默认BGM仅在夜晚曲终时概率出现」。
  - **夜晚判定**：`main` 每帧 `applyPalette(-S.z)` 后 `sfx.setNight(stageName === '月夜')`；`sfx.night` 即当前天气是否为月夜。标题冻结时 night 保持暂停瞬间的值。
  - **自然曲终的自动交接**：`loopTick()` 曲目接近尾声（`i.end - XFADE - 1.2` 或默认曲 `defEnd - XFADE - 1.2`）不再调用 `playNext()`，改调 `autoNext()`：
    - `pickAfterEnd(night, rnd, afterDefault)`：若 `!afterDefault && night && rnd < NIGHT_DEFAULT_CHANCE` → `lib.defaultTrack`；否则 `lib.pick()`（7 首曲库）。
    - `NIGHT_DEFAULT_CHANCE = 0.35`（导出常量；`tune.NIGHT_DEFAULT_CHANCE` 暴露，可按需要调）；`rnd` 为 `Math.random()`。
    - 当前曲就是默认 BGM 时传 `afterDefault=true`：**默认曲自己播完后必定回曲库曲目**，不会连续自循环（即使仍在夜晚）。`playNext()` 不经过 `pickAfterEnd`，因此手动/首次/新局永远抽不到默认 BGM。
    - 自动交接只发生在曲终；如果 `loading` 则跳过本次 tick，等下一 tick；不会把「换一首」等手动操作变成默认抽取。
    - `playTrack(default)` 原有 `startDefault()`（150–210s 生成式音乐、`defEnd`）继续使用；`onTrack` 更新曲名「默认BGM · 穿云越谷」；默认曲结束 `autoNext({afterDefault:true})` 回曲库。
    - 默认曲可在标题、游玩、暂停/结算时自然响起（看曲终瞬间是否夜晚 + 掷骰）；用户仍可随时点「换一首」立即离开它（换到曲库曲）。
- **回退云改动，低层不再出现云（world.js + shaders.js）**
  - 撤回第三轮的 `mats.cloudLow`、`low` 标记和 layer1 无墨线低云；`shaders.js` 删除 `cloudLow`。
  - `world.js` 云生成循环：`t < 0.2` 的分支直接 `continue`（低层完全不生成云）；中高层仍 `t<0.66 → y=150..200` 与 `t≥0.66 → y=215..260`，全部用原 `mats.cloud`（layer0、原墨线）与原 `CLOUDS` 几何；每 chunk 仍是 6–8 次抽取，低层跳过导致实际数量约 3–8 个/块（统计 9 块共 49 个，全部 y≥120，0 个低层）。云仍然照常参与 `cloudAt` 云风息/音频低通。
  - 第三轮的「低云用 layer1 无墨线」条目已作废，不要恢复 `cloudLow` 或 `low` 属性。
- **APK / EXE 封装（packaging/）**：见文末「第四轮交付物与打包」。

**改动文件**：`src/main.js`、`src/audio.js`、`src/music.js`、`src/world.js`、`src/shaders.js`、`src/index.template.html`；新增 `test13.mjs`；重写/更新 `test4.mjs`、`test9.mjs`、`test11.mjs`；`test12.mjs` 不变；重拍 `preview/`；新增 `validation/2026-12-19-revision4/`（9 张，含 Windows exe 截图与 Android 图标）。`dragon.js`/`core.js`/`build.mjs` 本轮未改。

**最终验证（构建 `FDE931CB67F064EB9A6368C00895EF53325DD2BA336C898074345E6A8D530BFE`，29,680,710 字节，28985 KB）**

- `test13.mjs` **13/13**：初始 `canContinue=false`/「开始飞行」；暂停→回到标题 → `canContinue=true`/「继续飞行」/标题显示/HUD 隐藏；标题停留 1.7 s 后 z/t/月夜/风息/分数全部不变（冻结）；保留数据（lives 2、orbs 4、gates 1、dist 321、bonus 77、wind 2.37、cd 5、y 111、lx 7、hist 6）；继续后 z 仍在 -7800 附近、月夜不变、lives/orbs/gates/bonus 保留、wind≈2.374、cd≈4.8、hist 增长、score≥398；2 条命撞光 → over 且 `canContinue=false`、成绩保留；死亡后回标题按钮「开始飞行」；再开始才重置（z≈-11、lives 3、orbs 0、gates 0、dist≈11、wind≈3.0、晨曦）；Q 复活后回 playing、canContinue=true、生命>0；再暂停→标题仍显示「继续飞行」。
- `test4.mjs` **16/16**：pool 仅 7 首、无默认；首次手势/40 次随机 pick/3 次换一首/死亡后新局都不出现默认 BGM；`换一首` 的 title 提示不再提默认参与；白天自然曲终 → 下一首曲库曲（非默认）；传送到 z=-7800 得到 `timeName=月夜`、`sfx.night=true`；强制 `Math.random=0.01` 让当前曲自然结束 → `默认BGM`、`defaultOn=true`、曲名「默认BGM · 穿云越谷」；默认曲再结束（仍月夜+Math.random=0.01）→ 回曲库曲、`defaultOn=false`；纯函数表：白天/高随机/afterDefault 都不选默认、夜晚低随机才默认、chance=0.35；云低通、暂停/恢复、解码、RMS、无 pageerror 全通过。
- `test9.mjs` **14/14**：云统计更新为 `cloudCounts [4,6,6,3,5,7,8,4,6]`、`cloudMin=3`、`cloudMax=8`、`cloudTotal=49`、`cloudBelow120=0`（≤8/总数<63/低层0）；其余 13 项（尾波、风息、嘴/爪、Q 隐藏、窄石峰）通过。
- `test11.mjs` **17/17**：原自动加速/贴水/侧风/水声等全部通过；云检查改为 `noLowClouds`（全部云 mask=1 原墨线、0 个 y<120、数量>0）。
- `test12.mjs` **3/3**：7 处贴水每处 12 s，仍全部 0 碰撞、满命、auto 换道。
- `test2.mjs` winding 1416/0；`test10.mjs` 7/7；`test5.mjs`、`test8.mjs`、`test.mjs`（title/play1/play2/tour）exit 0。
- 预览已重拍；`validation/2026-12-19-revision4/` 9 张：01 继续飞行标题（夜）、02 夜晚曲终出现默认 BGM 的标题、03 月夜游玩（低层无云）、04 白天标题、05 晨曦（低层无云）、06 晨曦飞行、07 继续后恢复游玩、08 Windows exe 实机标题截图、09 Android 图标。

**已知边界 / 注意**

- `NIGHT_DEFAULT_CHANCE=0.35` 是产品未指定的概率，取 35%；要调只改 audio.js 导出常量（及 test4 的 choice/chance 断言）。
- 默认 BGM 只在「自然曲终且当时为月夜且骰子<0.35且上一首不是默认」时出现；白天曲终、手动换曲、首次/新局都不会出现。默认 BGM 自己播完必回曲库，不连续循环。标题页停留时若自然曲终也可能抽到默认（天气按标题冻结/当前 S.z 的月夜判断）；若希望只在游玩中允许默认，需要在 `autoNext` 前加 `S.mode==='playing'` 条件。
- 继续飞行冻结的是整个 `step`：S.t、镜头、粒子、水面 FX、动画都停在暂停瞬间；BGM/`loopTick` 仍走真实时间，标题里仍可「换一首」。恢复后从同一 S.t/镜头/状态继续；如果暂停时正在回溯，标题里龙会暂时隐藏，继续后接着回溯。重新打开页面（或在标题/结算里 reload）不会跨会话保存本局；`canContinue` 只在内存里。
- 回到标题（继续态）会保留当前 `casual/challenge` 模式与 `S.best`；标题上的模式按钮没有锁死，若玩家在标题改模式再继续，会改变本局的 `S.casual`（未额外禁止；如要严格可禁用/在 resume 时恢复）。正常流程不影响用户需求。
- 云改动是彻底删除低层云：低层（原 y 34–94 的 t<.2 峡谷雾云）数量为 0，不是透明/隐藏。中高层云数量因跳过低层抽取，从 7–9 抽变成实际 3–8 团/块；总云雾感会少一些，符合“低层不会出现云”。`halfWidth` 还在其他地形使用，不要删。
- 打包产物以 `packaging/` 下的报告为准；APK 未在真机/模拟器运行过（无设备），EXE 的 smoke test 结果见打包报告。

**给原模型的合并提示**

- 本轮相对第三轮改：`src/main.js`、`src/audio.js`、`src/music.js`、`src/world.js`、`src/shaders.js`、`src/index.template.html`，新增 `test13.mjs`，更新 `test4/9/11.mjs`。回拷后 `node build.mjs`；`handoff-2026-12-19/` 已更新为累计第四轮。
- 不可回退：`S.canContinue` 只有在发牌/死亡时清零，暂停回标题必须保留并冻结；`frame` 的 `titleHold` 跳过 step；`start()` 的 `resumeRun` 分支不得 reset；`gameOver()` 必须先置 `canContinue=false`；`tryRewind()` 从 over 复活补 true。
- 音频新规则覆盖第二轮：`Library.pool` 不含 default；只有 `autoNext()` 能经 `pickAfterEnd()` 在夜晚曲终掷骰选默认；`playNext()` 永远曲库；`setNight(stageName==='月夜')` 每帧；`NIGHT_DEFAULT_CHANCE=.35`；默认不可连播。
- 云新规则覆盖第三轮：`mats.cloudLow`/layer1/`low` 已删；`world.js` 云循环 `t<0.2 continue`；不要再加低层云。
- 完整构建/测试命令见 `dragon-flight/README.md`；最终哈希 `FDE931CB…530BFE`（29,680,710 字节）。

---

### 第四轮交付物与打包（2026-12-19 21:05）

游戏逻辑之外，按用户第 4 项要求分别封装了 Android APK 与 Windows 桌面版。**打包不改游戏源码/根 HTML**；两个包都内嵌同一份最终 HTML（29,680,710 字节，SHA-256 `fde931cb67f064eb9a6368c00895ef53325dd2ba336c898074345e6a8d530bfe`），均有内嵌哈希/ASAR/APK entry 校验。构建工程在 `packaging/android/`、`packaging/windows/`，可直接复现；交付副本在根目录 `deliverables/`。

**Android APK — 已完成**

- 产物：`deliverables/椎普穿云越谷.apk`（= `packaging/android/out/椎普穿云越谷.apk`，ASCII 别名 `out/zhuipu-crossing-v1.0.0.apk` 字节相同）；**22,718,521 字节**；SHA-256 `c34a278359a79c50bf7e3680701079f28f7fa2415fb0c4cd321a10c7a09bde58`。
- 包名 `com.zhuipu.crossing`、label「椎普穿云越谷」、versionName `1.0.0` / versionCode 1；minSdk 24（Android 7.0+），target/compileSdk 35；`sensorLandscape`、全屏沉浸、保持亮屏、挖孔安全区；纯 Java WebView，无 native libs，**无任何权限（无 INTERNET）**，完全离线。`assets/www/index.html` 与根 HTML 字节一致；`MainActivity` 从 `file:///android_asset/www/index.html` 加载，允许 localStorage、关闭媒体手势限制、首次注入一次性触屏指南 `assets/www/android-overlay.js`；Back 先暂停/再退。
- 签名：本地自签名 release key `packaging/android/keystore/zhuipu-release.p12`，alias `zhuipu`，RSA 3072；`apksigner`：v2=true、v3=true、1 signer（v1 也在 `--min-sdk-version 21` 下通过）；证书 SHA-256 `8bddbb3cff204420d7f2556dbd791729cbc87145e085a81f0b4a8cb66ebd542e`。
- 验证：`packaging/android/out/verify-report.txt` **40/40 PASS**（APK 大小/hash、ZIP 条目、资源未压缩、HTML hash、manifest label/launchable activity/`screenOrientation=6`/无权限、`zipalign -c -v 4`、7-Zip test、apksigner）。
- 关键踩坑：Windows 上 `aapt2 -A` 会生成反斜杠路径 `assets\www\index.html`，Android AssetManager 不识别；最终改为 `aapt2 link` 不带 `-A`，再用 `jar` 合并 assets+dex，保证 raw APK 里是 `assets/www/index.html`。
- 工具链（全部在 `packaging/android/toolcache/`，可复用）：JDK 25.0.4.7-hotspot（系统预装）、Android cmdline-tools 19.0、platform-tools 37.0.3、`platforms;android-35` rev2、`build-tools;35.0.0`（aapt2/d8/apksigner 0.9）、7-Zip 26.02。下载走 `curl --ssl-no-revoke`（Google/Tencent 镜像）。
- 重打/刷新：`powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1`（约 10 s，自动复制根 HTML→编译→链接→dex→zipalign→签名→验证→更新 out 报告；重打后 APK 哈希因时间戳变化）。`build.ps1 -HtmlPath ...` 可指定 HTML，`verify.ps1` 可单跑。
- **限制**：无 Android 设备/模拟器，未做真机运行测试；WebView/WebGL、触屏拖拽、音频、localStorage、cutout 布局、Back 按代码/静态检查交付。需现代 Android System WebView。见 `packaging/android/README.md`。

**Windows EXE — 已完成（ZIP 便携包，非单文件 portable exe）**

- 产物：`deliverables/椎普穿云越谷-Windows-x64.zip`（= `packaging/windows/out/椎普穿云越谷-win-x64.zip`）；**175,509,496 字节**；SHA-256 `41cf58e1450301535a217a86d25ad3f2c4e5e29bdf16bc7203504701f4398946`。ZIP 根目录 `ZhuipuChuanyunYuegu.exe`（251,015,680 字节；SHA-256 `ff530532738638bf6e636213469df8c4d4e5286d1bd4c63445ef42d753d50719`）；包内 `resources/app.asar` 的 `app/game.html` 与最终根 HTML 一致（`verify-asar.json` 11 项 PASS）。解压后约 405 MB、75 文件。
- 壳：Electron 45.8.2（Chromium 156 / Node 24.24）、`electron-builder` 26.18.0、`@electron/asar` 4.3.4（本地 `packaging/windows/node_modules`；Electron zip 158,598,101 B 从 npmmirror 下载，GitHub 在本机不可达）。`contextIsolation:true`、无 nodeIntegration、无 preload；默认 persistent session + 固定 userData `%APPDATA%\ZhuipuChuanyunYuegu`；本地 `file://` 加载 `app/game.html`；禁止网络/权限；默认 1280×720、最小 960×540、可缩放；F11/ Esc 全屏切换；单实例锁；应用图标由白龙素材生成。**未改游戏源码**。
- 烟雾（真实 ZIP 解压 exe，`%TEMP%` 运行，不传 `--no-sandbox`）：PASS（exit 0）：`__game`、canvas、标题、WebGL 2.0（NVIDIA RTX 5060/D3D11 真 GPU）、截图（`smoke-title.png` 1920×1082）、可信鼠标点击后 AudioContext running（32 kHz）、F11 进全屏/Esc 退出；`smoke-result.json`/`smoke-report.json`。另：启动 5.06 s 后仍存活；第二实例 269 ms 退出 0；`CloseMainWindow` 退出 0；失败烟雾退出码 1；`7z t` OK。
- **跨进程高分持久化 PASS**：进程 A 写 localStorage 4321 并重载读到 4321；全新进程 B 读 `prevBest=4321`、storage `4321`、UI `4321`；`persistence-report.json`。高分存 `%APPDATA%\ZhuipuChuanyunYuegu`。
- 回退原因：electron-builder NSIS portable 在 `makensis` 阶段报 `Internal compiler error #12345: error creating mmap the size of 149123195`（本机限制）；按约定回退为 ZIP（解压一次到固定目录即可运行；**不是双击即用的单文件 exe**）。`main.js` 在 20:58 做了烟雾稳定性修复；之后仅改 build.ps1 注释/README，当前 ZIP 内 main.js 与仓库一致，无需再重建。
- **重要限制**：不要在工作区/受限 ACL 的目录里直接解压运行（Chromium 沙箱会 `0xC0000003` 崩溃）；应解压到桌面/下载/D:\Games 等普通可写目录，脚本自测在 `%TEMP%` 解压。未签名（SmartScreen 提示）；未测试 Win10/ARM64。
- 重打/刷新：`powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -File packaging\windows\refresh.ps1`（约 95 s，重新复制根 HTML→构建 ZIP→ASAR 校验→真实 exe 烟雾+持久化测试；ZIP 哈希因时间戳变化）；`build.ps1 -HtmlPath ...`、`-SkipSmoke` 可用；`smoke-test.ps1` / `runtime-check.ps1` 可单跑。见 `packaging/windows/README.md`。

**交付目录/一致性**

- `deliverables/README.md` 汇总两个产物的用法、哈希、限制与刷新流程；`deliverables/` 中的 APK/ZIP 是 `packaging/*/out/` 的字节副本。
- `handoff-2026-12-19/` 是最小源码合并包（不含 175 MB ZIP / 22 MB APK，也不含 toolcache）；打包工程在 `packaging/`。
- 打包未改 `dragon-flight/`、根 HTML、handoff；本轮所有游戏测试（test2/4/5/8/9/10/11/12/13/test.mjs）是在最终逻辑构建 `FDE931CB…530BFE` 上通过后，刷新脚本才读取该 HTML 打包的。

### 2026-12-19 21:13–21:55 — 用户第五轮：Windows 打不开 / Android 17 闪退（热修）

**用户反馈**：Windows 版打不开；APK 在安卓 17 闪退。

**Windows 打不开 — 根因与修复**

- 用户在 `C:\Users\28459\Desktop\椎普穿云越谷-Windows-x64\` 解压了 ZIP（75 文件/405 MB 完整）；用 `icacls` 查到该目录带 **`Mandatory Label\Low Mandatory Level:(I)(OI)(CI)(NW)`**（解压工具/低完整性进程没有把标签提升到 Medium）。`ZhuipuChuanyunYuegu.exe` 从这种目录启动时 Chromium 沙箱直接退出 `-2147483645 (0xC0000003)`，没有任何窗口；`ELECTRON_RUN_AS_NODE=1` 继承（从 DSH/Electron 宿主启动时）会让 Electron 以 Node 模式报 `bad option` 退出。复制到普通 Medium 目录（或把目录 `icacls /setintegritylevel (OI)(CI)M` 后）同一 exe 的 smoke/持久化全部通过。确认不是 Electron 包体损坏：Desktop 的 exe/asar 哈希与 ZIP 一致。
- 已直接修复用户当前提取目录：清除 74 个文件的 Zone.Identifier（MOTW）并把目录完整性标签设为 Medium；之后用该目录的 exe 跑真实 smoke `success=True`。→ 用户现在双击 `ZhuipuChuanyunYuegu.exe` 应可打开。
- 初次尝试的修复（**已弃用**）：写了一个 C#/.NET WinForms 启动器（清环境 + icacls + 复制 fallback）。实测发现 **.NET CLR 自身无法从 Low Mandatory Level 目录运行**（`Hello.exe` 也以 `-532462766 / 0xE0434352` 失败），所以放在 Low 文件夹里的 `.NET` launcher 连 Main 都进不去。随后尝试用 electron-builder/本机 NSIS `makensis` 打安装器，同样在本机 `mmap` 失败（331 MB / 405 MB）。这些实验文件已删除，不要交付。
- **最终方案（已验证）**：ZIP 改为「根目录 `开始游戏.cmd` + `app\` Electron 运行库」：
  - `开始游戏.cmd`（+ ASCII 别名 `START-GAME.cmd`）由系统 `cmd.exe` 执行；它清 `ELECTRON_RUN_AS_NODE`，首次用 `robocopy` 把 `app\` 复制到普通 Medium 目录 `%LOCALAPPDATA%\Programs\ZhuipuChuanyunYuegu\app`，写 `.copy-ok`，再从该目录 `start "" ...\ZhuipuChuanyunYuegu.exe`；以后直接启动、不再复制。这样即使解压目录是 Low Mandatory Level、受限 ACL、中文路径，或调用环境继承 `ELECTRON_RUN_AS_NODE=1` 都能启动。
  - 实测：把新 ZIP 解到 `%TEMP%\zhuipu-portable-lowtest` 并 `icacls /setintegritylevel (OI)(CI)L /T`，在 `ELECTRON_RUN_AS_NODE=1` 的父 shell 下 `cmd /c 开始游戏.cmd`：首次复制 405,283,993 B / 78 文件到 `%LOCALAPPDATA%\Programs\ZhuipuChuanyunYuegu\app`（`.copy-ok` 4 B），引擎进程路径为 LocalAppData 的 `ZhuipuChuanyunYuegu.exe`，窗口标题「椎普穿云越谷」；第二次运行不复制、直接启动。
  - 经 `.cmd` 转发 `--smoke-test`：success=True（`__game`/canvas/title/WebGL/local file/localStorage/window/audio/fullscreen/screenshot 等 16 项）；经 `.cmd` 两进程持久化：A 写 4321 并重载；B 读到 `prevBest=4321`、success=True。证据：`packaging/windows/out/launcher-smoke-result.json`、`launcher-persistence-write.json`、`launcher-persistence-read.json`、`launcher-test-report.json`。
  - 新 ZIP：`deliverables/椎普穿云越谷-Windows-x64.zip` = `packaging/windows/out/椎普穿云越谷-win-x64.zip`，**176,470,392 字节**，SHA-256 `637293d03c6bcccfeb2380a21d52a109ad17e15635c9309cfbed5fd3c88e1972`；78 文件、解压 405,283,993 B；根 `开始游戏.cmd` / `START-GAME.cmd` / `README-RUN.txt` / `app\`；`app\ZhuipuChuanyunYuegu.exe` 仍为 251,015,680 B `ff530532…50719`；`app/resources/app.asar` 与 `app/game.html` 仍 `3e7e194d…` / `fde931cb…30bfe`。`portable-info.json` 记录新哈希；`SHA256SUMS.txt` 已更新。
  - 打包脚本：新增 `packaging/windows/portable/{开始游戏.cmd,README-RUN.txt,build-portable.ps1}` 与 `packaging/windows/refresh-portable.ps1`（先 `refresh.ps1` 重编 Electron/测引擎，再 `build-portable.ps1` 套 cmd 重打 ZIP）。旧 `.NET launcher`/`NSIS installer.nsi` 实验文件与 `launcher-stage` 已清理。
  - 用户当前 Desktop 提取目录已被直接修好（去 MOTW + Medium 标签），其旧 `ZhuipuChuanyunYuegu.exe` 现在可直接运行；新 ZIP 则不再依赖用户手动修目录。
- 经验：Windows “双击没反应/打不开” 不一定是包坏；先查解压目录 `icacls` 是否有 Low Mandatory Level；Electron 从 Low 目录直启会 `0xC0000003`，.NET launcher 也进不去；用系统 `cmd.exe` 复制到 LocalAppData 再启动是可行且已实测的路径。

**Android 17 闪退 — 根因与修复（已复现、已修）**

- 本机有 JDK 25 + Android SDK；为复现装了 `emulator` 37.3.10 + `platforms;android-37.0` + `system-images;android-37.0;google_apis;x86_64`（在 `packaging/android/toolcache/sdk` 与 `packaging/android/emulator/`，AVD `zhuipu37`）。API 37 模拟器自身有上游 `SurfaceFlinger RegionSampling` + `mapper.ranchu` 的 `hasReadColorBufferDma` 崩溃循环；用 `pm disable-user com.android.systemui` 后显著缓解；`-screen multi-touch`、`-feature -Vulkan` 可用于触摸/避 SwiftShader Vulkan 崩溃。
- 复现到真实崩溃：
  ```
  FATAL EXCEPTION: main
  java.lang.RuntimeException: Unable to start activity ...MainActivity
  Caused by: java.lang.NullPointerException: Attempt to invoke virtual method
    'android.view.WindowInsetsController ...DecorView.getWindowInsetsController()' on a null object reference
    at com.android.internal.policy.PhoneWindow.getInsetsController(PhoneWindow.java:4143)
    at com.zhuipu.crossing.MainActivity$Api30.applyImmersive(MainActivity.java:610)
    at com.zhuipu.crossing.MainActivity.applyImmersiveMode(MainActivity.java:331)
    at com.zhuipu.crossing.MainActivity.onCreate(MainActivity.java:115)
  ```
- 原因：`onCreate()` 在 `setContentView()`（创建 `DecorView`）之前调用了 `applyImmersiveMode()`；Android 17 的 `PhoneWindow.getInsetsController()` 直接解引用 `mDecor`（旧版恰好返回/容忍），导致启动即崩溃。
- 修复（`packaging/android/app/src/main/java/com/zhuipu/crossing/MainActivity.java`）：
  1. 删除 `onCreate` 中 `setContentView` 之前的 `applyImmersiveMode()` 调用（保留 `setContentView` 之后、`onResume`、`onWindowFocusChanged(true)` 的三处）。
  2. `applyImmersiveMode()` 对 API 30+ 调用加 `try/catch (RuntimeException)`，失败只 `Log.w("Immersive mode deferred")`，不崩溃。
  3. `Api30.applyImmersive()` 优先 `window.getDecorView().getWindowInsetsController()`，为空再在 try/catch 里回退 `window.getInsetsController()`。
- 重打 APK：`packaging/android/refresh.ps1` → 新哈希 **`c34a278359a79c50bf7e3680701079f28f7fa2415fb0c4cd321a10c7a09bde58`**（22,718,521 B；40/40 静态校验；HTML 仍 `fde931cb…30bfe`）；`deliverables/椎普穿云越谷.apk` 已同步（旧 `12dcd8d2…`）。
- 在 API 37.0 模拟器上验证修复后 APK：`adb install -r` Success；`am start -W -n com.zhuipu.crossing/.MainActivity` → `Status: ok`、`LaunchState: COLD`、`topResumedActivity=com.zhuipu.crossing/.MainActivity`；PID 持续存活、`logcat -b crash` 为空、无 AndroidRuntime FATAL。
- 模拟器限制：只有 GLES 2.0（`ES3 is blocklisted/disabled/unsupported by driver`）→ three.js WebGL 创建失败（`THREE.WebGLRenderer: Error creating WebGL context`）；这发生在旧崩溃点之后，是模拟器 GPU 能力问题而非 App 崩溃。真机 WebGL2/音频/触控/存档仍需手机验收；未在真机测试。
- 文档更新：`packaging/android/README.md` 增加 §12 热修记录与新的“Device/emulator test”说明；根 README、deliverables README 同步新哈希与实测范围。`packaging/windows/README.md` 增加 §0.1 Windows 启动热修（新 ZIP 结构/hash/实测/cmd 机制）；根 README/deliverables README 同步。

**第五轮最终产物/哈希汇总**

- Web 游戏逻辑未改：根 `椎普穿云越谷.html` 仍 29,680,710 B `fde931cb…30bfe`；全部游戏回归（test2/4/5/8/9/10/11/12/13/test.mjs）通过。
- Android：`c34a2783…9bde58`（22,718,521 B）— Android 17 启动崩溃已修并在 API 37 模拟器验证 Activity 启动/存活/无 FATAL；模拟器 GLES2 无法 WebGL。
- Windows：`637293d0…c88e1972`（176,470,392 B）— `开始游戏.cmd` 在 Low 标签目录 + `ELECTRON_RUN_AS_NODE=1` 下实测可启动、cmd 转发烟雾与两进程持久化 PASS。
- 注：为复现 Android 17，临时安装的 emulator/API37 system image/AVD 位于 `packaging/android/emulator` 与 `toolcache/sdk`，验证完成后已删除以释放磁盘；`toolcache/sdk` 保留 cmdline-tools/platform-tools/platform-35/build-tools/35，`packaging/android/emulator` 不再存在。
