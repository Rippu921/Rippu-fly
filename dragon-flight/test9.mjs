// DeepSeek regression for the 2026-12-19 revision:
// delayed tail wave, wind rules / zero latch / 3-gear start, Q full-body hide,
// mouth 30% closed, Shift-only front third pose, cloud and narrow-spire census.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(1800);

const res = await page.evaluate(() => {
  const g = window.__game, d = g.dragon, S = g.S, T = g.tune, out = {};
  const V = g.camera.position.constructor;
  const pips = () => [...document.getElementById('gears').children].filter((n) => n.classList.contains('on')).length;
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
  const fresh = (z = 0) => {
    g.resetRun(); S.mode = 'playing'; S.z = -z; S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0;
    d.root.visible = true;
  };
  const sampleTrail = (dist) => d.sample(dist, new V());

  out.tune = { ...T };
  out.titleWind = +S.wind.toFixed(3);
  document.querySelector('.mode[data-m="1"]').click();
  g.start();
  g.step(1 / 60);
  out.start = { wind: +S.wind.toFixed(3), gear: Math.floor(S.wind), pips: pips(), gearTxt: document.getElementById('gearTxt').textContent };

  // ---- cloud / narrow-spire census on freshly generated chunks ----
  const live = g.world.chunks.filter((c) => c.index > -1e8);
  out.cloudCounts = live.map((c) => c.clouds.length);
  out.cloudMin = Math.min(...out.cloudCounts);
  out.cloudMax = Math.max(...out.cloudCounts);
  out.cloudTotal = out.cloudCounts.reduce((a, b) => a + b, 0);
  out.cloudBelow120 = live.reduce((n, c) => n + c.clouds.filter((o) => o.y < 120).length, 0);
  out.windPipsDom = document.querySelectorAll('#gears i').length;

  // ---- zero-wind Shift latch ----
  fresh();
  const origCollect = g.world.collect.bind(g.world), origCloudAt = g.world.cloudAt.bind(g.world);
  g.world.collect = () => {};       // isolate wind rules from gates/orbs in the next two checks
  g.world.cloudAt = () => 0;
  S.wind = 0; S.boost = 0; S.touch = false; S.speed = 44;
  key('keydown', 'ShiftLeft');
  for (let i = 0; i < 120; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.zeroShift = { wind: +S.wind.toFixed(3), speed: +S.speed.toFixed(1), boostFx: +S.boostFx.toFixed(2) };
  key('keyup', 'ShiftLeft');
  // release -> trickle refills; press again after > WIND_MIN -> boost becomes available again
  for (let i = 0; i < 240; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const windReady = +S.wind.toFixed(3);
  key('keydown', 'ShiftLeft');
  for (let i = 0; i < 20; i++) { S.invuln = 1e9; g.step(1 / 60); }
  out.zeroShift.rearm = { windReady, boostFxAfterPress: +S.boostFx.toFixed(2), windAfterPress: +S.wind.toFixed(3), speedAfterPress: +S.speed.toFixed(1) };
  key('keyup', 'ShiftLeft');

  // ---- cloud wind is linear in dwell time, not one payout on entry ----
  fresh();
  g.world.collect = () => {}; g.world.cloudAt = () => 1;
  S.wind = 0;
  for (let i = 0; i < 60; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const cloud1s = +S.wind.toFixed(3);
  for (let i = 0; i < 60; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const cloud2s = +S.wind.toFixed(3);
  g.world.cloudAt = () => 0;
  for (let i = 0; i < 60; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const cloudOff = +S.wind.toFixed(3);
  out.cloudWind = { cloud1s, cloud2s, cloudOff, expectedPerSec: +(T.WIND_CLOUD + T.WIND_TIME).toFixed(3), passive: T.WIND_TIME };
  g.world.collect = origCollect; g.world.cloudAt = origCloudAt;

  // ---- delayed tail wave: hold up for 2 s, then hold down ----
  fresh();
  g.world.collect = () => {};       // keep boost state clean for the steering wave
  // keep the game from ending while steering; mouse target stays active
  const upFrames = 120, downFrames = 180;
  let upEnd = 0, t0 = S.t;
  const wav = [];
  const snapWave = (tag) => {
    const now = S.t, L = d.tailLag;
    const midLag = d.lagAt(now - L * 0.5, 'up'), tailLag = d.lagAt(now - L, 'up');
    const midOff = d.spine[30].y - sampleTrail(1.6 + 0.5 * d.LEN).y;
    const tailOff = d.spine[59].y - sampleTrail(1.6 + d.LEN).y;
    return { tag, when: +(now - t0).toFixed(2), midLag: +midLag.toFixed(2), tailLag: +tailLag.toFixed(2), midOff: +midOff.toFixed(2), tailOff: +tailOff.toFixed(2) };
  };
  const aimY = (dy) => Math.max(-1, Math.min(1, (Math.max(8, Math.min(220, S.y + dy)) - 95) / 85));
  S.mx = 0; S.my = aimY(55);
  for (let i = 0; i < upFrames; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = aimY(55); g.step(1 / 60); if (i === 110) wav.push(snapWave('up-1.85s')); }
  upEnd = S.t;
  for (let i = 0; i < downFrames; i++) {
    S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = aimY(-55); g.step(1 / 60);
    if (i === 14) wav.push(snapWave('down-0.25s'));
    if (i === 59) wav.push(snapWave('down-1.0s'));
    if (i === 89) wav.push(snapWave('down-1.5s'));
    if (i === 119) wav.push(snapWave('down-2.0s'));
    if (i === 149) wav.push(snapWave('down-2.5s'));
  }
  out.wave = { tailLagSec: d.tailLag, samples: wav, upEnd: +(upEnd - t0).toFixed(2) };
  g.world.collect = origCollect;

  // ---- long safe run: mouth duty, random front-paw action kinds, hind fin duty ----
  fresh();
  const fLegs = d.legs.filter((l) => l.front), hLegs = d.legs.filter((l) => !l.front);
  const actCount = [{ wiggle: 0, pinch: 0, third: 0 }, { wiggle: 0, pinch: 0, third: 0 }];
  const last = fLegs.map((l) => ({ t: l.act.t, kind: l.act.kind }));
  let closed = 0, simSecs = 120, finH = 0, finF = 0, jawMin = 9, jawMax = -9, maxNarrowSkipped = 0, minWindGear = 9;
  for (let i = 0; i < simSecs * 60; i++) {
    S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0.55 * Math.sin(i / 37); S.my = 0.55 * Math.sin(i / 23);
    g.step(1 / 60);
    if (!d.mouth.open) closed++;
    jawMin = Math.min(jawMin, d.jaw.rotation.x); jawMax = Math.max(jawMax, d.jaw.rotation.x);
    fLegs.forEach((l, k) => {
      if (l.act.t < last[k].t) {
        if (l.act.kind === 0) actCount[k].wiggle++;
        else if (l.act.kind === 1) actCount[k].pinch++;
        else actCount[k].third++;
      }
      last[k] = { t: l.act.t, kind: l.act.kind };
      finF = Math.max(finF, l.fin);
    });
    if (!hLegs[0].front) { if (hLegs[0].fin > 0.5) finH++; }
    for (const c of g.world.chunks) if (c.narrowSkipped > maxNarrowSkipped) maxNarrowSkipped = c.narrowSkipped;
  }
  out.run120 = {
    mouthClosedRatio: +(closed / (simSecs * 60)).toFixed(3), jawMin: +jawMin.toFixed(3), jawMax: +jawMax.toFixed(3),
    frontActions: actCount, frontFinMax: +finF.toFixed(2), hindFinSeconds: +(finH / 60).toFixed(1),
    maxNarrowSkipped, mode: S.mode,
  };

  // ---- Shift forces front third pose and hind fin pose, even after wind becomes empty ----
  fresh();
  S.wind = 5; S.boost = 0; S.speed = 44;
  fLegs.forEach((l) => { l.act.next = 1e9; l.act.t = 9; });
  key('keydown', 'ShiftLeft');
  for (let i = 0; i < 90; i++) { S.invuln = 1e9; g.step(1 / 60); }
  const forcedPose = { frontFin: fLegs.map((l) => +l.fin.toFixed(2)), hindFin: hLegs.map((l) => +l.fin.toFixed(2)), frontWristX: fLegs.map((l) => +l.wrist.rotation.x.toFixed(2)), hindWristX: hLegs.map((l) => +l.wrist.rotation.x.toFixed(2)), wind: +S.wind.toFixed(2) };
  S.wind = 0;
  for (let i = 0; i < 45; i++) { S.invuln = 1e9; g.step(1 / 60); }
  forcedPose.frontFinAtZeroWind = fLegs.map((l) => +l.fin.toFixed(2));
  forcedPose.hindFinAtZeroWind = hLegs.map((l) => +l.fin.toFixed(2));
  key('keyup', 'ShiftLeft');
  for (let i = 0; i < 150; i++) { S.invuln = 1e9; g.step(1 / 60); }
  forcedPose.frontFinAfterRelease = fLegs.map((l) => +l.fin.toFixed(2));
  forcedPose.hindFinAfterRelease = hLegs.map((l) => +l.fin.toFixed(2));
  out.shiftPose = forcedPose;

  // ---- Q rewind hides the whole dragon, then restores it when the rewind completes ----
  fresh();
  for (let i = 0; i < 180; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0; g.step(1 / 60); }
  S.invuln = 0; g.crash();
  const beforeQ = { root: d.root.visible, headParentRoot: d.head.parent === d.root, blink: +S.blink.toFixed(2) };
  g.tryRewind();
  const imm = { root: d.root.visible, headParentRoot: d.head.parent === d.root, blink: +S.blink.toFixed(2), rw: !!S.rewind };
  let mid = null, reappearFrame = -1;
  for (let i = 0; i < 90; i++) {
    S.invuln = 1e9; g.step(1 / 60);
    if (i === 20) mid = { root: d.root.visible, headParentRoot: d.head.parent === d.root, rw: !!S.rewind };
    if (!S.rewind && reappearFrame < 0) { reappearFrame = i; break; }
  }
  out.rewindHide = { beforeQ, imm, mid, after: { root: d.root.visible, rw: !!S.rewind, blink: +S.blink.toFixed(2), frame: reappearFrame } };

  return out;
});
console.log(JSON.stringify(res, null, 2));
const waveAt = (tag) => res.wave.samples.find((s) => s.tag === tag);
const checks = {
  startsAtThreeGears: res.titleWind === 3 && res.start.wind >= 3 && res.start.gear === 3 && res.start.pips === 3 && res.start.gearTxt === '3 档',
  fiveGearMaxHud: res.tune.GEAR_MAX === 5 && res.windPipsDom === 5,
  fewerClouds: res.cloudMin >= 0 && res.cloudMax <= 8 && res.cloudTotal < 63 && res.cloudBelow120 === 0 && res.cloudCounts.length > 0,
  zeroWindBlocksShift: res.zeroShift.wind === 0 && res.zeroShift.boostFx === 0 && res.zeroShift.speed < 50,
  shiftRearmsAfterRelease: res.zeroShift.rearm.windReady > 0.05 && res.zeroShift.rearm.boostFxAfterPress > 0.2,
  cloudWindIsLinear: Math.abs(res.cloudWind.cloud1s - res.cloudWind.expectedPerSec) < 0.01 && Math.abs(res.cloudWind.cloud2s - 2 * res.cloudWind.expectedPerSec) < 0.01 && Math.abs(res.cloudWind.cloudOff - (2 * res.cloudWind.expectedPerSec + res.cloudWind.passive)) < 0.01,
  midLeadsTail: waveAt('up-1.85s').midLag > 0.5 && waveAt('up-1.85s').tailLag < 0.2 && waveAt('down-1.5s').midLag < -0.3 && waveAt('down-1.5s').tailLag > 0.5,
  tailSettlesAfterDelay: waveAt('down-2.5s').tailLag < -0.3,
  mouthClosedAboutThirtyPercent: res.run120.mouthClosedRatio > 0.22 && res.run120.mouthClosedRatio < 0.38 && res.run120.jawMin < 0.04 && res.run120.jawMax > 0.18,
  thirdPoseOnlyOnShift: res.run120.frontActions.every((a) => a.third === 0) && res.run120.frontFinMax === 0 && res.shiftPose.frontFin.every((v) => v > 0.8) && res.shiftPose.hindFin.every((v) => v > 0.85),
  forcedPoseIgnoresEmptyWind: res.shiftPose.frontFinAtZeroWind.every((v) => v > 0.8) && res.shiftPose.hindFinAtZeroWind.every((v) => v > 0.95),
  poseReleasesSmoothly: res.shiftPose.frontFinAfterRelease.every((v) => v < 0.25),
  narrowSpiresReduced: res.run120.maxNarrowSkipped >= 1,
  rewindHidesWholeDragon: res.rewindHide.imm.root === false && res.rewindHide.mid.root === false && res.rewindHide.after.root === true && res.rewindHide.imm.headParentRoot === true,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
