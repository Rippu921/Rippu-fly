// Diagnostic (not a regression test): does the trailing body / tail tuft cover the forward view
// while the dragon dives? Drives the real game loop, samples a screen-space coverage metric every
// frame, and holds the loop at chosen frames to take screenshots.
//
//   node diag-dive.mjs [tag]            -> shots/diag-<tag>-*.png + JSON summary on stdout
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const tag = process.argv[2] || 'base';
const browser = await chromium.launch({
  executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1';
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultNavigationTimeout(60000);
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto(base);
await page.waitForTimeout(1500);
await page.click('#btnStart');
await page.waitForTimeout(400);

// ---- in-page metric: fraction of the central forward-view box covered by the rear body ----
await page.evaluate(() => {
  const g = window.__game;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const bodyR = (s) => (s < 0.14 ? lerp(1.35, 1.95, smooth(0, 0.14, s)) : s < 0.5 ? lerp(1.95, 1.8, (s - 0.14) / 0.36) : lerp(1.8, 0.34, Math.pow((s - 0.5) / 0.5, 1.25)));
  window.__cov = () => {
    const cam = g.camera, d = g.dragon;
    cam.updateMatrixWorld();
    const ty = Math.tan((cam.fov * Math.PI) / 360), tx = ty * cam.aspect;
    const discs = [];
    let nearest = 1e9;
    const add = (p, r) => {
      const q = p.clone().applyMatrix4(cam.matrixWorldInverse);
      if (q.z > -cam.near) return;                       // behind the lens
      const dz = -q.z;
      nearest = Math.min(nearest, Math.hypot(q.x, q.y, q.z) - r);
      discs.push([q.x / dz / tx, q.y / dz / ty, Math.max(r / dz / ty, 0.012)]);
    };
    const S = d.S, L = d.LEN;
    for (let i = 0; i < S; i++) {
      const s = i / (S - 1), dist = 1.6 + s * L;
      if (dist < 8) continue;                            // head and neck are the intended subject of the chase view
      add(d.spine[i], Math.max(bodyR(s), 0.5));
    }
    const tip = d.spine[S - 1], T = d.spineT[S - 1];     // tail tuft: blades fan out 6-9.5 m behind the last ring
    for (let k = 1; k <= 8; k++) add(tip.clone().addScaledVector(T, -k * 1.1), 0.6);
    const N = 25, half = 0.4;
    let hit = 0, total = 0, cHit = 0, cTotal = 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const gx = -half + (2 * half * (a + 0.5)) / N, gy = -half + (2 * half * (b + 0.5)) / N;
      total++;
      const inner = Math.abs(gx) < 0.16 && Math.abs(gy) < 0.16;
      if (inner) cTotal++;
      for (const [x, y, r] of discs) {
        const dx = gx - x, dy = gy - y;
        if (dx * dx + dy * dy <= r * r) { hit++; if (inner) cHit++; break; }
      }
    }
    return { cov: hit / total, center: cHit / cTotal, nearest };
  };
  // hold switch: the game's own rAF loop keeps its place while held, so a screenshot shows exactly the sampled frame
  window.__rafOrig = window.requestAnimationFrame.bind(window);
  window.__hold = false;
  window.requestAnimationFrame = (cb) => {
    const tick = (ts) => { if (window.__hold) window.__rafOrig(tick); else cb(ts); };   // keep the rAF timestamp when resuming
    return window.__rafOrig(tick);
  };
});

// run the real loop for `frames` frames with the mouse held at `my`; hold the loop at `freezeAt`
async function sample(frames, my, freezeAt = -1, stopOnWater = false, stopAtY = -1e9) {
  return page.evaluate(async ({ frames, my, freezeAt, stopOnWater, stopAtY }) => {
    const g = window.__game, S = g.S, out = [];
    for (let i = 0; i < frames; i++) {
      window.__hold = false;
      await new Promise((r) => window.__rafOrig(r));    // the game's frame() was registered first, so it runs first
      S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = my;
      const c = window.__cov();
      out.push({
        y: +S.y.toFixed(1), vy: +S.vy.toFixed(1), z: +S.z.toFixed(0), water: S.waterMode,
        camY: +(g.camera.position.y - S.y).toFixed(1), cov: +c.cov.toFixed(3), center: +c.center.toFixed(3), nearest: +c.nearest.toFixed(1),
      });
      if (stopOnWater && S.waterMode) break;
      if (S.y <= stopAtY) break;
      if (i === freezeAt) { window.__hold = true; break; }
    }
    return out;
  }, { frames, my, freezeAt, stopOnWater, stopAtY });
}
async function shot(name) {
  const p = resolve('shots', `diag-${tag}-${name}.png`);
  await page.screenshot({ path: p });
  return p;
}
function summarize(name, rows) {
  if (!rows.length) return { name, frames: 0 };
  return {
    name, frames: rows.length,
    maxCov: rows.reduce((m, r) => Math.max(m, r.cov), 0),
    maxCenter: rows.reduce((m, r) => Math.max(m, r.center), 0),
    framesBlocked: rows.filter((r) => r.cov > 0.05).length,
    framesCenterBlocked: rows.filter((r) => r.center > 0.05).length,
    minDistanceToBody: rows.reduce((m, r) => Math.min(m, r.nearest), 1e9),
    maxCameraRise: rows.reduce((m, r) => Math.max(m, r.camY), -1e9),
  };
}
const setup = () => page.evaluate(() => {
  const g = window.__game, S = g.S;
  g.teleport(0); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.6; S.y = 158; S.ty = 158;
});

const shots = [];
// ---- scenario A: level flight at 158 m, then a full dive to the water ----
await setup();
const level = await sample(150, 0.6);
let diveA = [];
for (const [n, name] of [[5, 'diveA-0'], [15, 'diveA-1'], [25, 'diveA-2']]) {
  const rows = await sample(n + 1, -1, n, true);
  diveA = diveA.concat(rows);
  if (rows.length && rows[rows.length - 1].water) break;
  shots.push(await shot(name));
}
diveA = diveA.concat(await sample(400, -1, -1, true));
shots.push(await shot('water'));

// ---- scenario B: dive from 158 m to ~112 m, then level off at ~105 m (never touches the water) ----
await setup();
await sample(150, 0.6);
const diveB = await sample(200, -1, -1, true, 112);
let pull = [];
for (const [n, name] of [[8, 'pull-1'], [25, 'pull-2'], [45, 'pull-3']]) {
  const rows = await sample(n + 1, 0.1, n);
  pull = pull.concat(rows);
  shots.push(await shot(name));
}

const res = {
  tag,
  level: summarize('level flight', level),
  diveToWater: summarize('dive to water', diveA),
  diveThenLevel: summarize('dive to 112 m', diveB),
  pullOut: summarize('level off at 105 m', pull),
  series: { level, diveA, diveB, pull },
  errors, shots,
};
console.log(JSON.stringify({ ...res, series: undefined, errors: errors.length, firstErrors: errors.slice(0, 3) }, null, 2));
if (process.argv.includes('--series')) console.log('SERIES ' + JSON.stringify(res.series));
await browser.close();
