/*
 * One-time touch guide injected by MainActivity after the game page loads.
 * The game HTML itself is untouched (assets/www/index.html is byte-identical
 * to the workspace root HTML). This script only adds a dismissible overlay on
 * touch devices and never runs again after "知道了，开始飞行" is tapped.
 */
(function () {
  'use strict';
  try {
    var KEY = 'zhuipu-android-touch-hint-v1';
    if (window.__zhuipuTouchHintInstalled) { return; }
    window.__zhuipuTouchHintInstalled = true;

    var isTouch = ('ontouchstart' in window) || ((navigator.maxTouchPoints || 0) > 0);
    if (!isTouch) { return; }
    try {
      if (window.localStorage && localStorage.getItem(KEY) === '1') { return; }
    } catch (e0) { /* storage unavailable: show the hint anyway */ }

    if (document.getElementById('zhuipu-touch-hint')) { return; }

    var style = document.createElement('style');
    style.id = 'zhuipu-touch-hint-style';
    style.textContent = [
      '#zhuipu-touch-hint{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:10px 14px;background:rgba(16,14,26,.62);font-family:"KaiTi","STKaiti","Kaiti SC","Noto Serif CJK SC","Songti SC",serif;color:#2a2238;-webkit-tap-highlight-color:transparent;box-sizing:border-box;touch-action:auto;}',
      '#zhuipu-touch-hint *{box-sizing:border-box;touch-action:auto;}',
      '#zhuipu-touch-hint .z-card{width:94vw;max-width:560px;max-height:94vh;overflow:auto;padding:16px 28px 14px;background:#fffdf5;border:2.5px solid #2a2238;border-radius:255px 18px 225px 18px/18px 225px 18px 255px;box-shadow:5px 7px 0 rgba(10,8,20,.32);text-align:center;}',
      '#zhuipu-touch-hint .z-kicker{margin:0 0 2px;font-size:13px;letter-spacing:5px;color:#4d6fe8;opacity:.9;}',
      '#zhuipu-touch-hint h2{margin:0 0 6px;font-size:30px;line-height:1.15;letter-spacing:9px;font-weight:700;}',
      '#zhuipu-touch-hint p{margin:4px 0;font-size:17px;line-height:1.55;}',
      '#zhuipu-touch-hint b{color:#2f5fc4;}',
      '#zhuipu-touch-hint kbd{display:inline-block;padding:0 8px;margin:0 2px;border:1.5px solid #2a2238;border-radius:9px 6px 10px 6px/6px 10px 6px 9px;background:#eef3ff;font-family:inherit;font-size:15px;line-height:1.55;}',
      '#zhuipu-touch-hint .z-ok{display:block;width:100%;margin:11px 0 0;padding:8px 0;font-family:inherit;font-size:23px;letter-spacing:7px;color:#fff;background:#4d6fe8;border:2.5px solid #2a2238;border-radius:255px 15px 225px 15px/15px 225px 15px 255px;box-shadow:3px 4px 0 rgba(42,34,56,.32);cursor:pointer;outline:none;}',
      '#zhuipu-touch-hint .z-ok:active{transform:translate(2px,2px);box-shadow:1px 2px 0 rgba(42,34,56,.32);}',
      '#zhuipu-touch-hint .z-note{margin:7px 0 0;font-size:12px;opacity:.55;letter-spacing:1px;}',
      '@media (max-height:430px){#zhuipu-touch-hint .z-card{padding:9px 22px 8px;}#zhuipu-touch-hint .z-kicker{display:none;}#zhuipu-touch-hint h2{font-size:23px;margin-bottom:2px;letter-spacing:6px;}#zhuipu-touch-hint p{font-size:15px;margin:2px 0;line-height:1.45;}#zhuipu-touch-hint kbd{font-size:13px;}#zhuipu-touch-hint .z-ok{margin-top:6px;padding:6px 0;font-size:19px;letter-spacing:5px;}#zhuipu-touch-hint .z-note{margin-top:4px;}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);

    var overlay = document.createElement('div');
    overlay.id = 'zhuipu-touch-hint';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '触屏飞行指南');
    overlay.innerHTML = [
      '<div class="z-card">',
      '<p class="z-kicker">触 屏 飞 行 指 南</p>',
      '<h2>驭风而行</h2>',
      '<p><b>按住屏幕拖动</b>，白龙会飞向手指所指的方向。</p>',
      '<p>右下角 <kbd>回溯</kbd> 回到 5 秒前；右上角按钮可暂停、静音。</p>',
      '<p>全程离线，最高分自动保存在本机</p>',
      '<button type="button" class="z-ok" id="zhuipu-hint-ok">知道了，开始飞行</button>',
      '<p class="z-note">此提示只显示一次</p>',
      '</div>'
    ].join('');

    var previousHtmlTouch = document.documentElement.style.touchAction;
    var bodyEl = document.body;
    var previousBodyTouch = bodyEl ? bodyEl.style.touchAction : '';
    document.documentElement.style.touchAction = 'auto';
    if (bodyEl) { bodyEl.style.touchAction = 'auto'; }

    function dismiss() {
      try { localStorage.setItem(KEY, '1'); } catch (e2) { /* best effort */ }
      document.documentElement.style.touchAction = previousHtmlTouch;
      if (bodyEl) { bodyEl.style.touchAction = previousBodyTouch; }
      if (overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
      if (style.parentNode) { style.parentNode.removeChild(style); }
    }

    overlay.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.id === 'zhuipu-hint-ok') { dismiss(); }
    }, false);

    // Append at the end of <body>; the game's title screen is already built.
    (bodyEl || document.documentElement).appendChild(overlay);
  } catch (e) {
    // The hint is optional; never let it interfere with the game.
  }
})();
