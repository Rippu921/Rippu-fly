// Raccoon regression for the 2026-12-20 mobile UI / title-behaviour fixes:
//  - title, pause and over panels fit phone-landscape viewports without scrolling, the start button is visible
//    without scrolling, panels do not scroll (overflow hidden, touch-action none), HUD rows do not collide
//  - the scene renders on the title straight away (attract flight, no click needed)
//  - pause -> home: the title keeps flying with the head-on camera and the run is parked; 继续飞行 restores it
//    (position and score data) and the water / wind bed follows the flight again
//  - death: no black screen, the result panel sits on the head-on flight
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({
  executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const errors = [];

function measure({ id, btnId }) {
  const p = document.getElementById(id), b = document.getElementById(btnId);
  const pr = p.getBoundingClientRect(), br = b.getBoundingClientRect(), cs = getComputedStyle(p);
  return {
    panelScroll: p.scrollHeight - p.clientHeight,
    btnVisible: br.top >= Math.max(0, pr.top) && br.bottom <= Math.min(innerHeight, pr.bottom),
    overflowY: cs.overflowY, touchAction: cs.touchAction,
  };
}
const scene = () => {
  const g = window.__game, c = g.camera.position;
  return { z: g.S.z, cameraFinite: [c.x, c.y, c.z, g.camera.quaternion.w].every(Number.isFinite) };
};

// ---------- 1) layout on phone-landscape and reference viewports; the title scene must be alive ----------
const sizes = [[844, 390], [800, 360], [915, 412], [667, 375], [740, 360], [390, 844], [1024, 600], [1280, 720]];
const layout = [];
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', (e) => { errors.push(`${w}x${h}: ${e.message}`); console.log('[pageerror]', e.message); });
  await page.goto(base);
  await page.waitForTimeout(1200);
  const title = await page.evaluate(measure, { id: 'title', btnId: 'btnStart' });
  const s0 = await page.evaluate(scene);
  await page.waitForTimeout(600);
  const s1 = await page.evaluate(scene);
  if (w === 844) await page.screenshot({ path: resolve('shots', 'rev8-title-phone-landscape.png') });
  await page.evaluate(() => window.__game.start());
  await page.waitForTimeout(300);
  const hud = await page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const tl = r('#hud .tl'), tr = r('#hud .tr'), bl = r('#hud .bl'), sk = r('#btnSkill');
    const hit = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    return { topOverlap: hit(tl, tr), bottomOverlap: hit(bl, sk) };
  });
  await page.evaluate(() => window.__game.pause());
  await page.waitForTimeout(150);
  const pause = await page.evaluate(measure, { id: 'pause', btnId: 'btnResume' });
  await page.evaluate(() => { const g = window.__game; g.home(); g.gameOver(); });
  await page.waitForTimeout(150);
  const over = await page.evaluate(measure, { id: 'over', btnId: 'btnAgain' });
  layout.push({ size: `${w}x${h}`, title, hud, pause, over, scene: { cameraFinite: s0.cameraFinite && s1.cameraFinite, moves: s1.z < s0.z - 1 } });
  await ctx.close();
}

// ---------- 2) pause -> home (title keeps flying, run parked) -> 继续飞行 (restored); then death ----------
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.setDefaultNavigationTimeout(60000);
page.on('pageerror', (e) => { errors.push(`pause-home: ${e.message}`); console.log('[pageerror]', e.message); });
await page.goto(base);
await page.waitForTimeout(1200);
const snap = () => page.evaluate(() => {
  const g = window.__game, S = g.S, cam = g.camera;
  cam.updateMatrixWorld();
  const ahead = cam.position.clone().sub(g.dragon.spine[0]).dot(g.dragon.fwd);   // > 0: head-on view; < 0: chase view
  return {
    mode: S.mode, canContinue: S.canContinue, parked: !!S.snap, btn: document.getElementById('btnStart').textContent,
    overShown: !document.getElementById('over').classList.contains('hidden'),
    z: +S.z.toFixed(3), y: +S.y.toFixed(3), t: +S.t.toFixed(4),
    cameraFinite: [cam.position.x, cam.position.y, cam.position.z, cam.quaternion.w].every(Number.isFinite),
    cameraAheadOfDragon: +ahead.toFixed(1),
    windGain: g.sfx.windG ? +g.sfx.windG.gain.value.toFixed(5) : null, windMul: g.sfx.windMul,
    lives: S.lives, orbs: S.orbs, gates: S.gates, dist: +S.dist.toFixed(2), bonus: S.bonus, wind: +S.wind.toFixed(3),
  };
});
await page.click('#btnStart');
await page.evaluate(() => {
  const g = window.__game, S = g.S;
  for (let i = 0; i < 150; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.3; g.step(1 / 60); }
  S.dist = 321; S.bonus = 77; S.lives = 2; S.orbs = 4; S.gates = 1; S.wind = 2.37; S.cd = 5;
});
await page.waitForTimeout(1200);
const playing = await snap();
await page.evaluate(() => window.__game.pause());
await page.waitForTimeout(1200);
const paused = await snap();
await page.evaluate(() => window.__game.home());
await page.waitForTimeout(300);
const parked = await page.evaluate(() => { const s = window.__game.S.snap; return s ? { z: s.z, y: s.y, lives: s.lives, dist: s.dist, bonus: s.bonus } : null; });
await page.waitForTimeout(1500);
const home1 = await snap();
await page.waitForTimeout(1500);
const home2 = await snap();
await page.screenshot({ path: resolve('shots', 'rev8-home-after-pause.png') });
await page.click('#btnStart');                       // 继续飞行
await page.waitForTimeout(900);
const resumed = await snap();
await page.evaluate(() => { const g = window.__game, S = g.S; for (let i = 0; i < 4 && S.mode === 'playing'; i++) { S.invuln = 0; S.rewind = null; S.waterMode = false; g.crash(); } });
await page.waitForTimeout(200);
const dead1 = await snap();
await page.waitForTimeout(2600);
const dead2 = await snap();
await page.screenshot({ path: resolve('shots', 'rev8-over-head-view.png') });
await ctx.close();

const near = (a, b, tol) => Math.abs(a - b) <= tol;
const res = { layout, playing, paused, parked, home1, home2, resumed, dead1, dead2, errors };
console.log(JSON.stringify(res, null, 2));
const checks = {
  titleFitsWithoutScrolling: layout.every((r) => r.title.panelScroll <= 0 && r.title.btnVisible),
  panelsDoNotScroll: layout.every((r) => r.title.overflowY === 'hidden' && r.title.touchAction === 'none'),
  pauseAndOverFit: layout.every((r) => r.pause.btnVisible && r.over.btnVisible && r.pause.panelScroll <= 0 && r.over.panelScroll <= 0),
  hudRowsDoNotCollide: layout.every((r) => !r.hud.topOverlap && !r.hud.bottomOverlap),
  titleSceneRendersAndFlies: layout.every((r) => r.scene.cameraFinite && r.scene.moves),
  homeFliesOnInHeadView: home2.mode === 'title' && home2.cameraFinite && home2.cameraAheadOfDragon > 5 && home2.z < home1.z - 5 && home2.t > home1.t,
  homeBedFollowsFlight: home1.windMul === 1 && Math.abs(home2.windGain / playing.windGain - 1) < 0.35,
  homeShowsContinue: home1.btn === '继续飞行' && home1.canContinue === true && !!parked,
  resumeRestoresSavedRun: resumed.mode === 'playing' && resumed.parked === false && !!parked && Math.abs(resumed.z - parked.z) < 120 && resumed.lives === 2 && resumed.orbs === 4 && resumed.gates === 1 && resumed.bonus === 77 && resumed.dist >= 321 && resumed.dist < 441 && near(resumed.wind, 2.37, 0.1) && resumed.windMul === 1,
  deathShowsHeadViewNotBlack: dead2.mode === 'over' && dead2.overShown && dead2.cameraFinite && dead2.cameraAheadOfDragon > 5 && dead2.z < dead1.z - 10,
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
