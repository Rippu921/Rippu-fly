# 椎普：穿云越谷 · Windows 单文件 exe

把根目录的网页成品（一份 HTML）封装成一个 exe：22,462,976 字节（21.42 MiB），不附带任何其他文件。

## 怎么用

- 双击 `（电脑版）椎普：穿云越谷v1.2.exe`。窗口默认最大化；F11 切换无边框全屏，全屏时 Esc 退出全屏。
- 需要系统里有 Microsoft Edge WebView2 运行时（Windows 11 预装；Windows 10 多数随 Edge 安装）。没有时程序会提示并给出下载页。
- 未签名：首次运行 Windows SmartScreen 可能提示"Windows 已保护你的电脑"，点"更多信息 → 仍要运行"。
- 存档（最高分、圆环教程记录）在 `%LOCALAPPDATA%\ZhuipuChuanyunYuegu\WebView2`，与用浏览器打开 HTML 的存档互不相通。

## 原理

- 页面用 deflate 压成 21,568,751 字节，连同 `Microsoft.Web.WebView2.Core.dll`（631 KB）和原生 `WebView2Loader.dll`（166 KB）作为资源内嵌进 exe。
- 启动时页面解压到内存；宿主拦截 `https://app.local/` 的请求并返回页面。页面因此运行在稳定的 https 原点上，localStorage 可用。（`NavigateToString` 有 2 MB 上限且没有原点，不能用。）
- `WebView2Loader.dll` 解压到 `%LOCALAPPDATA%\ZhuipuChuanyunYuegu\bin` 并按绝对路径预加载，exe 旁边不产生文件。
- 没有用 WebView2 的 WinForms/WPF 控件，而是直接创建控制器放进一个面板，避免控件在 exe 旁自动建 `.WebView2` 配置目录。

## 重新构建

```
powershell -NoProfile -ExecutionPolicy Bypass -File packaging\win-exe\build.ps1
```

只需要 Windows 自带的 .NET Framework 4.x 编译器（`csc.exe`），不需要 .NET SDK。脚本取项目根目录下名为“（电脑版）…”的网页作为页面（没有时取唯一的或最新的 `*.html`），exe 名沿用它的文件名；超过 40 MB 会报错。

`vendor/` 里是 Microsoft.Web.WebView2 1.0.3124.44 的 NuGet 包（`webview2-1.0.3124.44.nupkg`）和解压后的 `pkg-1.0.3124.44/`，用到其中两个文件：`lib\net462\Microsoft.Web.WebView2.Core.dll` 与 `runtimes\win-x64\native\WebView2Loader.dll`。

## 自检

```
out\（电脑版）椎普：穿云越谷v1.2.exe --selftest=<目录> [--userdata=<目录>]
```

页面加载后读取状态、开始游戏并死亡一次、截一帧，然后自己退出；`<目录>\result.json` 与 `shot.png` 是结果。`--userdata` 把浏览器配置放到指定目录，不碰真实存档。

## 已验证（2026-12-20，本机 WebView2 运行时 157.0.4341.60）

- 页面加载、标题页、随机起点、开始游戏、死亡结算均正常；WebGL2 与 AudioContext 可用；exe 截帧画面正常。
- 跨进程存档：第一次运行显示预设 106905，死亡后存下 271；第二个进程标题页显示 271。
- exe 旁不产生文件。

## 没验证的

- 没有在真实桌面上用鼠标键盘完整试玩（只做了程序内自检与截帧）。
- 没有在 Windows 10 或缺少 WebView2 运行时的机器上测过。
- 音频只确认了 AudioContext 存在，没有听过实际声音。
