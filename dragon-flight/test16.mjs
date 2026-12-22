// Raccoon regression for round 10 (2026-12-20):
//  - every orb picked up fills the wind bar (WIND_ORB); the cloud wind rate is raised (WIND_CLOUD)
//  - the title subtitle line is gone
//  - touch devices get a black boot curtain that hands over with a frosted-glass transition; desktop gets none
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const errors = [];

// ---------- desktop: values, subtitle, no boot curtain ----------
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultNavigationTimeout(60000);
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto(base);
await page.waitForTimeout(1500);
const desk = await page.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune;
  g.start();
  const origCollect = g.world.collect, origCloud = g.world.cloudAt;
  // one orb pickup: call the collect callback's orb branch, nothing else
  g.world.collect = (head, prevZ, onOrb) => { onOrb({ x: 0, y: 0, z: S.z }); };
  g.world.cloudAt = () => 0;
  S.wind = 1.0; S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.3;
  const orbsBefore = S.orbs, windBefore = S.wind;
  g.step(1 / 60);
  const orbGain = S.wind - windBefore - T.WIND_TIME / 60;      // take the passive trickle out
  const orbsDelta = S.orbs - orbsBefore;
  // one second inside a cloud, empty bar, no pickups
  g.world.collect = () => {};
  g.world.cloudAt = () => 1; S.wind = 0;
  for (let i = 0; i < 60; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.3; g.step(1 / 60); }
  const cloud1s = S.wind;
  g.world.collect = origCollect; g.world.cloudAt = origCloud;
  return {
    tune: { WIND_ORB: T.WIND_ORB, WIND_CLOUD: T.WIND_CLOUD, WIND_GATE: T.WIND_GATE, WIND_TIME: T.WIND_TIME },
    orbGain: +orbGain.toFixed(4), orbsDelta, cloud1s: +cloud1s.toFixed(3),
    subtitle: document.querySelector('#title .sub'), titleText: document.getElementById('title').textContent,
    boot: !!document.getElementById('boot'),
  };
});
await page.close();

// ---------- touch device: boot curtain -> frosted glass -> hidden ----------
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const mp = await ctx.newPage();
mp.setDefaultNavigationTimeout(60000);
mp.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await mp.goto(base);
const boot0 = await mp.evaluate(() => { const b = document.getElementById('boot'); return b ? { stage: b.dataset.stage || '', bg: getComputedStyle(b).backgroundColor, text: b.textContent } : null; });
let glass = 'timeout', gone = 'timeout', after = 'timeout';
try {
  await mp.waitForFunction(() => document.getElementById('boot')?.dataset.stage === 'glass', null, { timeout: 40000 });
  glass = await mp.evaluate(() => { const b = document.getElementById('boot'); const cs = getComputedStyle(b); return { bg: cs.backgroundColor, filter: cs.backdropFilter || cs.webkitBackdropFilter || 'none' }; });
  await mp.waitForTimeout(260);                                   // mid-transition: dark glass over the blurred live scene
  await mp.screenshot({ path: resolve('shots', 'rev10-boot-glass.png') });
} catch (e) { /* stays 'timeout' */ }
try {
  await mp.waitForFunction(() => document.getElementById('boot')?.dataset.stage === 'gone', null, { timeout: 15000 });
  gone = true;
  await mp.waitForTimeout(350);
  await mp.screenshot({ path: resolve('shots', 'rev10-boot-fade.png') });
  await mp.waitForTimeout(950);
  after = await mp.evaluate(() => getComputedStyle(document.getElementById('boot')).opacity);
} catch (e) { /* stays 'timeout' */ }
await ctx.close();

const res = { desk, boot0, glass, gone, after, errors };
console.log(JSON.stringify(res, null, 2));
const checks = {
  orbAddsWind: desk.tune.WIND_ORB === 0.05 && Math.abs(desk.orbGain - 0.05) < 0.004 && desk.orbsDelta === 1,
  cloudRateRaised: desk.tune.WIND_CLOUD === 0.24 && Math.abs(desk.cloud1s - (0.24 + desk.tune.WIND_TIME)) < 0.01,
  subtitleRemoved: desk.subtitle === null && !desk.titleText.includes('驾椎普'),
  desktopHasNoBootCurtain: desk.boot === false,
  touchBootCurtainBlack: !!boot0 && boot0.stage === '' && boot0.bg === 'rgb(0, 0, 0)' && boot0.text.includes('加载中'),
  bootGlassHandover: glass !== 'timeout' && gone === true,
  bootEndsHidden: after === '0',
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
