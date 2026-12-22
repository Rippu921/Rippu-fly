// 椎普：穿云越谷 — Windows 单文件宿主
//
// 整个游戏（一份 HTML，deflate 压缩）和 WebView2 的 .NET 封装一起内嵌在这个 exe 里。启动时把 HTML 解压到内存，
// 通过拦截 https://app.local/ 的请求把页面交给系统的 Edge WebView2 —— 页面因此运行在一个稳定的 https 原点上，
// localStorage（最高分、教程记录）可用。WebView2Loader.dll 解压到 %LOCALAPPDATA% 后按绝对路径预加载。
//
// 用 .NET Framework 自带的 csc.exe（C# 5）编译，x64，不依赖 .NET SDK。编译命令见 ../build.ps1。
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("椎普：穿云越谷")]
[assembly: AssemblyProduct("椎普：穿云越谷")]
[assembly: AssemblyFileVersion("1.2.1.0")]
[assembly: AssemblyInformationalVersion("1.2.1")]

// ---------- embedded resources (names set by /resource: in build.ps1) ----------
static class Res
{
    public const string Payload = "Zhuipu.Payload";                 // deflate-compressed index.html
    public const string CoreDll = "Zhuipu.WebView2.Core.dll";       // Microsoft.Web.WebView2.Core.dll
    public const string LoaderDll = "Zhuipu.WebView2Loader.dll";    // native WebView2Loader.dll (x64)
    static byte[] _html;

    public static Stream Open(string name)
    {
        Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        if (s == null) throw new InvalidOperationException("内嵌资源缺失：" + name);
        return s;
    }

    public static byte[] ReadAll(string name)
    {
        using (Stream s = Open(name))
        {
            var ms = new MemoryStream();
            s.CopyTo(ms);
            return ms.ToArray();
        }
    }

    // the whole game page, inflated once
    public static byte[] Html()
    {
        if (_html == null)
        {
            using (Stream s = Open(Payload))
            using (var ds = new DeflateStream(s, CompressionMode.Decompress))
            {
                var ms = new MemoryStream();
                ds.CopyTo(ms);
                _html = ms.ToArray();
            }
        }
        return _html;
    }

    // the WebView2 wrapper is compiled against but not shipped beside the exe: load it from memory
    public static Assembly Resolve(object sender, ResolveEventArgs args)
    {
        string n = new AssemblyName(args.Name).Name;
        if (string.Equals(n, "Microsoft.Web.WebView2.Core", StringComparison.OrdinalIgnoreCase))
            return Assembly.Load(ReadAll(CoreDll));
        return null;
    }
}

// ---------- native loader ----------
static class Native
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr LoadLibraryW(string path);

    public static void EnsureLoader()
    {
        string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ZhuipuChuanyunYuegu", "bin");
        Directory.CreateDirectory(dir);
        string path = Path.Combine(dir, "WebView2Loader.dll");
        byte[] want = Res.ReadAll(Res.LoaderDll);
        bool same = false;
        try { same = File.Exists(path) && new FileInfo(path).Length == want.Length; }
        catch { /* fall through and try to write */ }
        if (!same)
        {
            try { File.WriteAllBytes(path, want); }
            catch (IOException) { /* another instance is writing the same file */ }
        }
        // load by absolute path first, so the wrapper's DllImport("WebView2Loader.dll") finds the module already in the process
        if (LoadLibraryW(path) == IntPtr.Zero)
            throw new InvalidOperationException("无法加载 WebView2Loader.dll（" + path + "），错误码 " + Marshal.GetLastWin32Error());
    }
}

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        AppDomain.CurrentDomain.AssemblyResolve += Res.Resolve;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Run(args);
    }

    // kept out of Main so that Main itself never touches a WebView2 type before the resolver is in place
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run(string[] args)
    {
        try { Native.EnsureLoader(); }
        catch (Exception ex)
        {
            MessageBox.Show(ex.Message, "椎普：穿云越谷", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        Application.Run(new GameForm(args));
    }
}

// ---------- the window ----------
sealed class GameForm : Form
{
    const string Origin = "https://app.local";
    const string Page = Origin + "/index.html";
    const string RuntimeUrl = "https://developer.microsoft.com/microsoft-edge/webview2/";

    readonly Panel _host;                 // the WebView2 controller is a child window of this panel
    readonly string _selftest;            // --selftest=<dir>: write result.json + shot.png there, then exit
    readonly string _userData;            // --userdata=<dir>: browser profile to use instead of the default one (self-test)
    CoreWebView2Environment _env;
    CoreWebView2Controller _controller;
    CoreWebView2 _core;
    bool _fullscreen, _tested, _closing;

    public GameForm(string[] args)
    {
        string dir = null, ud = null;
        if (args != null)
            foreach (string a in args)
            {
                if (a == null) continue;
                if (a.StartsWith("--selftest=", StringComparison.Ordinal)) dir = a.Substring("--selftest=".Length).Trim('"');
                else if (a.StartsWith("--userdata=", StringComparison.Ordinal)) ud = a.Substring("--userdata=".Length).Trim('"');
            }
        _selftest = dir;
        _userData = ud;

        Text = "椎普：穿云越谷";
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        MinimumSize = new Size(640, 360);
        KeyPreview = true;
        BackColor = Color.Black;
        _host = new Panel();
        _host.Dock = DockStyle.Fill;
        _host.BackColor = Color.Black;
        _host.Resize += delegate { LayoutView(); };
        Controls.Add(_host);
        InitAsync();
    }

    async void InitAsync()
    {
        try
        {
            string userData = _userData ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ZhuipuChuanyunYuegu", "WebView2");
            Directory.CreateDirectory(userData);
            _env = await CoreWebView2Environment.CreateAsync(null, userData, new CoreWebView2EnvironmentOptions());
            _controller = await _env.CreateCoreWebView2ControllerAsync(_host.Handle);
            _core = _controller.CoreWebView2;
            _core.Settings.AreDefaultContextMenusEnabled = false;
            _core.Settings.AreDevToolsEnabled = false;
            _core.Settings.IsZoomControlEnabled = false;
            _core.Settings.IsStatusBarEnabled = false;
            _core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            _core.AddWebResourceRequestedFilter(Origin + "/*", CoreWebView2WebResourceContext.All);
            _core.WebResourceRequested += OnResource;
            _core.DocumentTitleChanged += delegate { string t = _core.DocumentTitle; if (!string.IsNullOrEmpty(t)) Text = t; };
            _core.NavigationCompleted += OnNavigated;
            _core.ProcessFailed += delegate(object s, CoreWebView2ProcessFailedEventArgs a)
            {
                Fatal(new InvalidOperationException("WebView2 进程异常退出（" + a.ProcessFailedKind + "）"));
            };
            LayoutView();
            _controller.IsVisible = true;
            _controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
            _core.Navigate(Page);
        }
        catch (Exception ex) { Fatal(ex); }
    }

    // the controller's bounds are in physical pixels
    void LayoutView()
    {
        if (_controller == null) return;
        double k = _host.DeviceDpi / 96.0;
        _controller.Bounds = new Rectangle(0, 0, (int)Math.Round(_host.ClientSize.Width * k), (int)Math.Round(_host.ClientSize.Height * k));
    }

    void OnResource(object sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        try
        {
            if (string.Equals(e.Request.Uri, Page, StringComparison.OrdinalIgnoreCase))
                e.Response = _env.CreateWebResourceResponse(new MemoryStream(Res.Html(), false), 200, "OK", "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
            else
                e.Response = _env.CreateWebResourceResponse(new MemoryStream(new byte[0]), 404, "Not Found", "Content-Type: text/plain");
        }
        catch (Exception ex) { Fatal(ex); }
    }

    async void OnNavigated(object sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        if (_tested || _closing) return;
        _tested = true;
        if (!e.IsSuccess) { Fatal(new InvalidOperationException("页面加载失败：" + e.WebErrorStatus)); return; }
        if (_selftest == null) return;
        try { await SelfTestAsync(); }
        catch (Exception ex) { Fatal(ex); }
    }

    // diagnostic switch: prove the page really runs (and render one frame), then quit
    async Task SelfTestAsync()
    {
        await Task.Delay(2500);
        const string probe = "(function(){try{var g=window.__game,c=document.getElementById('c');return {ok:!!g,mode:g?g.S.mode:null,fade:g?g.S.fade:null,startZ:g?g.startZ:null,webgl2:!!document.createElement('canvas').getContext('webgl2'),canvas:[c.width,c.height],inner:[innerWidth,innerHeight],dpr:devicePixelRatio,origin:location.origin,title:document.title,last:localStorage.getItem('zhuipu-last-score'),prevDom:document.getElementById('prevBest').textContent,audio:!!(window.AudioContext||window.webkitAudioContext)};}catch(e){return {ok:false,error:String(e)};}})()";
        const string play = "(function(){try{var g=window.__game;if(!g)return {played:false};g.start();for(var i=0;i<180;i++){g.S.invuln=1e9;g.step(1/60);}var S=g.S,sc=Math.floor(S.dist)+S.bonus;g.gameOver();return {played:true,mode:S.mode,z:Math.round(S.z),speed:Math.round(S.speed),dist:Math.round(S.dist),score:sc,stored:localStorage.getItem('zhuipu-last-score')};}catch(e){return {played:false,error:String(e)};}})()";
        string before = await _core.ExecuteScriptAsync(probe);
        string after = await _core.ExecuteScriptAsync(play);
        await Task.Delay(500);
        Directory.CreateDirectory(_selftest);
        using (FileStream fs = File.Create(Path.Combine(_selftest, "shot.png")))
            await _core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, fs);
        File.WriteAllText(Path.Combine(_selftest, "result.json"), "{\n  \"before\": " + before + ",\n  \"after\": " + after + "\n}\n", new UTF8Encoding(false));
        _closing = true;
        Close();
    }

    void Fatal(Exception ex)
    {
        if (_closing) return;
        _closing = true;
        string msg = ex.Message;
        if (ex.GetType().Name == "WebView2RuntimeNotFoundException")
            msg = "未检测到 Microsoft Edge WebView2 运行时（Windows 11 一般已预装）。\n请先安装：\n" + RuntimeUrl;
        if (_selftest != null)
        {
            try
            {
                Directory.CreateDirectory(_selftest);
                File.WriteAllText(Path.Combine(_selftest, "result.json"), "{\"error\":\"" + msg.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", "").Replace("\n", "\\n") + "\",\"type\":\"" + ex.GetType().Name + "\"}\n", new UTF8Encoding(false));
            }
            catch { /* nothing more to do */ }
            Environment.Exit(2);
        }
        DialogResult r = MessageBox.Show(this, msg + "\n\n点“是”打开下载页，“否”退出。", "椎普：穿云越谷", MessageBoxButtons.YesNo, MessageBoxIcon.Error);
        if (r == DialogResult.Yes) { try { Process.Start(RuntimeUrl); } catch { } }
        Close();
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        base.OnKeyDown(e);
        if (e.KeyCode == Keys.F11) { ToggleFullscreen(); e.Handled = true; }
        else if (e.KeyCode == Keys.Escape && _fullscreen) { ToggleFullscreen(); e.Handled = true; }
    }

    void ToggleFullscreen()
    {
        _fullscreen = !_fullscreen;
        FormBorderStyle = _fullscreen ? FormBorderStyle.None : FormBorderStyle.Sizable;
        WindowState = FormWindowState.Maximized;
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        _closing = true;
        try { if (_controller != null) _controller.Close(); }
        catch { /* the browser process is already gone */ }
        base.OnFormClosed(e);
    }
}
