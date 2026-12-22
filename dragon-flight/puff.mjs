// how does a trailing cloud puff look when it drifts right in front of the lens?
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1');
await page.waitForTimeout(2000);
await page.evaluate(() => { const g = window.__game; document.querySelector('.mode[data-m="1"]').click(); g.start(); g.teleport(12500); g.S.invuln = 1e9; });
await page.waitForTimeout(2500);
const st = await page.evaluate(() => { const g = window.__game; g.S.mode = 'paused'; document.getElementById('toast').classList.remove('show'); document.getElementById('marker').classList.add('hidden'); g.pipe.post.uniforms.uCloud.value = 0; return 1; });
for (const [name, d] of [['a-3', 3], ['b-6', 6], ['c-10', 10]]) {
  await page.evaluate((d) => {
    const g = window.__game, c = g.camera, V = c.position.constructor;
    const fwd = new V(); c.getWorldDirection(fwd);
    const p = c.position.clone().addScaledVector(fwd, d);
    const puffs = g.puffs;
    for (const it of puffs.it) { it.life = 0; }
    puffs.spawn(p.x, p.y - 0.5, p.z, 1.0, 0, 0, 0, 2.5);
    puffs.update(0.5);
  }, d);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/puff-${name}.png` });
}
await browser.close();
console.log('done');
