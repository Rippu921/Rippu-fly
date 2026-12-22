// high-score semantics (round 13): "本次启动游戏后的最高分" resets on every page open; "椎普上次游历的最高分"
// shows 106905 until a run ends, then the score of the last finished run (kept across reopening).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
mkdirSync(resolve('shots'), { recursive: true });
const url = new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0';
const wait = (ms) => page.waitForTimeout(ms);
const read = () => page.evaluate(() => {
  const g = window.__game, S = g.S;
  return {
    best: S.best, prevBest: S.prevBest,
    bestDom: document.getElementById('best').textContent, prevDom: document.getElementById('prevBest').textContent,
    oBestDom: document.getElementById('oBest').textContent, oPrevDom: document.getElementById('oPrevBest').textContent,
    titlePrev: document.querySelector('#title .best.prev').textContent.trim(),
    titleNow: document.querySelector('#title .best.now').textContent.trim(),
    overPrev: document.querySelector('#over .best.prev').textContent.trim(),
    overNow: document.querySelector('#over .best.now').textContent.trim(),
    stored: localStorage.getItem('zhuipu-last-score'),
  };
});

await page.goto(url); await wait(1200);
const fresh = await read();
await page.screenshot({ path: resolve('shots', 'hs-title-first-open.png') });

// First run in this page: 225 points -> the line becomes 225 even though the preset was 106905.
await page.evaluate(() => { const g = window.__game; g.start(); g.S.dist = 120; g.S.bonus = 105; g.gameOver(); });
await wait(300);
const firstRun = await read();
await page.screenshot({ path: resolve('shots', 'hs-over-first-run.png') });

// New run in the same page keeps the per-launch best; a higher score raises it.
await page.click('#btnAgain'); await wait(250);
const afterAgain = await read();
await page.evaluate(() => { const g = window.__game; g.S.dist = 1000; g.S.bonus = 60000; g.gameOver(); });
await wait(300);
const higherRun = await read();

// Reopening: the per-launch best is 0 again, the last finished run (61000) is carried over.
await page.reload(); await wait(1500);
const reopened = await read();

// A lower run after reopening replaces it (it is the last journey, not a maximum).
await page.evaluate(() => { const g = window.__game; g.start(); g.S.dist = 40; g.S.bonus = 60; g.gameOver(); });
await wait(300);
const lowerRun = await read();
await page.reload(); await wait(1500);
const reopened2 = await read();

const out = { fresh, firstRun, afterAgain, higherRun, reopened, lowerRun, reopened2 };
console.log(JSON.stringify(out, null, 2));
const checks = {
  firstOpenShowsPreset: fresh.best === 0 && fresh.prevBest === 106905 && fresh.prevDom === '106905' && fresh.bestDom === '0' && fresh.titlePrev === '椎普上次游历的最高分：106905' && fresh.stored === null,
  labelRenamed: fresh.titleNow === '本次启动游戏后的最高分 0' && fresh.overNow === '本次启动游戏后的最高分 0',
  deathShowsRunScore: firstRun.best === 225 && firstRun.prevBest === 225 && firstRun.oBestDom === '225' && firstRun.oPrevDom === '225' && firstRun.prevDom === '225' && firstRun.overPrev === '椎普上次游历的最高分：225' && firstRun.stored === '225',
  samePageKeepsBest: afterAgain.best === 225 && afterAgain.prevBest === 225,
  higherRunUpdatesBoth: higherRun.best === 61000 && higherRun.prevBest === 61000 && higherRun.oBestDom === '61000' && higherRun.oPrevDom === '61000',
  reopenResetsLaunchBest: reopened.best === 0 && reopened.bestDom === '0' && reopened.prevBest === 61000 && reopened.prevDom === '61000',
  lowerRunReplacesPrev: lowerRun.best === 100 && lowerRun.prevBest === 100 && lowerRun.oPrevDom === '100' && reopened2.prevBest === 100,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
