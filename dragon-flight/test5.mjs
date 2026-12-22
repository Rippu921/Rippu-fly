// wind gears, orb score, rewind gear cost
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(2500);
const res = await page.evaluate(() => {
  const g = window.__game, S = g.S, out = {};
  g.start();
  for (let i = 0; i < 600; i++) g.step(1 / 60);
  out.after10s = { wind: +S.wind.toFixed(3), gear: Math.floor(S.wind), orbs: S.orbs, bonus: S.bonus, score: g.score(), dist: Math.floor(S.dist), hudGear: document.getElementById('gearTxt').textContent, pips: [...document.getElementById('gears').children].filter((n) => n.classList.contains('on')).length };
  S.wind = 0;
  const gears = [];
  for (let i = 0; i < 14; i++) { g.addWind(0.55); gears.push(Math.floor(S.wind) + ':' + (S.wind - Math.floor(S.wind)).toFixed(2)); }
  out.gearUps = gears.join(' ');
  S.wind = 3.4;
  for (let i = 0; i < 400; i++) g.step(1 / 60);
  const before = +S.wind.toFixed(2);
  S.invuln = 0; g.crash(); g.tryRewind();
  for (let i = 0; i < 80; i++) g.step(1 / 60);
  out.rewind = { windBefore: before, lives: S.lives, windAfter: +S.wind.toFixed(2), gearAfter: Math.floor(S.wind) };
  return out;
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
