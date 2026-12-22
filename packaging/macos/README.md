# 椎普：穿云越谷 · macOS 本地程序（WKWebView）

一个用系统 WebKit（WKWebView）装下整份游戏的 macOS 程序，作用相当于 Windows 那个单文件 exe 和安卓的 APK。

> **状态：未在 Mac 上编译或运行过。** 这份工程是在 Windows 上写的；这台机器没有 Apple 的编译器和 SDK，所以 `Sources/main.swift` 只做过结构检查（括号配对、关键 API 名称），没有编译，也没有运行。首次在 Mac 上构建时如果报错，把报错信息发回来即可修正。

## 构建

需要 macOS 11（Big Sur）或更新，以及 Xcode 命令行工具（`xcode-select --install`，约几百 MB，装一次即可）。

```
cd packaging/macos
./build.sh
open "build/椎普穿云越谷.app"
```

脚本做的事：

1. 把项目根目录的网页成品（`（电脑版）*.html`）复制为 `椎普穿云越谷.app/Contents/Resources/index.html`。
2. 用 `swiftc` 把 `Sources/main.swift` 编译成 `Contents/MacOS/zhuipu`（按当前机器架构，Apple Silicon 或 Intel）。
3. 做一次本机临时签名（ad-hoc）。在本机自己构建的程序不需要经过 App Store 审核或公证，直接能打开。

成品约 30 MB（页面 29.65 MB 未压缩）。要分发给别的 Mac，需要开发者签名与公证，否则对方要在"系统设置 → 隐私与安全性"里点"仍要打开"。

## 原理

- `WKWebViewConfiguration` 注册自定义协议 `zhuipu`，由 `PageSchemeHandler` 把 `zhuipu://app/index.html` 映射到包内的 `index.html`。
- 页面因此有稳定的原点（`zhuipu://app`），localStorage（最高分、圆环教程记录）可用。
- 窗口铺满屏幕可用区域，可缩放；菜单里有"退出"（⌘Q）和"切换全屏"（⌃⌘F）。
- 存档在系统为这个应用分配的容器里（`~/Library/Containers/com.zhuipu.crossing/Data/`），与 Safari 打开 HTML 的存档互不相通。

## 不想装编译工具的话

直接用 Safari 打开项目根目录的 `（电脑版）椎普：穿云越谷v1.2.html` 就能玩，不需要构建。已在 WebKit 内核上用 macOS Safari 的配置验证过完整流程（见 `../../dragon-flight/test20.mjs`），但没有在真实的 Mac 和真实的 Safari 上跑过。

## 文件

| 文件 | 作用 |
| --- | --- |
| `Sources/main.swift` | 宿主程序：窗口、菜单、WKWebView、自定义协议 |
| `Info.plist` | 应用包信息（名称、版本 1.2.1、最低系统 macOS 11） |
| `build.sh` | 一条命令构建 `.app` |
| `AppIcon.icns` | 应用图标（由安卓图标生成） |
