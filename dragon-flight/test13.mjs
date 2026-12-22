// Round 8: "暂停 → 回到标题" parks the run in a snapshot and lets the title fly on in attract mode with the
// head-on camera; 继续飞行 restores the parked run (position, weather, wind, lives, score, cooldown, history),
// so scoring continues from the saved data. Only losing all three lives ends a run; starting after death
// resets. Q-revival also restores the live-run/continue state. The scene must render on the title and after death.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)); } });
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(1600);
mkdirSync(resolve('shots'), { recursive: true });
const ev = (fn, arg) => page.evaluate(fn, arg);
const snap = () => ev(() => {
  const g = window.__game, S = g.S, cam = g.camera;
  cam.updateMatrixWorld();
  const p = cam.position;
  const s = S.snap;
  return {
    mode: S.mode, canContinue: S.canContinue, btn: document.getElementById('btnStart').textContent.trim(),
    titleShown: !document.getElementById('title').classList.contains('hidden'),
    pauseShown: !document.getElementById('pause').classList.contains('hidden'),
    overShown: !document.getElementById('over').classList.contains('hidden'),
    hudShown: !document.getElementById('hud').classList.contains('hidden'),
    z: +S.z.toFixed(2), y: +S.y.toFixed(2), lx: +S.lx.toFixed(2), t: +S.t.toFixed(2),
    lives: S.lives, orbs: S.orbs, gates: S.gates, dist: +S.dist.toFixed(2), bonus: S.bonus, wind: +S.wind.toFixed(3), cd: +S.cd.toFixed(2),
    score: Math.floor(S.dist) + S.bonus, histLen: S.hist.length, time: document.getElementById('timeName').textContent,
    dragonVisible: g.dragon.root.visible, waterMode: S.waterMode,
    cameraFinite: [p.x, p.y, p.z, cam.quaternion.x, cam.quaternion.w].every(Number.isFinite),
    camAhead: +p.clone().sub(g.dragon.spine[0]).dot(g.dragon.fwd).toFixed(1),   // > 0: head-on view; < 0: chase view
    parked: s ? { z: +s.z.toFixed(2), y: +s.y.toFixed(2), lx: +s.lx.toFixed(2), lives: s.lives, orbs: s.orbs, gates: s.gates, dist: +s.dist.toFixed(2), bonus: s.bonus, wind: +s.wind.toFixed(3), cd: +s.cd.toFixed(2), histLen: s.hist.length } : null,
  };
});
const out = {};

// ---- initial title: scene renders and the attract flight runs (no click needed) ----
out.initial = await snap();
await page.waitForTimeout(700);
out.initialLater = await snap();

// Start a real run, fly to a night stretch, hurt once and set distinctive data.
await page.click('#btnStart');
await page.waitForTimeout(500);
await ev(() => {
  const g = window.__game, S = g.S;
  g.world.collect = () => {}; g.world.cloudAt = () => 0;
  g.teleport(7800); S.invuln = 1e9; S.mouseT = -1e9; S.casual = false;
});
await page.waitForTimeout(550);
out.nightBefore = await snap();
await ev(() => {
  const g = window.__game, S = g.S;
  S.invuln = 0; S.rewind = null; S.waterMode = false; S.knock = 0;
  g.crash();                                   // lives 3 -> 2
  S.invuln = 1e9; S.blink = 0; S.flash = 0; S.shake = 0; S.knock = 0; S.speed = 46;
  S.orbs = 4; S.gates = 1; S.dist = 321; S.bonus = 77; S.wind = 2.37; S.cd = 5.0;
  S.y = 111; S.lx = 7; S.tx = 7; S.ty = 111; S.boost = 0; S.mouseT = -1e9;
  g.pause();
  document.getElementById('btnQuit').click();  // pause -> 回到标题 (run parked, title keeps flying)
});
out.atTitle = await snap();
await page.screenshot({ path: resolve('shots', 'continue-title.png') });
await page.waitForTimeout(2400);
out.afterTitleWait = await snap();

// 继续飞行: back to the parked run, scoring continues from the saved data
await ev(() => document.getElementById('btnStart').click());
await page.waitForTimeout(380);
out.resumed = await snap();

// Lose all remaining lives (2 -> 0); game over keeps data until the next run starts.
await ev(() => { const g = window.__game, S = g.S; S.invuln = 0; S.rewind = null; S.waterMode = false; S.casual = false; for (let i = 0; i < 4 && S.mode === 'playing'; i++) { S.invuln = 0; g.crash(); } });
await page.waitForTimeout(100);
out.dead = await snap();
out.dead.rewindShown = await ev(() => !document.getElementById('btnRewind').classList.contains('hidden'));
// death: no black screen -> the scene keeps flying with the head-on camera behind the result panel
await page.waitForTimeout(2600);
out.deadLater = await snap();
await page.screenshot({ path: resolve('shots', 'over-head-view.png') });
await ev(() => document.getElementById('btnHome').click());   // over -> title: dead run, button must say 开始飞行
await page.waitForTimeout(450);
out.deadTitle = await snap();
await ev(() => document.getElementById('btnStart').click());  // start after death -> fresh reset
await page.waitForTimeout(450);
out.freshAfterDeath = await snap();

// Q revival from game over restores a live run and the 继续飞行 path.
await ev(() => { window.__game.S.invuln = 1e9; window.__game.S.cd = 0; });
await page.waitForTimeout(750);
await ev(() => { const g = window.__game, S = g.S; S.casual = false; S.rewind = null; S.waterMode = false; for (let i = 0; i < 4 && S.mode === 'playing'; i++) { S.invuln = 0; g.crash(); } });
await page.waitForTimeout(100);
out.deadForRevive = await snap();
out.reviveButtonShown = await ev(() => !document.getElementById('btnRewind').classList.contains('hidden'));
await ev(() => document.getElementById('btnRewind').click());
await page.waitForFunction(() => { const g = window.__game, S = g.S; return S.mode === 'playing' && !S.rewind && S.lives > 0 && g.dragon.root.visible; }, null, { timeout: 15000 });
await page.waitForTimeout(250);
out.revived = await snap();
if (out.revived.mode === 'playing') {
  await ev(() => { window.__game.S.invuln = 1e9; window.__game.pause(); document.getElementById('btnQuit').click(); });
  await page.waitForTimeout(200);
  out.revivedTitle = await snap();
  await ev(() => document.getElementById('btnStart').click());
  await page.waitForTimeout(300);
  out.revivedResumed = await snap();
} else { out.revivedTitle = null; out.revivedResumed = null; }

out.errors = errors;
console.log(JSON.stringify(out, null, 2));
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const p = out.atTitle.parked;
const checks = {
  initialStart: out.initial.mode === 'title' && out.initial.canContinue === false && out.initial.btn === '开始飞行' && out.initial.titleShown,
  initialTitleRendersAndFlies: out.initial.cameraFinite && out.initialLater.cameraFinite && out.initialLater.z < out.initial.z - 5 && out.initialLater.t > out.initial.t,
  nightStretch: out.nightBefore.time === '月夜' && out.nightBefore.mode === 'playing',
  homeShowsContinue: out.atTitle.mode === 'title' && out.atTitle.canContinue === true && out.atTitle.btn === '继续飞行' && out.atTitle.titleShown && !out.atTitle.pauseShown && !out.atTitle.hudShown && !!p,
  titleFliesOnInHeadView: out.afterTitleWait.mode === 'title' && out.afterTitleWait.cameraFinite && out.afterTitleWait.z < out.atTitle.z - 20 && out.afterTitleWait.t > out.atTitle.t && out.afterTitleWait.camAhead > 0,
  titleParksRun: !!p && p.lives === 2 && p.orbs === 4 && p.gates === 1 && p.dist === 321 && p.bonus === 77 && p.wind === 2.37 && p.cd === 5 && p.y === 111 && p.lx === 7 && p.histLen > 1 && p.z < -7000,
  resumeRestoresPosition: out.resumed.mode === 'playing' && !out.resumed.titleShown && out.resumed.hudShown && !!p && near(out.resumed.z, p.z, 60) && near(out.resumed.y, 111, 25) && near(out.resumed.lx, 7, 12) && out.resumed.time === '月夜' && out.resumed.cameraFinite,
  resumeKeepsData: out.resumed.lives === 2 && out.resumed.orbs === 4 && out.resumed.gates === 1 && out.resumed.bonus === 77 && near(out.resumed.wind, 2.37, 0.08) && out.resumed.cd > 4 && out.resumed.dist >= 321 && out.resumed.dist < 360 && out.resumed.score >= 398 && !!p && out.resumed.histLen >= p.histLen && out.resumed.canContinue === true && out.resumed.parked === null,
  deathKeepsDataUntilRestart: out.dead.mode === 'over' && out.dead.lives === 0 && out.dead.canContinue === false && out.dead.overShown && !out.dead.hudShown && out.dead.dist >= out.resumed.dist,
  deathShowsHeadViewNotBlack: out.deadLater.mode === 'over' && out.deadLater.overShown && out.deadLater.cameraFinite && out.deadLater.camAhead > 0 && out.deadLater.z < out.dead.z - 10,
  deadTitleOffersNewRun: out.deadTitle.mode === 'title' && out.deadTitle.canContinue === false && out.deadTitle.btn === '开始飞行' && out.deadTitle.titleShown && out.deadTitle.parked === null,
  deathThenStartResets: out.freshAfterDeath.mode === 'playing' && out.freshAfterDeath.lives === 3 && out.freshAfterDeath.orbs === 0 && out.freshAfterDeath.gates === 0 && out.freshAfterDeath.bonus === 0 && out.freshAfterDeath.dist < 40 && out.freshAfterDeath.z > -60 && out.freshAfterDeath.wind > 2.95 && out.freshAfterDeath.wind < 3.2 && out.freshAfterDeath.canContinue === true && !out.freshAfterDeath.titleShown,
  rewindRevivesRun: out.deadForRevive.mode === 'over' && out.reviveButtonShown === true && out.revived.mode === 'playing' && out.revived.canContinue === true && out.revived.lives > 0,
  revivedRunCanContinue: !!out.revivedTitle && out.revivedTitle.mode === 'title' && out.revivedTitle.canContinue === true && out.revivedTitle.btn === '继续飞行' && !!out.revivedResumed && out.revivedResumed.mode === 'playing' && out.revivedResumed.parked === null,
  noErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
