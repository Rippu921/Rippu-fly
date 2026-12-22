# 研究计划：电脑端单文件 .exe 的包体能否接近移动端 30 MB

- 主题 slug：`single-exe-size`
- 日期：2026-12-20
- 需求来源：用户（可选事项 4）——"如果电脑端要用 .exe 单文件启动游戏，如何令包体与移动端 30 MB 相近，而不是非单文件 400 MB 的文件夹"。
- 已知事实（本项目实测）：游戏是单个 HTML，29,642,108 字节，其中约 28.9 MB 是 7 首 mp3 的 base64；用 deflate-9 压到 21.56 MB，brotli-9 压到 21.27 MB。此前的 Electron 便携包解压后 405 MB（引擎 exe 251 MB + 运行库约 124 MB + 游戏 asar 30 MB），已按用户要求删除。

## 要回答的问题

1. 400 MB 从哪来，单文件 exe 的理论下限是多少？
2. 哪些方案能做出"单个 exe + 复用系统 WebView"？各自的体积、依赖、构建门槛。
3. 本游戏对宿主有什么硬要求（WebGL2、WebAudio、localStorage 存档、30 MB 单个 HTML），哪些方案能满足？
4. 有什么已知的坑（2 MB 字符串上限、about:blank 无 localStorage、运行时缺失、签名/SmartScreen）？

## 检索词与验证方式

- `WebView2 runtime preinstalled Windows 11 Windows 10 distribution evergreen`
- `Tauri v2 Windows app size single executable WebView2 bundle size`
- `WebView2 NavigateToString 2 MB limit large HTML`
- `Wails v2 single executable size Windows WebView2`
- `Neutralinojs single executable size Windows webview`
- 验证：优先官方文档（Microsoft Learn、Tauri、Wails、Neutralino 官网）；第三方文章只作旁证并标注。体积数字凡未实测的标为"来源报告值"。

## 交付

- 最终报告：`zhuipu-game/research/single-exe-size_final.md`（中文，结论先行，含方案对比表与来源列表）。
- 不写代码、不改项目；是否采用由用户决定。

## 范围与限制

- 只做方案研究与体积估算，不实际搭建原型。
- 未能验证的：Neutralino 在 Windows 上是否真正单文件、WebGL2/WebAudio 表现；WebView2 `file://` 下 localStorage 的行为。报告中作为待验证项列出。
