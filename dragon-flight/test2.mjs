// logic checks: body winding, space-ring rewind (HP restore), rewind from the game-over screen
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 400)); });
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(2500);

const winding = await page.evaluate(() => {
  const d = window.__game.dragon, g = d.bodyGeo, p = g.attributes.position, ix = g.index.array, K = d.K + 1;
  let out = 0, inn = 0;
  const a = new p.array.constructor(3), b = new p.array.constructor(3), c = new p.array.constructor(3);
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  for (let i = 0; i < ix.length; i += 3) {
    const i0 = ix[i], i1 = ix[i + 1], i2 = ix[i + 2];
    for (const [k, o] of [[i0, a], [i1, b], [i2, c]]) { o[0] = p.array[k * 3]; o[1] = p.array[k * 3 + 1]; o[2] = p.array[k * 3 + 2]; }
    const n = cross(sub(b, a), sub(c, a));
    const ring = Math.floor(i0 / K), ctr = d.spine[ring];
    const rad = sub([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], [ctr.x, ctr.y, ctr.z]);
    if (dot(n, rad) > 0) out++; else inn++;
  }
  const rings = d.legs.map((l) => (l.ring ? 1 : 0)).join('');
  return { outward: out, inward: inn, ringsOnLegs: rings, legs: d.legs.length };
});
console.log('winding', JSON.stringify(winding));

const rw = await page.evaluate(() => {
  const g = window.__game, S = g.S, log = {};
  g.start();
  for (let i = 0; i < 480; i++) g.step(1 / 60);          // 8 s of flight
  log.before = { t: +S.t.toFixed(2), z: +S.z.toFixed(0), lives: S.lives, dist: +S.dist.toFixed(0), hist: S.hist.length };
  S.invuln = 0; g.crash();                                // lose one life
  for (let i = 0; i < 60; i++) g.step(1 / 60);
  log.afterCrash = { t: +S.t.toFixed(2), z: +S.z.toFixed(0), lives: S.lives };
  g.tryRewind();
  log.rewinding = !!S.rewind; log.snap = S.rewind ? { t: +S.rewind.snap.t.toFixed(2), z: +S.rewind.snap.z.toFixed(0), lives: S.rewind.snap.lives } : null;
  for (let i = 0; i < 80; i++) g.step(1 / 60);
  log.afterRewind = { t: +S.t.toFixed(2), z: +S.z.toFixed(0), lives: S.lives, cd: +S.cd.toFixed(1), rewinding: !!S.rewind, mode: S.mode };
  g.tryRewind();
  log.cooldownBlocked = !S.rewind;
  // now die for real, then rewind from the game-over screen
  for (let i = 0; i < 800; i++) g.step(1 / 60);
  S.cd = 0; S.lives = 1; S.invuln = 0; g.crash();
  log.over = { mode: S.mode, lives: S.lives, btn: !document.getElementById('btnRewind').classList.contains('hidden') };
  g.tryRewind();
  for (let i = 0; i < 80; i++) g.step(1 / 60);
  log.revived = { mode: S.mode, lives: S.lives, z: +S.z.toFixed(0) };
  return log;
});
console.log('rewind', JSON.stringify(rw).replace(/\},\{/g, '},\n{'));
await browser.close();
