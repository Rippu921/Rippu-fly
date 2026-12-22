<div align="center">
  <img src="packaging/android/design/preview/app_icon_512.png" width="120" alt="椎普：穿云越谷">
  <h1>椎普：穿云越谷</h1>
  <p>椎普在峡谷与云海间飞行的3D小游戏，整个游戏就是一个 HTML 文件，离线可玩</p>
  <p>这是一个由MiniMax M4维护的项目</p>
  <p>
    <a href="https://github.com/Rippu921/Rippu-fly/stargazers"><img src="https://img.shields.io/github/stars/Rippu921/Rippu-fly?style=for-the-badge&logo=github&label=Stars" alt="Stars"></a>
    <a href="https://github.com/Rippu921/Rippu-fly/forks"><img src="https://img.shields.io/github/forks/Rippu921/Rippu-fly?style=for-the-badge&logo=github&label=Forks" alt="Forks"></a>
    <a href="https://github.com/Rippu921/Rippu-fly/releases/latest"><img src="https://img.shields.io/github/v/release/Rippu921/Rippu-fly?style=for-the-badge&label=Release" alt="Release"></a>
    <a href="https://github.com/Rippu921/Rippu-fly/releases"><img src="https://img.shields.io/github/downloads/Rippu921/Rippu-fly/total?style=for-the-badge&label=Downloads" alt="Downloads"></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Windows-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows">
    <img src="https://img.shields.io/badge/Android-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android">
    <img src="https://img.shields.io/badge/macOS-000000?style=flat-square&logo=apple&logoColor=white" alt="macOS">
    <img src="https://img.shields.io/badge/Safari-000000?style=flat-square&logo=safari&logoColor=white" alt="Safari">
    <img src="https://img.shields.io/badge/three.js-000000?style=flat-square&logo=three.js&logoColor=white" alt="three.js">
    <img src="https://img.shields.io/badge/WebGL2-990000?style=flat-square" alt="WebGL2">
  </p>
</div>

## 下载

最新版本 **v1.2.1** 放在 [Releases](https://github.com/Rippu921/Rippu-fly/releases/latest)，四个版本任选，点文件名直接下载：

| 版本 | 平台 | 下载 |
| --- | --- | --- |
| 网页单文件 | Windows / macOS / Linux，用浏览器打开 | [（电脑版）椎普：穿云越谷v1.2.html](https://github.com/Rippu921/Rippu-fly/releases/download/v1.2.1/%EF%BC%88%E7%94%B5%E8%84%91%E7%89%88%EF%BC%89%E6%A4%8E%E6%99%AE%EF%BC%9A%E7%A9%BF%E4%BA%91%E8%B6%8A%E8%B0%B7v1.2.html) |
| 安卓 | Android 7.0+ | [（安卓版）椎普：穿云越谷v1.2.apk](https://github.com/Rippu921/Rippu-fly/releases/download/v1.2.1/%EF%BC%88%E5%AE%89%E5%8D%93%E7%89%88%EF%BC%89%E6%A4%8E%E6%99%AE%EF%BC%9A%E7%A9%BF%E4%BA%91%E8%B6%8A%E8%B0%B7v1.2.apk) |
| Windows 单文件 exe | Windows 10/11 | [（电脑版）椎普：穿云越谷v1.2.exe](https://github.com/Rippu921/Rippu-fly/releases/download/v1.2.1/%EF%BC%88%E7%94%B5%E8%84%91%E7%89%88%EF%BC%89%E6%A4%8E%E6%99%AE%EF%BC%9A%E7%A9%BF%E4%BA%91%E8%B6%8A%E8%B0%B7v1.2.exe) |
| macOS 工程包 | macOS 11+ | [（Mac版）椎普：穿云越谷v1.2-工程.zip](https://github.com/Rippu921/Rippu-fly/releases/download/v1.2.1/%EF%BC%88Mac%E7%89%88%EF%BC%89%E6%A4%8E%E6%99%AE%EF%BC%9A%E7%A9%BF%E4%BA%91%E8%B6%8A%E8%B0%B7v1.2-%E5%B7%A5%E7%A8%8B.zip) |

网页版双击用浏览器打开就能玩，不用安装、不用联网。exe 需要系统里的 Edge WebView2 运行时；安卓第一次安装要允许“安装未知应用”。

## 截图

| 标题页 | 飞行 | 月夜 |
| --- | --- | --- |
| <img src="docs/screenshots/title.png" width="300" alt="标题页"> | <img src="docs/screenshots/flight.png" width="300" alt="飞行"> | <img src="docs/screenshots/night.png" width="300" alt="月夜"> |

## 这是什么

- 一条白龙沿着峡谷飞行的三维小游戏：穿风环加速、吃灵珠攒风息、钻进云里回风息、俯冲贴水戏浪。
- 纯前端：three.js 渲染，代码、图片、音乐全部内嵌在一个 HTML 里，没有服务端，不联网。
- 四个时段（晨曦、正午、黄昏、月夜）随飞行距离变化；每次打开游戏，起点随机。
- 最高分存在浏览器本地。圆环式新手教程每个主题只在第一次遇到时出现。

## 操作

| 桌面 | 作用 |
| --- | --- |
| 鼠标 或 W A S D | 控制方向 |
| 按住 Shift 或 鼠标左键 | 消耗风息加速 |
| 空格 / P / Esc | 暂停 |
| Q | 空间环回溯：回到 5 秒前，损失的生命一并恢复 |
| M | 静音 |

手机：按住屏幕拖动控制方向；飞到最高石峰上方会自动加速；右下角“回溯”，右上角暂停与静音。

## 规则

- 风息开局 3 档，上限 5 档。穿风环 +0.30，灵珠 +0.05，云里每秒 +0.24，自然回填每秒 +0.02。
- “挑战”模式三条命，撞光结算；“自在”模式撞了无伤。
- 俯冲到水面进入贴水戏浪：自动避障、无敌。
- 回溯有 12 秒冷却。

## 各版本的验证情况

| 版本 | 验证情况 |
| --- | --- |
| 网页 | Chrome 内核下 17 个自动化回归脚本全部通过。Safari 只在同内核的 WebKit 上验证过完整流程，没有在真实 Mac 上运行 |
| 安卓 APK | 40 项静态校验全部通过；没有在真机上跑过 |
| Windows exe | 程序内自检通过（含跨进程存档）；未签名，首次运行 SmartScreen 可能拦截 |
| macOS 工程包 | 没有在 Mac 上编译或运行过。在 Mac 上解压后进 `packaging/macos` 运行 `./build.sh`（需要 Xcode 命令行工具），或用 Safari 直接打开里面的 HTML |

## 目录

| 路径 | 内容 |
| --- | --- |
| `dragon-flight/` | 游戏源码 `src/`、构建脚本 `build.mjs`、回归测试 `test*.mjs`、说明 |
| `packaging/android/` | 安卓 APK 工程 |
| `packaging/win-exe/` | Windows 单文件 exe 宿主 |
| `packaging/macos/` | macOS 本地程序工程 |
| `deliverables/` | 成品 |
| `research/` | 单文件 exe 体积研究 |
| `PROJECT_NOTES.md` | 项目工作记录 |

## 自己构建

```
cd dragon-flight
npm install
node build.mjs          # 生成网页成品
node test.mjs q=1 a     # 截图；test2…test20 是回归测试
```

- 安卓：`powershell -NoProfile -ExecutionPolicy Bypass -File packaging\android\refresh.ps1`
- Windows exe：`powershell -NoProfile -ExecutionPolicy Bypass -File packaging\win-exe\build.ps1`
- macOS：在 Mac 上 `cd packaging/macos && ./build.sh`
