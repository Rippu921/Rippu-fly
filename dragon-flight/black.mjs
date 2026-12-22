// fly a bot through dense-obstacle areas and save frames (to look for big ink blobs)
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const z0 = +(process.argv[2] || 9000), N = +(process.argv[3] || 50);
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1');
await page.waitForTimeout(2000);
await page.evaluate((z) => { const g = window.__game; document.querySelector('.mode[data-m="1"]').click(); g.start(); g.teleport(z); g.S.invuln = 1e9; }, z0);
for (let i = 0; i < N; i++) {
  await page.evaluate(() => {
    const g = window.__game, S = g.S;
    let best = null, bd = 1e9;
    for (const c of g.world.chunks) for (const o of c.orbs) { if (o.taken) continue; const dz = S.z - o.z; if (dz > 4 && dz < 70) { const d = dz; if (d < bd) { bd = d; best = o; } } }
    if (best) { S.tx = best.x - g.pathX(best.z); S.ty = best.y; } else { S.tx = 30 * Math.sin(S.t); S.ty = 60; }
    S.mouseT = -1e9;
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `shots/black/${String(i).padStart(3, '0')}.png` });
}
await browser.close();
console.log('done');
