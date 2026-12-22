// Raccoon regression for the 2026-12-19 dive-view fix and the shorter water banner:
//  - level flight: the chase camera is untouched (no lift, nothing over the screen centre)
//  - dive to the water / dive then level off: the trailing body and tail tuft never cover the centre of
//    the forward view and never come close to the lens
//  - water entry: the banner text is the short one and stays narrow on desktop and phone landscape
//    (the ring tutorials are seeded as already seen, so the returning-player banner is the one under test)
// Deterministic: the game is stepped manually at 60 Hz (no real-time dependence).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const errors = [];
async function open(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text().slice(0, 300)); } });
  await page.addInitScript(() => { try { localStorage.setItem('zhuipu-coach-v1', JSON.stringify({ water: 1, high: 1, cloud: 1, mouse: 1 })); } catch (e) { /* ignore */ } });
  await page.goto(base);
  await page.waitForTimeout(1500);
  await page.click('#btnStart');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game;
    const lerp = (a, b, k) => a + (b - a) * k;
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const bodyR = (s) => (s < 0.14 ? lerp(1.35, 1.95, smooth(0, 0.14, s)) : s < 0.5 ? lerp(1.95, 1.8, (s - 0.14) / 0.36) : lerp(1.8, 0.34, Math.pow((s - 0.5) / 0.5, 1.25)));
    // fraction of the central forward-view box (and of its inner core) covered by the rear body + tail tuft
    window.__cov = () => {
      const cam = g.camera, d = g.dragon;
      cam.updateMatrixWorld();
      const ty = Math.tan((cam.fov * Math.PI) / 360), tx = ty * cam.aspect;
      const discs = [];
      let nearest = 1e9;
      const add = (p, r) => {
        const q = p.clone().applyMatrix4(cam.matrixWorldInverse);
        if (q.z > -cam.near) return;
        const dz = -q.z;
        nearest = Math.min(nearest, Math.hypot(q.x, q.y, q.z) - r);
        discs.push([q.x / dz / tx, q.y / dz / ty, Math.max(r / dz / ty, 0.012)]);
      };
      const S = d.S, L = d.LEN;
      for (let i = 0; i < S; i++) {
        const s = i / (S - 1), dist = 1.6 + s * L;
        if (dist < 8) continue;                          // head and neck are the intended subject of the chase view
        add(d.spine[i], Math.max(bodyR(s), 0.5));
      }
      const tip = d.spine[S - 1], T = d.spineT[S - 1];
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
    // step n frames with the mouse held at my; returns per-frame samples
    window.__run = (n, my, stopOnWater, stopAtY) => {
      const S = g.S, out = [];
      for (let i = 0; i < n; i++) {
        S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = my;
        g.step(1 / 60);
        const c = window.__cov();
        out.push({ y: S.y, water: S.waterMode, camY: g.camera.position.y - S.y, cov: c.cov, center: c.center, nearest: c.nearest });
        if (stopOnWater && S.waterMode) break;
        if (S.y <= stopAtY) break;
      }
      return out;
    };
    window.__setup = () => { const S = g.S; g.teleport(0); S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.6; S.y = 158; S.ty = 158; };
  });
  return page;
}
const stat = (rows) => ({
  frames: rows.length,
  maxCov: +rows.reduce((m, r) => Math.max(m, r.cov), 0).toFixed(3),
  maxCenter: +rows.reduce((m, r) => Math.max(m, r.center), 0).toFixed(3),
  minNearest: +rows.reduce((m, r) => Math.min(m, r.nearest), 1e9).toFixed(1),
  maxCamY: +rows.reduce((m, r) => Math.max(m, r.camY), -1e9).toFixed(1),
  endCamY: +rows[rows.length - 1].camY.toFixed(1),
});

const page = await open(1280, 720);
// ---- level flight: framing must be exactly the old one ----
await page.evaluate(() => window.__setup());
const level = stat(await page.evaluate(() => window.__run(240, 0.6, false, -1e9)));
// ---- full dive to the water, then skimming ----
const dive = stat(await page.evaluate(() => window.__run(600, -1, true, -1e9)));
const entered = await page.evaluate(() => window.__game.S.waterMode);
const skim = stat(await page.evaluate(() => window.__run(180, -1, false, -1e9)));
const toastDesk = await page.evaluate(() => { const r = document.getElementById('toast').getBoundingClientRect(); return { text: document.getElementById('toast').textContent, ratio: +(r.width / innerWidth).toFixed(3) }; });
await page.screenshot({ path: resolve('shots', 'rev5-water-banner.png') });
// ---- dive to 112 m, then level off at ~105 m ----
await page.evaluate(() => window.__setup());
await page.evaluate(() => window.__run(240, 0.6, false, -1e9));
const half = stat(await page.evaluate(() => window.__run(600, -1, true, 112)));
const pull = stat(await page.evaluate(() => window.__run(240, 0.1, false, -1e9)));
await page.close();

// ---- phone landscape: banner width ----
const phone = await open(844, 390);
await phone.evaluate(() => window.__setup());
await phone.evaluate(() => window.__run(240, 0.6, false, -1e9));
await phone.evaluate(() => window.__run(600, -1, true, -1e9));
const toastPhone = await phone.evaluate(() => { const r = document.getElementById('toast').getBoundingClientRect(); return { text: document.getElementById('toast').textContent, ratio: +(r.width / innerWidth).toFixed(3) }; });
await phone.screenshot({ path: resolve('shots', 'rev5-water-banner-phone.png') });
await phone.close();

const res = { level, dive, entered, skim, half, pull, toastDesk, toastPhone, errors };
console.log(JSON.stringify(res, null, 2));
const checks = {
  levelFramingUntouched: level.maxCamY <= 12.6 && level.maxCenter <= 0.01,
  diveViewClear: dive.maxCenter <= 0.2 && dive.maxCov <= 0.25 && dive.minNearest >= 5,
  diveReachesWater: entered === true,
  skimmingViewClear: skim.maxCenter <= 0.01 && skim.endCamY <= 13,
  halfDiveViewClear: half.maxCenter <= 0.2 && half.minNearest >= 5,
  levelOffViewClear: pull.maxCenter <= 0.01 && pull.endCamY <= 12.6,
  bannerShort: toastDesk.text === '踏浪无伤' && toastPhone.text === '踏浪无伤',
  bannerNarrow: toastDesk.ratio <= 0.32 && toastPhone.ratio <= 0.45,
  noPageErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
