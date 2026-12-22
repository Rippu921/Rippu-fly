// Raccoon regression for round 11 (2026-12-20):
//  - orb pickup volume: a larger ellipsoid, swept along the flight direction
//  - 继续飞行 keeps the parked run's weather (the title attract flight no longer drags the sky along)
//  - desktop: holding the left mouse button boosts exactly like Shift; touch never does
//  - ring tutorials (cloud / water / mobile high-altitude / desktop mouse) replace one-line banner tutorials
//  - no banner or UI text uses "·"
//  - Safari engine (WebKit): the game loads and runs; without WebGL2 or without JavaScript it shows a readable message
import { chromium, webkit, devices } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const errors = [];
const seed = (keys) => `try { localStorage.setItem('zhuipu-coach-v1', JSON.stringify(${JSON.stringify(keys)})); } catch (e) {}`;
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
async function open(opts, keys, extra = '') {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  if (keys) await page.addInitScript(seed(keys));
  await page.goto(base + extra);
  await page.waitForTimeout(1300);
  // touch devices start behind the black boot curtain; wait until it has handed over
  await page.waitForFunction(() => { const b = document.getElementById('boot'); return !b || b.classList.contains('gone'); }, null, { timeout: 90000 }).catch(() => {});
  return page;
}

// ---------- desktop: orb pickup volume, mouse boost, mouse ring ----------
const desk = await open({ viewport: { width: 1280, height: 720 } }, { cloud: 1, water: 1, high: 1 });
const orb = await desk.evaluate(() => {
  const g = window.__game, w = g.world, P = g.tune.ORB_PICK;
  const c = w.chunks.find((x) => x.index === 0), saved = c.orbs;
  const hit = (dx, dy, hz, prevZ) => {
    const o = { x: 0, y: 0, z: 0, taken: false };
    c.orbs = [o];
    let n = 0;
    w.collect({ x: -dx, y: -dy, z: hz }, prevZ, () => n++, () => {});
    c.orbs = saved;
    return n;
  };
  return { P, lateral10: hit(10, 0, 0, 1), lateral13_5: hit(13.5, 0, 0, 1), up8_5: hit(0, 8.5, 0, 1), up11: hit(0, 11, 0, 1), sweptPast: hit(0, 0, -20, 10), behind20: hit(0, 0, -30, -20) };
});
await desk.evaluate(() => { const g = window.__game, S = g.S; g.start(); S.invuln = 1e9; S.wind = 3.0; S.dist = 300; S.mouseT = 1e12; S.mx = 0; S.my = 0.3; });
await desk.mouse.move(520, 300);
await desk.waitForTimeout(600);
const ring0 = await desk.evaluate(() => { const c = document.getElementById('coach'); return { hidden: c.classList.contains('hidden'), topic: c.dataset.topic, label: document.getElementById('coachLabel').textContent, cap: document.getElementById('coachCap').textContent, tf: c.style.transform }; });
const before = await desk.evaluate(() => { const S = window.__game.S; return { wind: S.wind, speed: S.speed, down: S.mouseDown }; });
await desk.mouse.down();
await desk.waitForTimeout(300);
await desk.screenshot({ path: resolve('shots', 'rev11-mouse-boost.png') });
await desk.waitForFunction(() => window.__game.coach.hold > 0.55, null, { timeout: 20000 }).catch(() => {});
const held = await desk.evaluate(() => { const S = window.__game.S, c = document.getElementById('coach'); return { wind: S.wind, speed: S.speed, down: S.mouseDown, ringHidden: c.classList.contains('hidden'), stored: localStorage.getItem('zhuipu-coach-v1') }; });
await desk.mouse.up();
await desk.waitForTimeout(900);
const released = await desk.evaluate(() => { const S = window.__game.S; return { wind: S.wind, speed: S.speed, down: S.mouseDown }; });
const keysHelp = await desk.evaluate(() => { const k = document.querySelector('.keys'); return { shown: getComputedStyle(k).display !== 'none', text: k.textContent.replace(/\s+/g, '') }; });
await desk.close();

// ---------- desktop, first visit: cloud ring, water ring, banners ----------
const fresh = await open({ viewport: { width: 1280, height: 720 } }, null);
const cloudRing = await fresh.evaluate(() => {
  const g = window.__game, S = g.S, c = document.getElementById('coach');
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.3;
  for (let i = 0; i < 600; i++) {
    S.invuln = 1e9; g.step(1 / 60);
    if (!c.classList.contains('hidden') && c.dataset.topic === 'cloud') return { label: document.getElementById('coachLabel').textContent, cap: document.getElementById('coachCap').textContent, frame: i };
  }
  return null;
});
await fresh.waitForTimeout(200);
await fresh.screenshot({ path: resolve('shots', 'rev11-ring-cloud.png') });
const cloudDone = await fresh.evaluate(() => {
  const g = window.__game, S = g.S, c = document.getElementById('coach');
  g.world.cloudAt = () => 1;
  for (let i = 0; i < 3; i++) { S.invuln = 1e9; g.step(1 / 60); }
  return { inCloud: S.inCloud, ringIsCloud: !c.classList.contains('hidden') && c.dataset.topic === 'cloud', stored: localStorage.getItem('zhuipu-coach-v1') };
});
await fresh.waitForTimeout(1700);                                  // let the 穿云 toast fade so the water shot shows the ring alone
const water = await fresh.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune, c = document.getElementById('coach'), toast = document.getElementById('toast');
  g.world.cloudAt = () => 0;
  for (let i = 0; i < 40; i++) { S.invuln = 1e9; g.step(1 / 60); }
  S.lx = 0; S.y = 30; S.vy = 0; S.ty = 30; S.mx = 0; S.my = -0.6;
  let ring = null;
  for (let i = 0; i < 240 && !ring; i++) {
    S.invuln = 1e9; g.step(1 / 60);
    if (!c.classList.contains('hidden') && c.dataset.topic === 'water') ring = { label: document.getElementById('coachLabel').textContent, cap: document.getElementById('coachCap').textContent, frame: i };
  }
  return { ring, overWater: g.terrainH(g.pathX(S.z) + S.lx, S.z) < -4.0, y: S.y };
});
await fresh.waitForTimeout(200);
await fresh.screenshot({ path: resolve('shots', 'rev11-ring-water.png') });
const waterFirst = await fresh.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune, c = document.getElementById('coach'), toast = document.getElementById('toast');
  toast.textContent = ''; toast.classList.remove('show');
  S.y = T.WATER_ENTER_Y - 0.2; S.vy = 0;
  g.step(1 / 60);
  const first = { waterMode: S.waterMode, toast: toast.textContent, lock: +g.coach.lock.toFixed(2), topic: c.dataset.topic, cap: document.getElementById('coachCap').textContent };
  for (let i = 0; i < 260; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const afterLock = { ringIsWater: !c.classList.contains('hidden') && c.dataset.topic === 'water', stored: localStorage.getItem('zhuipu-coach-v1') };
  S.y = 40; S.vy = 0; g.step(1 / 60);
  const left = S.waterMode;
  toast.textContent = '';
  S.y = T.WATER_ENTER_Y - 0.2; S.vy = 0; g.step(1 / 60);
  return { first, afterLock, left, second: { waterMode: S.waterMode, toast: toast.textContent } };
});
const toasts = await fresh.evaluate(() => {
  const g = window.__game, S = g.S, toast = document.getElementById('toast'), out = {};
  S.y = 60; S.vy = 0; g.step(1 / 60);
  const origCollect = g.world.collect;
  g.world.collect = (h, pz, onOrb, onGate) => onGate({ x: 0, y: 0, z: 0 });
  g.step(1 / 60); out.gate = toast.textContent;
  g.world.collect = origCollect;
  S.wind = 3; g.addWind(1.0); out.gear = toast.textContent;
  g.world.cloudAt = () => 1; g.step(1 / 60); out.cloud = toast.textContent;
  g.world.cloudAt = () => 0; for (let i = 0; i < 30; i++) { S.invuln = 1e9; g.step(1 / 60); }
  S.invuln = 0; S.waterMode = false; S.casual = false; S.lives = 3;
  g.crash(); out.crash = toast.textContent;
  S.invuln = 0; S.cd = 5; g.tryRewind(); out.rewindCd = toast.textContent;
  S.cd = 0; S.hist.length = 0; g.tryRewind(); out.rewindEmpty = toast.textContent;
  for (let i = 0; i < 30; i++) { S.invuln = 1e9; g.step(1 / 60); }
  S.cd = 0; g.tryRewind(); out.rewind = toast.textContent;
  return out;
});
await fresh.close();

// ---------- desktop: weather of a parked run ----------
const wp = await open({ viewport: { width: 1280, height: 720 } }, { cloud: 1, water: 1, high: 1, mouse: 1 });
const weather = await wp.evaluate(() => {
  const g = window.__game, S = g.S, G = g.G;
  const col = (v) => v.toArray().map((x) => x.toFixed(4)).join(',');   // palette colours are Vector3 in the shader uniforms
  const sky = () => ({ stage: document.getElementById('timeName').textContent, top: col(G.uSkyTop.value), light: col(G.uLight.value), ink: col(G.uInk.value) });
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.3;
  g.teleport(7400);
  for (let i = 0; i < 20; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const parked = sky();
  g.pause(); g.home();
  const snapZ = S.snap.z;
  for (let i = 0; i < 5400; i++) g.step(1 / 60);          // 90 s of title attract flight
  const during = sky(), duringZ = S.z;
  g.start();                                              // 继续飞行
  for (let i = 0; i < 10; i++) { S.invuln = 1e9; g.step(1 / 60); }
  return { parked, during, after: sky(), flew: Math.round(snapZ - duringZ), parkedIndex: Math.floor(-snapZ / 2600) % 4, attractIndex: Math.floor(-duringZ / 2600) % 4, resumedAtSnap: Math.abs(S.z - snapZ) < 60, mode: S.mode };
});
await wp.close();

// ---------- phone landscape: high-altitude ring, no mouse boost ----------
const phone = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, { cloud: 1, water: 1, mouse: 1 }, '&touch=1');
const mobileNear = await phone.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune, c = document.getElementById('coach'), toast = document.getElementById('toast');
  const keysHidden = getComputedStyle(document.querySelector('.keys')).display === 'none';
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.9;
  for (let i = 0; i < 30; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const top = S.spireTop, hi = top + T.AUTO_CLEARANCE + 3;
  S.y = top + T.AUTO_CLEARANCE - 8; S.vy = 0; S.ty = S.y; g.step(1 / 60);
  const near = { hidden: c.classList.contains('hidden'), topic: c.dataset.topic, label: document.getElementById('coachLabel').textContent, cap: document.getElementById('coachCap').textContent };
  S.mode = 'paused';                                   // hold this frame for the screenshot (the pause panel is not shown)
  return { keysHidden, touch: g.isTouch(), top, near };
});
await phone.waitForTimeout(250);
await phone.screenshot({ path: resolve('shots', 'rev11-ring-high-phone.png') });
const mobile = await phone.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune, toast = document.getElementById('toast');
  S.mode = 'playing';
  const top = S.spireTop, hi = top + T.AUTO_CLEARANCE + 3;
  toast.textContent = '';
  S.y = hi; S.vy = 0; S.ty = hi; S.wind = 3; g.step(1 / 60);
  const first = { autoBoost: S.autoBoost, toast: toast.textContent, lock: +g.coach.lock.toFixed(2) };
  for (let i = 0; i < 200; i++) { S.invuln = 1e9; S.y = hi; g.step(1 / 60); }
  const top2 = S.spireTop;
  S.y = top2 + T.AUTO_CLEARANCE - T.AUTO_HYST - 6; S.vy = 0; g.step(1 / 60);
  const dropped = S.autoBoost;
  toast.textContent = '';
  S.y = top2 + T.AUTO_CLEARANCE + 3; S.vy = 0; S.wind = 3; g.step(1 / 60);
  return { first, dropped, second: { autoBoost: S.autoBoost, toast: toast.textContent } };
});
await phone.touchscreen.tap(420, 200);
const touchDown = await phone.evaluate(() => window.__game.S.mouseDown);
await phone.screenshot({ path: resolve('shots', 'rev11-phone-second-boost.png') });
await phone.context().close();
await browser.close();

// ---------- Safari engine (Playwright WebKit) ----------
const wk = await webkit.launch({ headless: true });
const wkErrors = [];
async function wkOpen(opts, init, collect = true) {
  const ctx = await wk.newContext(opts);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { if (collect) wkErrors.push(e.message); });
  page.on('console', (m) => { if (collect && m.type() === 'error') wkErrors.push(m.text()); });
  await page.goto(base, { waitUntil: 'load', timeout: 180000 });
  await page.waitForTimeout(2600);
  return { ctx, page };
}
const run = () => {
  const g = window.__game;
  if (!g) return { hasGame: false };
  const r = document.getElementById('c').getBoundingClientRect(), boot = document.getElementById('boot');
  g.start();
  const z0 = g.S.z;
  for (let i = 0; i < 120; i++) g.step(1 / 60);
  return {
    hasGame: true, mode: g.S.mode, moved: Math.round(Math.abs(g.S.z - z0)), canvas: [Math.round(r.width), Math.round(r.height)], inner: [innerWidth, innerHeight],
    touch: g.isTouch(), bootGone: !boot || boot.classList.contains('gone'), fatal: !!document.getElementById('fatal'),
    keysHidden: getComputedStyle(document.querySelector('.keys')).display === 'none',
  };
};
const wd = await wkOpen({ viewport: { width: 1280, height: 720 } });
const wkDesk = await wd.page.evaluate(run);
await wd.page.screenshot({ path: resolve('shots', 'rev11-webkit-desktop.png') });
await wd.ctx.close();
const wph = await wkOpen({ ...devices['iPhone 13'] });
await wph.page.waitForFunction(() => { const b = document.getElementById('boot'); return !b || b.classList.contains('gone'); }, null, { timeout: 90000 }).catch(() => {});
const wkPhone = await wph.page.evaluate(run);
await wph.page.screenshot({ path: resolve('shots', 'rev11-webkit-iphone.png') });
await wph.ctx.close();
const wng = await wkOpen({ viewport: { width: 1024, height: 640 } }, () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) { return type === 'webgl2' ? null : orig.call(this, type, ...a); };
}, false);
const wkNoGl = await wng.page.evaluate(() => ({ fatal: (document.getElementById('fatal') || {}).textContent || '', titleHidden: document.getElementById('title').classList.contains('hidden'), hasGame: !!window.__game }));
await wng.page.screenshot({ path: resolve('shots', 'rev11-webkit-no-webgl2.png') });
await wng.ctx.close();
let wkNoJs = { text: '' };
try {
  const wnj = await wkOpen({ viewport: { width: 1024, height: 640 }, javaScriptEnabled: false }, null, false);
  wkNoJs = { text: await wnj.page.evaluate(() => document.body.innerText) };
  await wnj.page.screenshot({ path: resolve('shots', 'rev11-webkit-no-js.png') });
  await wnj.ctx.close();
} catch (e) { wkNoJs = { text: '', error: String(e.message).slice(0, 200) }; }
await wk.close();

// ---------- static: no "·" in the built page or the Android guide ----------
const html = readFileSync(resolve('dist/index.html'), 'utf8');
const overlay = readFileSync(resolve('../packaging/android/app/src/main/assets/www/android-overlay.js'), 'utf8');
const dots = { html: (html.match(/·/g) || []).length, htmlEscaped: (html.match(/\\u00b7|\\xB7/gi) || []).length, overlay: (overlay.match(/·/g) || []).length };

const res = { orb, ring0, before, held, released, keysHelp, cloudRing, cloudDone, water, waterFirst, toasts, weather, mobile, touchDown, wkDesk, wkPhone, wkNoGl, wkNoJs, wkErrors, dots, errors };
console.log(JSON.stringify(res, null, 1));
const same = (a, b) => a.stage === b.stage && a.top === b.top && a.light === b.light && a.ink === b.ink;
const near = (a, b) => ['top', 'light', 'ink'].every((k) => a[k].split(',').every((v, i) => Math.abs(v - b[k].split(',')[i]) < 0.02));
const checks = {
  orbPickupLarger: orb.P.x === 12 && orb.P.y === 10 && orb.P.z === 9 && orb.lateral10 === 1 && orb.up8_5 === 1 && orb.lateral13_5 === 0 && orb.up11 === 0,
  orbPickupSwept: orb.sweptPast === 1 && orb.behind20 === 0,
  mouseBoostWorks: before.down === false && held.down === true && held.wind < before.wind - 0.08 && held.speed > before.speed + 8 && released.down === false && released.speed < held.speed,
  mouseRingTaught: ring0.hidden === false && ring0.topic === 'mouse' && ring0.label === '按住左键' && ring0.tf.includes('520') && held.ringHidden === true && (held.stored || '').includes('mouse'),
  desktopHelpMentionsMouse: keysHelp.shown && keysHelp.text.includes('鼠标左键'),
  cloudRingShows: !!cloudRing && cloudRing.label === '穿云' && cloudDone.inCloud === true && cloudDone.ringIsCloud === false && (cloudDone.stored || '').includes('cloud'),
  waterRingShows: !!water.ring && water.ring.label === '戏水' && water.overWater === true,
  waterFirstTimeIsRingNotBanner: waterFirst.first.waterMode === true && waterFirst.first.toast === '' && waterFirst.first.lock > 3 && waterFirst.first.topic === 'water' && waterFirst.afterLock.ringIsWater === false && (waterFirst.afterLock.stored || '').includes('water'),
  waterBannerAfterTutorial: waterFirst.left === false && waterFirst.second.waterMode === true && waterFirst.second.toast === '踏浪无伤',
  bannersHaveNoDot: Object.values(toasts).every((t) => t && !t.includes('·')) && dots.html === 0 && dots.htmlEscaped === 0 && dots.overlay === 0,
  bannerTexts: toasts.gate === '借风疾行' && toasts.gear === '风息渐盛，已入四档' && toasts.crash === '撞上了！尚余二命，按 Q 回溯' && toasts.rewind === '空间环动，回溯五秒',
  weatherHeldWhileParked: same(weather.parked, weather.during) && weather.after.stage === weather.parked.stage && near(weather.after, weather.parked) && weather.attractIndex !== weather.parkedIndex && weather.flew > 2000 && weather.resumedAtSnap,
  mobileHighRing: mobileNear.keysHidden === true && mobileNear.touch === true && mobileNear.near.hidden === false && mobileNear.near.topic === 'high' && mobileNear.near.label === '凌空',
  mobileFirstBoostIsRingNotBanner: mobile.first.autoBoost === true && mobile.first.toast === '' && mobile.first.lock > 2 && mobile.dropped === false && mobile.second.autoBoost === true && mobile.second.toast === '凌虚御风' && touchDown === false,
  webkitRunsDesktop: wkDesk.hasGame && wkDesk.mode === 'playing' && wkDesk.moved > 50 && !wkDesk.fatal && wkDesk.keysHidden === false,
  webkitRunsIphone: wkPhone.hasGame && wkPhone.mode === 'playing' && wkPhone.moved > 50 && wkPhone.touch === true && wkPhone.bootGone === true && wkPhone.keysHidden === true,
  webkitNoWebgl2Message: !wkNoGl.hasGame && wkNoGl.titleHidden === true && wkNoGl.fatal.includes('WebGL2'),
  webkitNoJsMessage: wkNoJs.text.includes('JavaScript'),
  noPageErrors: errors.length === 0 && wkErrors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
