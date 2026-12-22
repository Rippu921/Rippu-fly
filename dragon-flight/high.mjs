// fly high above a dense field of spires and look down (rings of ink around spire tops?)
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1');
await page.waitForTimeout(2000);
await page.evaluate(() => { const g = window.__game; document.querySelector('.mode[data-m="1"]').click(); g.start(); g.teleport(12500); g.S.invuln = 1e9; g.S.ty = 190; g.S.y = 190; });
for (let i = 0; i < 12; i++) {
  await page.evaluate(() => { const g = window.__game, S = g.S; S.tx = 0; S.ty = 190; S.mouseT = -1e9; });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/high/${String(i).padStart(2, '0')}.png` });
}
await browser.close();
console.log('done');
