// front-paw random lateral wiggle (numeric) + belly view from below
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const shots = resolve(root, 'shots');
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(resolve(root, 'dist/index.html')).href + '?q=1&start=0');
await page.waitForTimeout(2500);
console.log(await page.evaluate(() => {
  const g = window.__game, d = g.dragon;
  g.start();
  const f = d.legs.filter((l) => l.front), h = d.legs.filter((l) => !l.front);
  const zf = f.map(() => 0), zh = h.map(() => 0), waves = f.map(() => 0);
  let lastT = f.map((l) => l.wave.t), started = f.map(() => 0);
  for (let i = 0; i < 60 * 40; i++) {
    g.S.invuln = 5; g.step(1 / 60);
    f.forEach((l, k) => { zf[k] = Math.max(zf[k], Math.abs(l.wrist.rotation.z)); if (l.wave.t < lastT[k]) started[k]++; lastT[k] = l.wave.t; });
    h.forEach((l, k) => { zh[k] = Math.max(zh[k], Math.abs(l.wrist.rotation.z)); });
  }
  return JSON.stringify({ frontMaxZ: zf.map((v) => +v.toFixed(2)), frontWaveCount40s: started, hindMaxZ: zh.map((v) => +v.toFixed(2)), hindWave: h.map((l) => l.wave) });
}));
await page.evaluate(() => { const g = window.__game; g.home(); g.S.dbgA = 0.7; g.S.dbgRad = 15; g.S.dbgH = -9; });
await page.waitForTimeout(3000);
await page.screenshot({ path: resolve(shots, 'belly.png') });
console.log('shot belly');
await page.evaluate(() => { const g = window.__game; g.S.dbgA = 0.5; g.S.dbgRad = 13; g.S.dbgH = 3; });
await page.waitForTimeout(3000);
await page.screenshot({ path: resolve(shots, 'front.png') });
console.log('shot front');
await browser.close();
