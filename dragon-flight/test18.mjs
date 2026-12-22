// Raccoon regression for round 12 (2026-12-20):
//  - orb pickup volume enlarged again (12 x 10 x 9 m, swept); the wall-collision judgement is pinned to its
//    previous fingerprint so it cannot have moved along with it
//  - hind legs leave the streamlined "fin" pose while diving (unless a boost is held) and dangle like the front paws
//  - every page load starts at a different stretch of the canyon; ?start= pins it; all runs of one page load share the spot
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync(resolve('shots'), { recursive: true });
const file = new URL('./dist/index.html', import.meta.url).href;
const pinned = file + '?q=1&start=0';
const errors = [];
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
async function open(url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  await page.goto(url);
  await page.waitForTimeout(1300);
  return page;
}

// ---------- orbs + wall fingerprint (pinned start) ----------
const page = await open(pinned);
const orb = await page.evaluate(() => {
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
  return { P, lateral10: hit(10, 0, 0, 1), lateral13_5: hit(13.5, 0, 0, 1), up8_5: hit(0, 8.5, 0, 1), up11: hit(0, 11, 0, 1), deep8: hit(0, 0, 8, 9), deep10: hit(0, 0, 10, 11), sweptPast: hit(0, 0, -20, 10), behind20: hit(0, 0, -30, -20) };
});
const wall = await page.evaluate(() => {
  const g = window.__game, w = g.world;
  g.start();                                              // resetRun builds the world around the pinned start
  let hits = 0, total = 0, edgeOk = 0, edgeBad = 0;
  for (let z = 0; z >= -1200; z -= 6) for (let lx = -60; lx <= 60; lx += 2) { total++; if (w.collide(g.pathX(z) + lx, 52, z, 1.1)) hits++; }
  for (const c of w.chunks) for (const o of c.cols) {
    if (o.kind !== 0) continue;
    const y = (o.y0 + o.y1) / 2, inside = w.collide(o.x + o.r + 1.1 - 0.05, y, o.z, 1.1), outside = w.collide(o.x + o.r + 1.1 + 0.05, y, o.z, 1.1);
    if (inside && !outside) edgeOk++; else edgeBad++;
  }
  return { hits, total, spires: edgeOk + edgeBad, edgeOk, edgeBad };
});
const pinnedStart = await page.evaluate(() => window.__game.startZ);

// ---------- hind legs: fin pose off in a dive, on again after pulling up, forced while boosting ----------
const legs = await page.evaluate(() => {
  const g = window.__game, S = g.S, d = g.dragon;
  const f = d.legs.filter((l) => l.front), h = d.legs.filter((l) => !l.front);
  const fin = (a) => a.map((l) => +l.fin.toFixed(2));
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.6;
  d.stream.on = true; d.stream.left = 1e9;                   // the random fin phase stays "on" throughout
  h.forEach((l) => { l.fin = 1; });
  const hold = (n, my) => { for (let i = 0; i < n; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = my; g.step(1 / 60); } };
  hold(150, 0.6);                                           // climbing
  const climb = { vy: +S.vy.toFixed(1), hind: fin(h), front: fin(f) };
  hold(120, -1);                                            // full dive
  const dive = { vy: +S.vy.toFixed(1), y: +S.y.toFixed(0), hind: fin(h), front: fin(f), hindWristX: h.map((l) => +l.wrist.rotation.x.toFixed(2)), frontWristX: f.map((l) => +l.wrist.rotation.x.toFixed(2)) };
  hold(120, 0.6);                                           // pull up (still climbing at this point)
  const pulled = { vy: +S.vy.toFixed(1), hind: fin(h), front: fin(f) };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
  hold(120, -1);                                            // dive with Shift held
  const boosted = { vy: +S.vy.toFixed(1), hind: fin(h), front: fin(f) };
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }));
  return { climb, dive, pulled, boosted };
});

// the player's own chase camera: fin pose in level flight vs. the same legs in a dive
const cam = await open(pinned);
await cam.evaluate(() => {
  const g = window.__game, S = g.S, d = g.dragon;
  g.start(); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.6;
  d.stream.on = true; d.stream.left = 1e9; d.legs.filter((l) => !l.front).forEach((l) => { l.fin = 1; });
  for (let i = 0; i < 240; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.25; g.step(1 / 60); }
});
await cam.waitForTimeout(150);
await cam.screenshot({ path: resolve('shots', 'rev12-legs-level.png') });
await cam.evaluate(() => {
  const g = window.__game, S = g.S;
  for (let i = 0; i < 105; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = -1; g.step(1 / 60); }
});
await cam.waitForTimeout(150);
await cam.screenshot({ path: resolve('shots', 'rev12-legs-dive.png') });
await cam.close();

// ---------- start: shared within a page load, every candidate has a clear corridor ----------
const session = await page.evaluate(() => {
  const g = window.__game, S = g.S;
  g.start(); const first = S.z;
  g.teleport(5000); g.start();
  const again = S.z;
  let failed = 0, checked = 0, minClear = 1e9;
  for (let p = 0; p < 4; p++) for (let k = 0; k < 86; k++) {
    const z = p * 2600 + 100 + 20 * k;
    g.teleport(z);
    let d = 0;
    for (; d <= 400; d += 5) { const zz = z - d; if (g.world.collide(g.pathX(zz), 52, zz, 6)) break; }
    checked++; if (d < 320) failed++; if (d < minClear) minClear = d;
  }
  return { first, again, checked, failed, minClear };
});
await page.close();
const p5200 = await open(file + '?q=1&start=5200');
const pinned5200 = await p5200.evaluate(() => window.__game.startZ);
await p5200.close();

// ---------- start: a different spot on every page load ----------
const starts = [];
for (let i = 0; i < 12; i++) {
  const p = await open(file + '?q=1');
  starts.push(await p.evaluate(() => { const g = window.__game; return { startZ: g.startZ, z: Math.round(g.S.z), stage: document.getElementById('timeName').textContent }; }));
  await p.close();
}
await browser.close();

const res = { orb, wall, pinnedStart, pinned5200, legs, session, starts, errors };
console.log(JSON.stringify(res, null, 1));
const all = (a, fn) => a.every(fn);
const checks = {
  orbPickupEnlarged: orb.P.x === 12 && orb.P.y === 10 && orb.P.z === 9 && orb.lateral10 === 1 && orb.up8_5 === 1 && orb.lateral13_5 === 0 && orb.up11 === 0 && orb.deep8 === 1 && orb.deep10 === 0 && orb.sweptPast === 1 && orb.behind20 === 0,
  wallsUnchanged: wall.hits === 4671 && wall.total === 12261 && wall.spires === 18 && wall.edgeOk === 17 && wall.edgeBad === 1,
  hindFinOnInClimb: legs.climb.vy >= -2 && all(legs.climb.hind, (v) => v > 0.9),
  hindFinOffInDive: legs.dive.vy < -30 && all(legs.dive.hind, (v) => v < 0.15) && all(legs.dive.front, (v) => v < 0.05),
  hindFinBackAfterPullUp: legs.pulled.vy > 5 && all(legs.pulled.hind, (v) => v > 0.9),
  hindFinForcedWhileBoosting: legs.boosted.vy < -30 && all(legs.boosted.hind, (v) => v > 0.85) && all(legs.boosted.front, (v) => v > 0.8),
  startPinnedByParam: pinnedStart === 0 && pinned5200 === 5200,
  startSharedWithinPageLoad: session.first === 0 && session.again === 0,
  startCorridorsClear: session.checked === 344 && session.failed === 0 && session.minClear >= 320,
  startRandomPerPageLoad: new Set(starts.map((s) => s.startZ)).size >= 6 && new Set(starts.map((s) => s.stage)).size >= 2 && all(starts, (s) => s.startZ >= 100 && s.startZ <= 9800 && Math.abs(-s.z - s.startZ) < 150),
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
