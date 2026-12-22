// Water auto-avoidance across several canyon stretches: dive from 7 positions, skim 12 s each.
// Asserts zero clearance violations at a 1.6 m test margin and no lost lives.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(1400);
const routes = await page.evaluate(() => {
  const g = window.__game, S = g.S, out = [];
  g.start();
  for (const z of [0, 900, 1800, 2600, 3800, 5300, 7900]) {
    g.teleport(z);
    S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = -1; S.wind = 3;
    let entry = -1, lanes = 0, last = S.waterLane, coll = 0;
    for (let i = 0; i < 780; i++) {
      S.invuln = i < 180 ? 1e9 : 0;
      S.mouseT = 1e12; S.mx = 0; S.my = -1; S.wind = 3;
      g.step(1 / 60);
      if (S.waterMode && entry < 0) entry = i;
      if (S.waterLane !== last) { lanes++; last = S.waterLane; }
      if (entry >= 0 && i > entry + 2) {
        if (S.mode !== 'playing') break;
        if (g.world.collide(g.pathX(S.z) + S.lx, S.y, S.z, 1.6)) coll++;
      }
    }
    out.push({ z, entry, water: S.waterMode, lanes, collides: coll, lives: S.lives, mode: S.mode, endZ: Math.round(S.z), endLane: S.waterLane });
  }
  return out;
});
console.log(JSON.stringify({ routes }, null, 2));
const checks = {
  allEntered: routes.every((r) => r.entry >= 0 && r.water === true),
  allSafe: routes.every((r) => r.collides === 0 && r.lives === 3 && r.mode === 'playing'),
  laneSteeringActive: routes.some((r) => r.lanes > 0),
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
