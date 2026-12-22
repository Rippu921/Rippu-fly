// Raccoon regression for the macOS / Safari build (round 14, 2026-12-20):
// Playwright's WebKit (Safari's engine) with a macOS Safari profile, the page opened straight from disk (file://)
// the way a double-click would: title, real-time flight, mouse steering and hold-to-boost, keyboard pause and
// rewind, ring tutorial, death and game over, localStorage kept across a reload, Retina pixel ratio, window resize.
import { webkit } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync(resolve('shots'), { recursive: true });
const file = new URL('./dist/index.html', import.meta.url).href;       // no query string: a plain double-click
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const errors = [];
const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, userAgent: UA, locale: 'zh-CN' });
const page = await ctx.newPage();
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)); } });
await page.goto(file, { waitUntil: 'load', timeout: 180000 });
// software rendering at 2880x1800 is slow: wait until the scene has fully faded in
await page.waitForFunction(() => window.__game && window.__game.S.fade >= 1, null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(300);

const title = await page.evaluate(() => {
  const g = window.__game, S = g.S, c = document.getElementById('c'), r = c.getBoundingClientRect();
  return {
    ok: !!g, mode: S.mode, fade: S.fade, z0: S.z, startZ: g ? g.startZ : null,
    webgl2: !!document.createElement('canvas').getContext('webgl2'), dpr: devicePixelRatio,
    canvas: [c.width, c.height], css: [Math.round(r.width), Math.round(r.height)], inner: [innerWidth, innerHeight],
    touch: g ? g.isTouch() : null, boot: !!document.getElementById('boot'), prev: document.getElementById('prevBest').textContent,
    keys: getComputedStyle(document.querySelector('.keys')).display !== 'none', title: document.title, protocol: location.protocol,
    audio: !!(window.AudioContext || window.webkitAudioContext),
  };
});
await page.screenshot({ path: resolve('shots', 'rev14-webkit-macos-title.png') });

// ---------- real-time flight, mouse steering, hold to boost ----------
await page.click('#btnStart');
await page.waitForTimeout(300);
await page.mouse.move(700, 400);
await page.waitForTimeout(1500);
const flying = await page.evaluate(() => {
  const S = window.__game.S;
  return { mode: S.mode, z: S.z, speed: S.speed, mx: S.mx, my: S.my, down: S.mouseDown, hud: !document.getElementById('hud').classList.contains('hidden'), titleHidden: document.getElementById('title').classList.contains('hidden') };
});
await page.evaluate(() => { const S = window.__game.S; S.invuln = 1e9; S.wind = 3; S.mouseT = 1e12; });
const w0 = await page.evaluate(() => window.__game.S.wind);
await page.mouse.down();
await page.waitForTimeout(1200);
const held = await page.evaluate(() => { const S = window.__game.S; return { wind: S.wind, down: S.mouseDown, speed: S.speed }; });
await page.mouse.up();
await page.waitForTimeout(300);
const released = await page.evaluate(() => window.__game.S.mouseDown);
await page.screenshot({ path: resolve('shots', 'rev14-webkit-macos-playing.png') });

// ---------- keyboard: P pauses and resumes, Q rewinds ----------
await page.keyboard.press('KeyP');
await page.waitForTimeout(250);
const paused = await page.evaluate(() => ({ mode: window.__game.S.mode, panel: !document.getElementById('pause').classList.contains('hidden') }));
await page.keyboard.press('KeyP');
await page.waitForTimeout(250);
const resumed = await page.evaluate(() => window.__game.S.mode);
await page.evaluate(() => { window.__game.S.cd = 0; });
await page.keyboard.press('KeyQ');
await page.waitForTimeout(200);
const rewound = await page.evaluate(() => ({ rewinding: !!window.__game.S.rewind, toast: document.getElementById('toast').textContent }));

// ---------- ring tutorial ----------
const ring = await page.evaluate(() => {
  const g = window.__game, S = g.S, c = document.getElementById('coach');
  S.dist = 100;
  for (let i = 0; i < 600 && (c.classList.contains('hidden') || c.dataset.topic !== 'cloud'); i++) { S.invuln = 1e9; g.step(1 / 60); }
  return { topic: c.dataset.topic, hidden: c.classList.contains('hidden'), label: document.getElementById('coachLabel').textContent, cap: document.getElementById('coachCap').textContent };
});

// ---------- death, game over, and the score kept across a reload ----------
const over = await page.evaluate(() => {
  const g = window.__game, S = g.S;
  S.rewind = null; S.dist = 300; S.bonus = 45; S.invuln = 0; S.lives = 1; S.waterMode = false;
  g.crash();
  return {
    mode: S.mode, score: Math.floor(S.dist) + S.bonus, panel: !document.getElementById('over').classList.contains('hidden'),
    prevDom: document.getElementById('oPrevBest').textContent, bestDom: document.getElementById('oBest').textContent,
    nowLabel: document.querySelector('#over .best.now').textContent.trim(), stored: localStorage.getItem('zhuipu-last-score'),
  };
});
await page.reload({ waitUntil: 'load', timeout: 180000 });
await page.waitForTimeout(2000);
const reopened = await page.evaluate(() => ({ prev: document.getElementById('prevBest').textContent, stored: localStorage.getItem('zhuipu-last-score'), mode: window.__game.S.mode }));

// ---------- window resize ----------
await page.setViewportSize({ width: 1024, height: 640 });
await page.waitForTimeout(500);
const resized = await page.evaluate(() => {
  const c = document.getElementById('c'), r = c.getBoundingClientRect();
  return { css: [Math.round(r.width), Math.round(r.height)], canvas: [c.width, c.height], inner: [innerWidth, innerHeight], dpr: devicePixelRatio };
});
await browser.close();

const res = { title, flying, w0, held, released, paused, resumed, rewound, ring, over, reopened, resized, errors };
console.log(JSON.stringify(res, null, 1));
const near = (a, b, e) => Math.abs(a - b) <= e;
// the game scales its render resolution down when frames are slow, so compare shape and bounds, not exact pixels
const canvasFits = (o) => o.css[0] === o.inner[0] && o.css[1] === o.inner[1] && near(o.canvas[0] / o.canvas[1], o.css[0] / o.css[1], 0.01) && o.canvas[0] <= o.css[0] * o.dpr && o.canvas[0] >= o.css[0] * o.dpr * 0.5;
const checks = {
  titleRendersFromDisk: title.ok && title.mode === 'title' && title.fade >= 1 && title.protocol === 'file:' && title.webgl2 && title.touch === false && title.boot === false && title.keys && title.title === '椎普：穿云越谷',
  firstOpenShowsPreset: title.prev === '106905' && title.startZ >= 100,
  retinaCanvas: title.dpr === 2 && canvasFits(title),
  fliesInRealTime: flying.mode === 'playing' && flying.hud && flying.titleHidden && flying.z < -title.startZ - 20 && flying.speed > 40,
  mouseSteers: near(flying.mx, (700 / 1440) * 2 - 1, 0.01) && near(flying.my, -((400 / 900) * 2 - 1), 0.01),
  holdToBoost: held.down === true && held.wind < w0 - 0.05 && released === false,
  keyboardPauseAndResume: paused.mode === 'paused' && paused.panel && resumed === 'playing',
  keyboardRewind: rewound.rewinding === true && rewound.toast.includes('回溯'),
  ringTutorialShows: ring.hidden === false && ['cloud', 'mouse', 'water'].includes(ring.topic) && ring.label.length >= 2 && ring.cap.length >= 4,
  deathShowsRunScore: over.mode === 'over' && over.panel && over.prevDom === String(over.score) && over.bestDom === String(over.score) && over.nowLabel === '本次启动游戏后的最高分 ' + over.score && over.stored === String(over.score),
  scoreSurvivesReload: reopened.mode === 'title' && reopened.stored === String(over.score) && reopened.prev === String(over.score),
  resizeKeepsCanvas: resized.css[0] === 1024 && resized.css[1] === 640 && resized.dpr === 2 && canvasFits(resized),
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
