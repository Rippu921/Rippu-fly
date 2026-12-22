// round-3 checks: Space pause, orb density, slimmer body + whip on keyboard turns, moire-free lines
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const shots = resolve(root, 'shots');
mkdirSync(shots, { recursive: true });
const exe = (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe');
const url = pathToFileURL(resolve(root, 'dist/index.html')).href + '?q=1&start=0';

async function run(name, W, H, fn) {
  const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
  await page.goto(url);
  await page.waitForTimeout(2500);
  await fn(page, async (n) => { await page.screenshot({ path: resolve(shots, `${name}-${n}.png`) }); console.log('shot', `${name}-${n}`); });
  await browser.close();
}
const mode = (page) => page.evaluate(() => window.__game.S.mode);

await run('land', 1280, 720, async (page, shot) => {
  console.log('title text:', await page.evaluate(() => document.title + ' | ' + document.querySelector('h1').textContent + ' | ' + document.querySelector('.sub').textContent + ' | ' + document.querySelector('#over h2').textContent));
  await page.evaluate(() => window.__game.start());
  await page.waitForTimeout(3000);
  console.log('orbs per chunk:', await page.evaluate(() => window.__game.world.chunks.map((c) => c.orbs.length).join(',')), '| gates:', await page.evaluate(() => window.__game.world.chunks.map((c) => c.rings.length).join(',')));
  await page.keyboard.press('Space'); await page.waitForTimeout(300);
  console.log('after Space ->', await mode(page), '| pause panel visible:', await page.evaluate(() => !document.getElementById('pause').classList.contains('hidden')));
  await page.keyboard.press('Space'); await page.waitForTimeout(300);
  console.log('after Space again ->', await mode(page));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  console.log('after Esc ->', await mode(page));
  await page.keyboard.press('Space'); await page.waitForTimeout(200);
  // hard keyboard turn: the mid-body and tail should whip about
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2200);
  console.log('turn state:', await page.evaluate(() => { const S = window.__game.S; return JSON.stringify({ vx: +S.vx.toFixed(1), swing: +S.swing.toFixed(2), mode: S.mode }); }));
  await shot('turn');
  await page.keyboard.up('KeyD');
});
await run('neck', 1280, 720, async (page, shot) => {
  await page.evaluate(() => { const g = window.__game; g.start(); Object.defineProperty(g.S, 'camBlend', { get: () => 0, set: () => {} }); g.S.dbgForce = true; g.S.dbgA = 1.5; g.S.dbgRad = 18; g.S.dbgH = 2; });
  await page.waitForTimeout(2500);
  for (let i = 0; i < 14; i++) { await page.mouse.move(640, i % 2 ? 90 : 640); await page.waitForTimeout(110); if (i === 6) await shot('a'); if (i === 11) await shot('b'); }
});
await run('tall', 517, 960, async (page, shot) => {
  await page.evaluate(() => { const g = window.__game; g.start(); g.S.mouseT = -1e9; g.S.tx = 30; g.S.ty = 60; });
  await page.waitForTimeout(6000);
  await shot('wall');
});
