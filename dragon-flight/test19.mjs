// Raccoon regression for round 13 (2026-12-20):
//  - skimming splashes are bigger than the round-12 sizes (ripples x1.5, droplets x1.5 and thrown higher)
//  - a slow drift (after death) puts the hind legs back into the normal pose even when the random fin phase is on
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const errors = [];
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultNavigationTimeout(60000);
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.addInitScript(() => { try { localStorage.setItem('zhuipu-coach-v1', JSON.stringify({ water: 1, high: 1, cloud: 1, mouse: 1 })); } catch (e) { /* ignore */ } });
await page.goto(base);
await page.waitForTimeout(1300);

// ---------- skimming splashes ----------
const splash = await page.evaluate(() => {
  const g = window.__game, S = g.S, fx = g.waterFx;
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = -1;
  const r0 = fx.ripple.bind(fx), d0 = fx.drop.bind(fx);
  const m = { ringS0: 0, ringS1: 0, dropSize: 0, dropVy: 0, rings: 0, drops: 0 };
  fx.ripple = (x, z, s0, s1, life, a) => { m.rings++; m.ringS0 = Math.max(m.ringS0, s0); m.ringS1 = Math.max(m.ringS1, s1); return r0(x, z, s0, s1, life, a); };
  fx.drop = (x, y, z, vx, vy, vz, size, life) => { m.drops++; m.dropSize = Math.max(m.dropSize, size); m.dropVy = Math.max(m.dropVy, vy); return d0(x, y, z, vx, vy, vz, size, life); };
  for (let i = 0; i < 600 && !S.waterMode; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const entered = S.waterMode;
  Object.assign(m, { ringS0: 0, ringS1: 0, dropSize: 0, dropVy: 0, rings: 0, drops: 0 });   // only the skimming phase counts
  for (let i = 0; i < 180; i++) { S.invuln = 1e9; g.step(1 / 60); }
  fx.ripple = r0; fx.drop = d0;
  return { entered, still: S.waterMode, ...m };
});
await page.waitForTimeout(200);
await page.screenshot({ path: resolve('shots', 'rev13-splash.png') });

// ---------- slow drift after death: normal hind-leg pose ----------
const legs = await page.evaluate(() => {
  const g = window.__game, S = g.S, d = g.dragon;
  const f = d.legs.filter((l) => l.front), h = d.legs.filter((l) => !l.front);
  const fin = (a) => a.map((l) => +l.fin.toFixed(2));
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.6;
  d.stream.on = true; d.stream.left = 1e9; h.forEach((l) => { l.fin = 1; });   // the random fin phase stays "on"
  const hold = (n, my) => { for (let i = 0; i < n; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = my; g.step(1 / 60); } };
  hold(150, 0.6);
  const flying = { speed: +S.speed.toFixed(1), hind: fin(h), front: fin(f) };
  S.lives = 1; S.invuln = 0;
  g.crash();                                             // the last life: game over
  const mode = S.mode;
  hold(150, 0.6);
  const dead = { speed: +S.speed.toFixed(1), hind: fin(h), front: fin(f) };
  // side-rear camera on the body (the settle panel would hide the head, so it is hidden for this shot)
  document.getElementById('over').classList.add('hidden');
  Object.assign(S, { dbgForce: true, dbgA: Math.PI * 0.62, dbgRad: 34, dbgH: 7, dbgOff: 0 });
  hold(30, 0.6);
  return { flying, mode, dead, shot: { speed: +S.speed.toFixed(1), hind: fin(h), front: fin(f) } };
});
await page.waitForTimeout(200);
await page.screenshot({ path: resolve('shots', 'rev13-legs-over.png') });
await browser.close();

const res = { splash, legs, errors };
console.log(JSON.stringify(res, null, 1));
const all = (a, fn) => a.every(fn);
const checks = {
  splashBigger: splash.entered === true && splash.still === true && splash.ringS1 >= 8.5 && splash.ringS0 >= 2.3 && splash.dropSize >= 0.5 && splash.dropVy >= 15 && splash.rings > 10 && splash.drops > 60,
  finPoseWhileFlying: legs.flying.speed > 40 && all(legs.flying.hind, (v) => v > 0.9),
  normalPoseAfterDeath: legs.mode === 'over' && legs.dead.speed < 26 && all(legs.dead.hind, (v) => v < 0.1) && all(legs.dead.front, (v) => v < 0.05) && all(legs.shot.hind, (v) => v < 0.1),
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
