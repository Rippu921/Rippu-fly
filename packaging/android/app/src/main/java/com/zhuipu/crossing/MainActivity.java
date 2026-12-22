package com.zhuipu.crossing;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Fullscreen landscape WebView wrapper for the single-file offline game
 * "椎普 · 穿云越谷".
 *
 * Design notes:
 *  - Loads the game straight from assets/www/index.html (file://), no network permission.
 *  - JavaScript + DOM storage (localStorage high score) + media playback without gesture.
 *  - Immersive sticky fullscreen, keep screen on, sensorLandscape.
 *  - Injects a tiny first-run touch hint (assets/www/android-overlay.js).
 *  - Back: pauses a running game, then requires a second press to leave.
 *  - Applies display-cutout safe-area padding to the game's edge UI via injected CSS.
 */
public class MainActivity extends Activity {
    private static final String TAG = "Zhuipu";

    private static final String GAME_URL = "file:///android_asset/www/index.html";
    private static final String OVERLAY_ASSET = "www/android-overlay.js";

    private static final long EXIT_CONFIRM_MS = 2200L;
    private static final long SPLASH_TIMEOUT_MS = 30000L;
    private static final int OVERLAY_DELAY_MS = 380;
    private static final int SPLASH_FADE_MS = 320;

    private static final String COLOR_BOOT = "#000000";   // black curtain until the page paints its own boot overlay

    /** Level-of-detail state detection. Mirrors the game's mode -> visible panel mapping. */
    private static final String GAME_STATE_JS =
            "(function(){try{"
                    + "var h=document.getElementById('zhuipu-touch-hint');if(h){return 'hint';}"
                    + "var e=document.getElementById('pause');if(e&&!e.classList.contains('hidden'))return 'paused';"
                    + "e=document.getElementById('over');if(e&&!e.classList.contains('hidden'))return 'over';"
                    + "e=document.getElementById('title');if(e&&!e.classList.contains('hidden'))return 'title';"
                    + "e=document.getElementById('hud');if(e&&!e.classList.contains('hidden'))return 'playing';"
                    + "return 'unknown';"
                    + "}catch(x){return 'unknown';}})()";

    private static final String CLICK_PAUSE_JS =
            "(function(){try{var b=document.getElementById('btnPause');if(b){b.click();return 'ok';}}"
                    + "catch(e){}return 'no';})()";

    private static final String CLICK_HINT_OK_JS =
            "(function(){try{var b=document.getElementById('zhuipu-hint-ok');if(b){b.click();return 'ok';}}"
                    + "catch(e){}return 'no';})()";

    private WebView webView;
    private FrameLayout root;
    private View splashView;

    private final Handler uiHandler = new Handler(Looper.getMainLooper());

    private boolean pageFinished = false;
    private boolean pageFailed = false;
    private boolean overlayInjected = false;
    private long lastBackPressAt = 0L;

    // Display-cutout safe area in CSS px (dp). Applied as an injected <style>.
    private int safeLeft = 0;
    private int safeTop = 0;
    private int safeRight = 0;
    private int safeBottom = 0;

    private final Runnable splashTimeout = new Runnable() {
        @Override
        public void run() {
            dismissSplash(0);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        applyCutoutMode();

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor(COLOR_BOOT));
        setContentView(root, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.BLACK);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        configureWebView(webView);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        splashView = buildSplashView();
        root.addView(splashView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                handleInsets(insets);
                return insets;
            }
        });
        root.requestApplyInsets();

        applyImmersiveMode();
        uiHandler.postDelayed(splashTimeout, SPLASH_TIMEOUT_MS);
        webView.loadUrl(GAME_URL);
    }

    private View buildSplashView() {
        // Round 10: no artwork. A plain black curtain covers the WebView until the page has loaded; the page
        // then shows its own "加载中" curtain and hands over to the scene with a frosted-glass transition.
        View v = new View(this);
        v.setBackgroundColor(Color.BLACK);
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return v;
    }

    @SuppressWarnings("deprecation")
    private void configureWebView(WebView wv) {
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // Needed so that file:///android_asset/... loads on API 30+ where the default is false.
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // The game is a single self-contained file; anything network-bound is denied.
        s.setBlockNetworkLoads(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            s.setForceDark(WebSettings.FORCE_DARK_OFF);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            s.setAlgorithmicDarkeningAllowed(false);
        }

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri == null ? null : uri.getScheme();
                String path = uri == null ? null : uri.getPath();
                if ("file".equalsIgnoreCase(scheme) && path != null && path.startsWith("/android_asset/www/")) {
                    return false;
                }
                Log.w(TAG, "Blocked navigation to " + uri);
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (pageFinished || pageFailed) {
                    return;
                }
                if (url == null || !url.startsWith(GAME_URL)) {
                    Log.w(TAG, "Unexpected onPageFinished URL: " + url);
                    return;
                }
                pageFinished = true;
                uiHandler.removeCallbacks(splashTimeout);
                dismissSplash(SPLASH_FADE_MS);
                // Give the fade a moment, then show the one-time touch guide.
                uiHandler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        injectOverlay();
                    }
                }, OVERLAY_DELAY_MS);
                pushSafeAreaCss();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame()) {
                    pageFailed = true;
                    Log.e(TAG, "Main page failed: " + error.getDescription());
                    uiHandler.removeCallbacks(splashTimeout);
                    dismissSplash(0);
                    Toast.makeText(MainActivity.this, R.string.load_failed, Toast.LENGTH_LONG).show();
                }
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                if (cm != null) {
                    Log.d(TAG, "console[" + cm.messageLevel() + "] " + cm.message()
                            + " (" + cm.sourceId() + ":" + cm.lineNumber() + ")");
                }
                return true;
            }
        });
    }

    private void injectOverlay() {
        if (overlayInjected || webView == null || !pageFinished || pageFailed) {
            return;
        }
        overlayInjected = true;
        String js = readAsset(OVERLAY_ASSET);
        if (js == null || js.trim().isEmpty()) {
            Log.w(TAG, "Touch-hint overlay asset is missing; continuing without it");
            return;
        }
        webView.evaluateJavascript(js, null);
    }

    private String readAsset(String path) {
        InputStream in = null;
        try {
            in = getAssets().open(path);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            Log.w(TAG, "Cannot read asset " + path, e);
            return null;
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (Exception ignored) {
                    // nothing useful to do
                }
            }
        }
    }

    private void dismissSplash(long fadeMs) {
        final View v = splashView;
        if (v == null) {
            return;
        }
        splashView = null;
        v.animate().cancel();
        if (fadeMs <= 0 || root == null) {
            if (root != null) {
                root.removeView(v);
            }
            return;
        }
        v.animate().alpha(0f).setDuration(fadeMs).withEndAction(new Runnable() {
            @Override
            public void run() {
                if (root != null) {
                    root.removeView(v);
                }
            }
        }).start();
    }

    // ------------------------------------------------------------------
    // Fullscreen / display cutout
    // ------------------------------------------------------------------

    private void applyCutoutMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
    }

    private void applyImmersiveMode() {
        Window window = getWindow();
        if (window == null) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                Api30.applyImmersive(window);
            } catch (RuntimeException e) {
                // Android 17: PhoneWindow.getInsetsController() can throw while the DecorView is not
                // attached yet. Immersive mode is retried in onResume()/onWindowFocusChanged().
                Log.w(TAG, "Immersive mode deferred: " + e);
            }
        } else {
            applyLegacyImmersive(window);
        }
    }

    @SuppressWarnings("deprecation")
    private static void applyLegacyImmersive(Window window) {
        View decor = window.getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private void handleInsets(WindowInsets insets) {
        int[] px = new int[] {0, 0, 0, 0};
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            px = Api30.safeInsets(insets);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            px = Api28.cutoutInsets(insets);
        }
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) {
            density = 1f;
        }
        int l = Math.round(px[0] / density);
        int t = Math.round(px[1] / density);
        int r = Math.round(px[2] / density);
        int b = Math.round(px[3] / density);
        // Clamp absurd values; we only ever need a small edge gutter.
        l = Math.max(0, Math.min(l, 96));
        t = Math.max(0, Math.min(t, 96));
        r = Math.max(0, Math.min(r, 96));
        b = Math.max(0, Math.min(b, 96));
        if (l != safeLeft || t != safeTop || r != safeRight || b != safeBottom) {
            safeLeft = l;
            safeTop = t;
            safeRight = r;
            safeBottom = b;
            if (pageFinished && webView != null) {
                pushSafeAreaCss();
            }
        }
    }

    private String buildSafeAreaCss() {
        if (safeLeft == 0 && safeTop == 0 && safeRight == 0 && safeBottom == 0) {
            return "";
        }
        int side = safeLeft + safeRight;
        StringBuilder sb = new StringBuilder();
        sb.append("@media (min-width:821px){#title.panel{right:calc(4vw + ").append(safeRight).append("px);}}");
        sb.append("#title.panel{max-width:calc(92vw - ").append(side).append("px);}");
        sb.append(".panel.small{max-width:calc(90vw - ").append(side).append("px);}");
        sb.append("#toast{max-width:calc(92vw - ").append(side).append("px);}");
        sb.append("#hud .tl{left:calc(18px + ").append(safeLeft).append("px);top:calc(14px + ").append(safeTop).append("px);}");
        sb.append("#hud .tr{right:calc(16px + ").append(safeRight).append("px);top:calc(14px + ").append(safeTop).append("px);}");
        sb.append("#hud .bl{left:calc(18px + ").append(safeLeft).append("px);bottom:calc(16px + ").append(safeBottom).append("px);}");
        sb.append("#btnSkill{right:calc(18px + ").append(safeRight).append("px);bottom:calc(18px + ").append(safeBottom).append("px);}");
        sb.append("@media (max-width:700px){");
        sb.append("#hud .tl{left:calc(8px + ").append(safeLeft).append("px);top:calc(8px + ").append(safeTop).append("px);}");
        sb.append("#hud .tr{right:calc(8px + ").append(safeRight).append("px);top:calc(8px + ").append(safeTop).append("px);}");
        sb.append("#hud .bl{left:calc(8px + ").append(safeLeft).append("px);bottom:calc(12px + ").append(safeBottom).append("px);}");
        sb.append("#btnSkill{right:calc(10px + ").append(safeRight).append("px);bottom:calc(12px + ").append(safeBottom).append("px);}");
        sb.append("}");
        return sb.toString();
    }

    private void pushSafeAreaCss() {
        if (webView == null || !pageFinished) {
            return;
        }
        String css = buildSafeAreaCss();
        String js = "(function(){try{"
                + "var id='zhuipu-safe-area';"
                + "var el=document.getElementById(id);"
                + "if(!el){el=document.createElement('style');el.id=id;(document.head||document.documentElement).appendChild(el);}"
                + "el.textContent=" + jsQuote(css) + ";"
                + "}catch(e){}})()";
        webView.evaluateJavascript(js, null);
    }

    private static String jsQuote(String s) {
        if (s == null) {
            return "''";
        }
        StringBuilder sb = new StringBuilder(s.length() + 16);
        sb.append('\'');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '\\':
                    sb.append("\\\\");
                    break;
                case '\'':
                    sb.append("\\'");
                    break;
                case '\n':
                    sb.append("\\n");
                    break;
                case '\r':
                    sb.append("\\r");
                    break;
                case '<':
                    sb.append("\\x3c");
                    break;
                default:
                    sb.append(c);
            }
        }
        sb.append('\'');
        return sb.toString();
    }

    private static String unquote(String value) {
        if (value == null) {
            return "";
        }
        String v = value.trim();
        if (v.length() >= 2 && v.charAt(0) == '"' && v.charAt(v.length() - 1) == '"') {
            return v.substring(1, v.length() - 1);
        }
        return v;
    }

    // ------------------------------------------------------------------
    // Back handling: pause on first press, exit on a quick second press.
    // ------------------------------------------------------------------

    private void pauseGameIfPlaying() {
        final WebView wv = webView;
        if (wv == null || !pageFinished || pageFailed) {
            return;
        }
        wv.evaluateJavascript(GAME_STATE_JS, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String raw) {
                if (isFinishing() || isDestroyed()) {
                    return;
                }
                if ("playing".equals(unquote(raw)) && webView == wv) {
                    wv.evaluateJavascript(CLICK_PAUSE_JS, null);
                }
            }
        });
    }

    @Override
    public void onBackPressed() {
        long now = SystemClock.uptimeMillis();
        if (lastBackPressAt > 0L && now - lastBackPressAt <= EXIT_CONFIRM_MS) {
            lastBackPressAt = 0L;
            finish();
            return;
        }
        lastBackPressAt = now;

        if (webView == null || !pageFinished || pageFailed) {
            Toast.makeText(this, R.string.exit_hint, Toast.LENGTH_SHORT).show();
            return;
        }

        final WebView wv = webView;
        wv.evaluateJavascript(GAME_STATE_JS, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String raw) {
                if (isFinishing() || isDestroyed()) {
                    return;
                }
                String state = unquote(raw);
                if ("hint".equals(state)) {
                    // Back dismisses the one-time touch guide instead of leaving.
                    lastBackPressAt = 0L;
                    wv.evaluateJavascript(CLICK_HINT_OK_JS, null);
                    return;
                }
                if ("playing".equals(state)) {
                    wv.evaluateJavascript(CLICK_PAUSE_JS, null);
                    Toast.makeText(MainActivity.this, R.string.paused_exit_hint, Toast.LENGTH_SHORT).show();
                } else if ("paused".equals(state)) {
                    Toast.makeText(MainActivity.this, R.string.paused_exit_hint, Toast.LENGTH_SHORT).show();
                } else {
                    Toast.makeText(MainActivity.this, R.string.exit_hint, Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    // ------------------------------------------------------------------
    // Activity lifecycle
    // ------------------------------------------------------------------

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
        applyImmersiveMode();
    }

    @Override
    protected void onPause() {
        // Make sure a running flight is paused before the WebView is frozen in onStop.
        pauseGameIfPlaying();
        super.onPause();
    }

    @Override
    protected void onStop() {
        if (webView != null) {
            webView.onPause();
        }
        super.onStop();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveMode();
        } else {
            // Notification shade, recents, system dialogs: pause a running flight.
            pauseGameIfPlaying();
        }
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyImmersiveMode();
        if (root != null) {
            root.requestApplyInsets();
        }
    }

    @Override
    protected void onDestroy() {
        uiHandler.removeCallbacksAndMessages(null);
        splashView = null;
        if (webView != null) {
            WebView wv = webView;
            webView = null;
            wv.stopLoading();
            wv.setWebChromeClient(null);
            wv.setWebViewClient(null);
            if (root != null) {
                root.removeView(wv);
            }
            wv.destroy();
        }
        super.onDestroy();
    }

    // ------------------------------------------------------------------
    // API-level helpers (kept in nested classes so older runtimes do not
    // verify references to newer framework classes when loading MainActivity).
    // ------------------------------------------------------------------

    private static final class Api28 {
        static int[] cutoutInsets(WindowInsets insets) {
            DisplayCutout dc = insets.getDisplayCutout();
            if (dc == null) {
                return new int[] {0, 0, 0, 0};
            }
            return new int[] {
                    dc.getSafeInsetLeft(), dc.getSafeInsetTop(),
                    dc.getSafeInsetRight(), dc.getSafeInsetBottom()
            };
        }
    }

    private static final class Api30 {
        static void applyImmersive(Window window) {
            window.setDecorFitsSystemWindows(false);
            // Use the DecorView's controller when available: on Android 17 window.getInsetsController()
            // dereferences a null DecorView if called before setContentView() (the old crash path).
            View decor = window.getDecorView();
            WindowInsetsController controller = decor == null ? null : decor.getWindowInsetsController();
            if (controller == null) {
                try {
                    controller = window.getInsetsController();
                } catch (RuntimeException ignored) {
                    controller = null;
                }
            }
            if (controller != null) {
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        }

        static int[] safeInsets(WindowInsets insets) {
            Insets i = insets.getInsets(
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.systemBars());
            return new int[] {i.left, i.top, i.right, i.bottom};
        }
    }
}
