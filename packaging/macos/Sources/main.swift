// 椎普：穿云越谷 — macOS 本地程序（WKWebView）
//
// 一个窗口里装下整份游戏：Contents/Resources/index.html 通过自定义协议 zhuipu://app/index.html 提供，
// 页面因此有稳定的原点，localStorage（最高分、圆环教程记录）可用。
//
// 构建（需要 Xcode 命令行工具：xcode-select --install）：
//   ./build.sh
import Cocoa
import WebKit

final class PageSchemeHandler: NSObject, WKURLSchemeHandler {
    private let pageURL: URL

    init(pageURL: URL) {
        self.pageURL = pageURL
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == "app", url.path == "/index.html" else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        do {
            let data = try Data(contentsOf: pageURL)
            guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                                 headerFields: ["Content-Type": "text/html; charset=utf-8",
                                                                "Cache-Control": "no-store"]) else {
                task.didFailWithError(URLError(.badServerResponse))
                return
            }
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        } catch {
            task.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        let page = Bundle.main.resourceURL!.appendingPathComponent("index.html")
        config.setURLSchemeHandler(PageSchemeHandler(pageURL: page), forURLScheme: "zhuipu")
        config.mediaTypesRequiringUserActionForPlayback = []

        let frame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 720)
        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: frame.width, height: frame.height), configuration: config)

        window = NSWindow(contentRect: frame,
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered,
                          defer: false)
        window.title = "椎普：穿云越谷"
        window.contentView = webView
        window.contentMinSize = NSSize(width: 640, height: 360)
        buildMenu()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        webView.load(URLRequest(url: URL(string: "zhuipu://app/index.html")!))
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    @objc private func toggleFullScreen(_ sender: Any?) {
        window.toggleFullScreen(nil)
    }

    private func buildMenu() {
        let main = NSMenu()

        let appItem = NSMenuItem()
        main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "退出 椎普：穿云越谷", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu

        let viewItem = NSMenuItem()
        main.addItem(viewItem)
        let viewMenu = NSMenu(title: "显示")
        let full = viewMenu.addItem(withTitle: "切换全屏", action: #selector(toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.command, .control]
        full.target = self
        viewItem.submenu = viewMenu

        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
