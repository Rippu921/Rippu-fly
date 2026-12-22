// DeepSeek regression for the 2026-12-19 evening revision:
// mobile auto-boost (no button, spire clearance, one-gear floor), water skimming
// (dive, invincibility, auto avoidance, splash FX), tail side-wind, no-low-cloud census,
// altitude water-sound volume, and overlay-removal smoke checks via screenshots.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const errors = [];
async function open(extra = '') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)); } });
  await page.goto(base + extra);
  await page.waitForTimeout(1500);
  return page;
}

const page = await open();
await page.click('#btnStart');
await page.waitForTimeout(400);

// ---- desktop: no auto boost, no boost button; water dive -> invincible auto-avoid skimming ----
const deskA = await page.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune, out = {};
  out.noBoostButton = !document.getElementById('btnBoost') && !document.querySelector('.boostbtn');
  out.isTouch = g.isTouch();
  out.tune = { auto: { clear: T.AUTO_CLEARANCE, floor: T.AUTO_FLOOR }, water: { surface: T.WATER_SURFACE_Y, enter: T.WATER_ENTER_Y, exit: T.WATER_EXIT_Y } };

  // desktop: high altitude must not auto-boost
  const oldTop = g.world.maxSpireTop; g.world.maxSpireTop = () => 100;
  S.invuln = 1e9; S.boost = 0; S.touch = false; S.wind = 3; S.speed = 44; S.y = 160; S.ty = 160; S.mouseT = -1e9; S.autoHigh = false; S.spireT = 0;
  for (let i = 0; i < 120; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.desktopHigh = { autoHigh: S.autoHigh, autoBoost: S.autoBoost, wind: +S.wind.toFixed(2), speed: +S.speed.toFixed(1), y: +S.y.toFixed(1) };

  // dive from start by aiming the mouse at the bottom of the screen
  g.teleport(0); S.invuln = 1e9; S.wind = 3; S.mouseT = 1e12; S.mx = 0; S.my = -1;
  let entry = -1;
  for (let i = 0; i < 210; i++) { S.invuln = 1e9; g.step(1 / 60); if (S.waterMode) { entry = i; break; } }
  out.entry = { frame: entry, water: S.waterMode, y: +S.y.toFixed(2), waterSound: +S.waterSound.toFixed(2), sfxWaterK: +g.sfx.waterK.toFixed(2), waterT: +S.water.toFixed(2) };

  // invincibility (call crash directly with invuln cleared)
  S.invuln = 0; const lives0 = S.lives; g.crash();
  out.crashInWater = { livesBefore: lives0, livesAfter: S.lives, blink: +S.blink.toFixed(2), unchanged: S.lives === lives0 };

  // 18 s of skimming: auto lane avoidance, no life loss, no collisions at margin 1.6
  let collides = 0, laneChanges = 0, lastLane = S.waterLane, waterFrames = 0, minY = 99, maxY = -99;
  for (let i = 0; i < 1080; i++) {
    S.invuln = 0; S.mouseT = 1e12; S.mx = 0; S.my = -1; g.step(1 / 60);
    if (S.waterMode) waterFrames++;
    if (S.waterLane !== lastLane) { laneChanges++; lastLane = S.waterLane; }
    const hx = g.pathX(S.z) + S.lx;
    if (g.world.collide(hx, S.y, S.z, 1.6)) collides++;
    minY = Math.min(minY, S.y); maxY = Math.max(maxY, S.y);
    if (S.mode !== 'playing') break;
  }
  out.autoAvoid = { seconds: 18, lives: S.lives, mode: S.mode, waterFrames, laneChanges, collides, minY: +minY.toFixed(2), maxY: +maxY.toFixed(2), lane: +S.waterLane.toFixed(1), z: +S.z.toFixed(0) };
  out.fx = { rings: g.waterFx.rings.filter((r) => r.life > 0).length, drops: g.waterFx.drops.filter((d) => d.life > 0).length, water: +S.water.toFixed(2), waterSound: +S.waterSound.toFixed(2) };
  return out;
});
await page.waitForTimeout(450);
await page.screenshot({ path: resolve('shots', 'rev3-water-auto.png') });

const deskB = await page.evaluate(() => {
  const g = window.__game, S = g.S, d = g.dragon, out = {};
  // pull up to leave the water
  S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 1;
  for (let i = 0; i < 180; i++) { S.invuln = 1e9; g.step(1 / 60); if (!S.waterMode && S.y > g.tune.WATER_EXIT_Y) break; }
  out.exit = { water: S.waterMode, y: +S.y.toFixed(1), ty: +S.ty.toFixed(1), waterSound: +S.waterSound.toFixed(2) };

  // tail side-wind over 20 s of level flight at mid altitude
  g.teleport(2600); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.1;
  let minCur = 9, maxCur = -9, flips = 0, lastSide = d.gust.side, maxAmp = 0, maxLift = 0, minAmp = 9, maxAmpLift = 0;
  for (let i = 0; i < 1200; i++) {
    S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.1; g.step(1 / 60);
    minCur = Math.min(minCur, d.gust.cur); maxCur = Math.max(maxCur, d.gust.cur);
    if (d.gust.side !== lastSide) { flips++; lastSide = d.gust.side; }
    maxAmp = Math.max(maxAmp, d.gust.amp); maxLift = Math.max(maxLift, d.gust.lift);
    if (d.gust.lift > 0.5) maxAmpLift = Math.max(maxAmpLift, d.gust.amp);
  }
  out.tailWind = { minCur: +minCur.toFixed(2), maxCur: +maxCur.toFixed(2), flips, maxAmp: +maxAmp.toFixed(2), maxLift: +maxLift.toFixed(2), maxAmpWhenLifted: +maxAmpLift.toFixed(2) };

  // deliberate climb: side-wind must strengthen when the tail is carried high
  g.teleport(2600); S.invuln = 1e9; S.mouseT = 1e12;
  let climbAmp = 0, climbLift = 0;
  for (let i = 0; i < 240; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.9; g.step(1 / 60); climbAmp = Math.max(climbAmp, d.gust.amp); climbLift = Math.max(climbLift, d.gust.lift); }
  out.tailLift = { maxAmp: +climbAmp.toFixed(2), maxLift: +climbLift.toFixed(2), y: +S.y.toFixed(1) };

  // cloud revert: only mid/high clouds exist, all original ink-layer material; the low layer is empty
  const masks = [], ys = [];
  for (const c of g.world.chunks) for (const o of c.clouds) { masks.push(o.mesh.layers.mask); ys.push(o.y); }
  out.clouds = { count: masks.length, masks: [...new Set(masks)], below120: ys.filter((y) => y < 120).length, minY: ys.length ? +Math.min(...ys).toFixed(1) : null, counts: g.world.chunks.map((c) => c.clouds.length) };
  return out;
});

// ---- water sound gain: 30% at altitude, 100% at the surface ----
// Park the loop (paused) so no per-frame sfx.wind() call overrides the manual ones below, and force windMul
// to 1 because the pause state alone would scale the bed by 0.3.
await page.evaluate(() => { const g = window.__game; g.home(); g.S.mode = 'paused'; });
await page.waitForTimeout(350);
const levels = await page.evaluate(() => {
  const g = window.__game, s = g.sfx, out = {};
  out.waterK = [52, 30, 10, -1.4].map((y) => +g.waterLevelAt(y).toFixed(3));
  out.monotonic = out.waterK.every((v, i, a) => i === 0 || v >= a[i - 1]);
  return out;
});
await page.evaluate(() => { const s = window.__game.sfx; s.windMul = 1; s.wind(0.5, 0); });
await page.waitForTimeout(1200);
const gainHigh = await page.evaluate(() => +window.__game.sfx.windG.gain.value.toFixed(4));
await page.evaluate(() => { const s = window.__game.sfx; s.windMul = 1; s.wind(0.5, 1); });
await page.waitForTimeout(1200);
const gainLow = await page.evaluate(() => +window.__game.sfx.windG.gain.value.toFixed(4));
const audio = { gainHigh, gainLow, ratio: +(gainLow / gainHigh).toFixed(2), ...levels };
await page.close();

// ---- touch mode: no button, auto boost above spire top + clearance, floor at one gear ----
const touch = await open('&touch=1');
const touchRes = await touch.evaluate(() => {
  const g = window.__game, S = g.S, T = g.tune, out = {};
  out.isTouch = g.isTouch();
  out.noBoostButton = !document.getElementById('btnBoost') && !document.querySelector('.boostbtn');
  g.start();
  const oldTop = g.world.maxSpireTop, oldCollect = g.world.collect, oldCloud = g.world.cloudAt;
  g.world.maxSpireTop = () => 100; g.world.collect = () => {}; g.world.cloudAt = () => 0;
  S.touch = false; S.boost = 0; S.invuln = 1e9; S.mouseT = -1e9;
  // below trigger (100 + 18): no auto boost, passive trickle continues
  S.y = 115; S.ty = 115; S.wind = 3; S.speed = 44; S.autoHigh = false; S.spireT = 0;
  for (let i = 0; i < 120; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.below = { autoHigh: S.autoHigh, autoBoost: S.autoBoost, wind: +S.wind.toFixed(2), speed: +S.speed.toFixed(1), y: +S.y.toFixed(1) };
  // above trigger: auto boosts and accelerates
  S.y = 124; S.ty = 124; S.wind = 3; S.speed = 44; S.autoHigh = false; S.spireT = 0;
  for (let i = 0; i < 75; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.above = { autoHigh: S.autoHigh, autoBoost: S.autoBoost, wind: +S.wind.toFixed(2), speed: +S.speed.toFixed(1), y: +S.y.toFixed(1) };
  // drain from 1.5 stops at exactly one gear and does not trickle back while still high
  S.wind = 1.5; S.speed = 44; S.autoHigh = true;
  for (let i = 0; i < 180; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const drained = { autoHigh: S.autoHigh, autoBoost: S.autoBoost, wind: +S.wind.toFixed(2), gear: Math.floor(S.wind), pips: [...document.getElementById('gears').children].filter((n) => n.classList.contains('on')).length };
  for (let i = 0; i < 120; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.floor = { ...drained, after2s: { autoHigh: S.autoHigh, autoBoost: S.autoBoost, wind: +S.wind.toFixed(2), gear: Math.floor(S.wind) } };
  // descend: auto stops and passive trickle resumes
  S.y = 80; S.ty = 80;
  for (let i = 0; i < 120; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.belowAgain = { autoHigh: S.autoHigh, autoBoost: S.autoBoost, wind: +S.wind.toFixed(2), speed: +S.speed.toFixed(1) };
  g.world.maxSpireTop = oldTop; g.world.collect = oldCollect; g.world.cloudAt = oldCloud;
  return out;
});
await touch.close();

// real coarse-pointer mobile context should also expose touchMode
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const mp = await ctx.newPage();
mp.setDefaultNavigationTimeout(60000);
await mp.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 }); await mp.waitForTimeout(1500);
const mobile = await mp.evaluate(() => ({ isTouch: window.__game.isTouch(), hasButton: !!document.getElementById('btnBoost'), width: innerWidth, scrollW: document.documentElement.scrollWidth }));
await ctx.close();

const res = { deskA, deskB, audio, touchRes, mobile, errors };
console.log(JSON.stringify(res, null, 2));
const checks = {
  noBoostButton: deskA.noBoostButton && touchRes.noBoostButton && !mobile.hasButton,
  desktopNoAuto: deskA.isTouch === false && deskA.desktopHigh.autoHigh === false && deskA.desktopHigh.autoBoost === false && deskA.desktopHigh.wind > 3,
  waterEntry: deskA.entry.water === true && deskA.entry.frame >= 0 && deskA.entry.y <= -0.4 && deskA.entry.y > -1.41 && Math.abs(deskA.entry.waterSound - 1) < 0.02 && deskA.autoAvoid.minY === -1.4,
  invincibleInWater: deskA.crashInWater.unchanged === true && deskA.crashInWater.blink === 0,
  autoAvoidSafe: deskA.autoAvoid.lives === 3 && deskA.autoAvoid.mode === 'playing' && deskA.autoAvoid.collides === 0 && deskA.autoAvoid.waterFrames > 1000,
  splashFxActive: deskA.fx.rings > 0 && deskA.fx.drops > 0 && deskA.fx.water > 0.5,
  exitsWater: deskB.exit.water === false && deskB.exit.y > 4.8,
  tailWindBothSides: deskB.tailWind.minCur < -0.3 && deskB.tailWind.maxCur > 0.3 && deskB.tailWind.flips >= 2,
  tailWindStrengthensOnLift: deskB.tailLift.maxLift > 0.5 && deskB.tailLift.maxAmp > 8,
  noLowClouds: deskB.clouds.count > 0 && deskB.clouds.masks.length === 1 && deskB.clouds.masks[0] === 1 && deskB.clouds.below120 === 0,
  waterSound30To100: audio.monotonic && audio.waterK[0] === 0 && audio.waterK[3] === 1 && audio.gainHigh > 0.02 && audio.gainHigh < 0.035 && audio.gainLow > 0.075 && audio.gainLow < 0.1 && audio.ratio > 3 && audio.ratio < 3.7,
  mobileAutoThreshold: touchRes.below.autoHigh === false && touchRes.below.autoBoost === false && touchRes.above.autoHigh === true && touchRes.above.autoBoost === true && touchRes.above.wind < 2.95,
  mobileAutoAccelerates: touchRes.above.speed > 58,
  mobileFloorOneGear: touchRes.floor.autoHigh === true && touchRes.floor.autoBoost === false && touchRes.floor.wind === 1 && touchRes.floor.gear === 1 && touchRes.floor.pips === 1 && touchRes.floor.after2s.wind === 1,
  mobileRearmsOnDescent: touchRes.belowAgain.autoHigh === false && touchRes.belowAgain.autoBoost === false && touchRes.belowAgain.wind > 1.0,
  touchDetectedOnPhone: mobile.isTouch === true && mobile.hasButton === false,
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
