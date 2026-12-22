# 电脑端单文件 .exe：包体能否接近移动端 30 MB

> 结论：能。原来的 400 MB 几乎全是 Electron 自带的 Chromium；改用系统自带的 WebView2（Edge 内核）做宿主，单文件 exe 预计 25–33 MB，与移动端 22.5 MB 的 APK 同一量级。代价是依赖用户机器上的 WebView2 运行时（Windows 11 预装、Windows 10 多数已装），并要换一套打包工具链。

## 400 MB 从哪来，下限是多少

本项目实测：便携包解压 405 MB = Electron 引擎 exe 251 MB + 浏览器运行库约 124 MB + 游戏 asar 30 MB，游戏只占 7%。

单文件的下限由游戏本身决定：当前 HTML 29.64 MB，用 deflate-9 压到 21.56 MB、brotli-9 压到 21.27 MB（本机实测）。所以 exe ≈ 21.5 MB 资源 + 宿主程序。

## 方案对比

| 方案 | 预估单个 exe | 宿主 | 资源怎么加载 | 门槛与备注 |
| --- | --- | --- | --- | --- |
| Electron（已删除） | 176 MB zip / 405 MB 目录 | 自带 Chromium + Node | asar | 无法接近 30 MB |
| Tauri v2 | 约 25–32 MB | Rust + 系统 WebView2 | 内嵌进 exe，`tauri://` 协议 | 需 Rust 工具链 |
| Wails v2/v3 | 约 32 MB | Go + WebView2 | `go:embed` + 内置资源服务器 | 需 Go；UPX 可再压宿主 |
| 原生 WebView2 宿主（C++/C#/Rust） | 约 23–25 MB | 1–3 MB | 资源内嵌 + 虚拟主机映射或拦截 `WebResourceRequested` | 手写窗口与资源映射 |
| Neutralinojs | 约 24–30 MB | 约 2–8 MB | 内置静态服务器 | 是否真正单文件、WebGL2 表现待验证 |
| 启动器（解压 HTML 后用浏览器 app 模式打开） | 约 22–30 MB | 极小 | 临时目录 | 本质是浏览器窗口，不是内嵌 WebView |

体积依据：Tauri 官方称用系统 Web 渲染引擎，应用可小至 600 KB [ref_web_f91c3d80191a77fdd9abd42e]，WebView 库不打进 exe [ref_web_4257135bfe1eb2b8d56f6af7]；第三方报告 hello-world 约 1.5 MB [ref_web_c66e5ae1db04e31adb78fcd4]、一般 3–10 MB [ref_web_173e35e274ea8b5555987d10]；draw.io 迁移实测 454.8 MB → 38.2 MB 单 exe [ref_web_456e5f7acf48074c0b4a8802]。Wails v3 官方 FAQ 称单二进制约 10 MB，Windows 用 WebView2 [ref_web_a162f2261264c1c2dcd5492b]；UPX 可减 50–70% [ref_web_73c0f89f76f4830a3a23f6bc]；实例 15–16 MB [ref_web_145eda8ca9233e7463f26ca8] [ref_web_ebbf19cf3f582ec420cdc33b]。Neutralino 官网称未压缩约 2 MB、不打包 Chromium [ref_web_66d8da6228a29ad8866e997a]。

## 本游戏的硬要求与坑

- **不能用 `NavigateToString`**：上限 2 MB [ref_web_ffd1342ce389205b70f65340] [ref_web_8a245b7f2ad3df0521f4a1b1]；而且它把页面放在 `about:blank`（原点为 null），localStorage 不可用 [ref_web_34b8e2a69e9296fb9303afac]。30 MB 的 HTML 要用虚拟主机名映射或拦截 `WebResourceRequested`（微软文档列出的做法）[ref_web_34b8e2a69e9296fb9303afac]。Tauri、Wails 自带这类资源服务。
- **最高分存档**需要稳定原点，走 `https://app.local` 这类映射最稳妥。
- **运行时**：Evergreen 运行时在所有 Windows 11 设备预装，并已安装到符合条件的 Windows 10 设备 [ref_web_d0d0ebdc1af8352a85b49f4d]；但微软也提醒某些设备可能没有，建议启动时检测并用 Evergreen 引导程序兜底 [ref_web_14578492363d2160ab90d5c8]。生产版只能用 WebView2 运行时，不能依赖 Edge 稳定版 [ref_web_e6f9009bd3cf773657a797c2]。
- **固定版本运行时**随包分发会重新回到几百 MB，不符合目标 [ref_web_d0d0ebdc1af8352a85b49f4d]。
- 之前 Electron 的两个环境问题（Low Mandatory Level 下沙箱 `0xC0000003`、NSIS portable 的 mmap 失败）是 Electron 与安装器特有的，WebView2 宿主不涉及。
- 未签名的 exe 仍会触发 SmartScreen。

## 建议

1. 首选 Tauri v2 或 Wails（看更熟 Rust 还是 Go），预计 25–33 MB。
2. 追求最小就写原生 WebView2 宿主（约 23–25 MB），代价是手写百余行窗口与资源映射。
3. 想再小只能动内容：7 首 mp3 占了压缩后体积的绝大部分，可降码率或减曲。

## 待验证

- Neutralino 在 Windows 上是否真正单文件、WebGL2 与 WebAudio 表现。
- WebView2 `file://` 下 localStorage 的行为（建议直接用虚拟主机映射规避）。
- 表中体积是估算：21.3–21.6 MB 为本机实测压缩值，宿主体积为来源报告值，未做原型实测。

## 来源

- [WebView2 运行时的 Evergreen 与固定版本（Microsoft Learn）](https://learn.microsoft.com/zh-cn/microsoft-edge/webview2/concepts/evergreen-vs-fixed-version)
- [分发应用和 WebView2 运行时（Microsoft Learn）](https://learn.microsoft.com/zh-cn/microsoft-edge/WebView2/concepts/distribution)
- [在 WebView2 应用中使用本地内容（Microsoft Learn）](https://learn.microsoft.com/zh-cn/microsoft-edge/webview2/concepts/working-with-local-content)
- [IWebView2.NavigateToString(String)（Microsoft Learn）](https://learn.microsoft.com/sr-latn-rs/dotnet/api/microsoft.web.webview2.wpf.iwebview2.navigatetostring)
- [WebView2.NavigateToString(String) 方法（Microsoft Learn）](https://learn.microsoft.com/zh-CN/windows/windows-app-sdk/api/winrt/microsoft.ui.xaml.controls.webview2.navigatetostring)
- [Tauri 2.0 官网](https://v2.tauri.app/zh-cn/)
- [Tauri 进程模型](https://tauri.app/zh-cn/concept/process-model/)
- [Wails v3 FAQ](https://v3.wails.io/faq/)
- [Neutralinojs 官网](https://neutralino.js.org/)
- [bye-electron：Electron → Tauri v2 迁移基准（npm）](https://www.npmjs.com/package/bye-electron)
- [Tauri: Build Desktop Apps with Web Tech and Rust](https://devtoolsguide.hashnode.dev/tauri-build-desktop-apps-with-web-tech-and-rust)
- [Tauri vs Electron 2026](https://rustify.rs/articles/rust-tauri-vs-electron-2026)
- [使用 Wails v2 构建跨平台桌面应用](https://cloud.tencent.cn/developer/article/2655574)
- [Go + Wails 如何打包出 15MB 单文件 EXE](https://blog.gitcode.com/fd9687501bebc643f66a3f7e23fbd111.html)
- [Wails 实战：把 Vue3 前端打进一个 16 MB 的 Go 桌面 exe](https://blog.csdn.net/2301_81938905/article/details/171819316)
