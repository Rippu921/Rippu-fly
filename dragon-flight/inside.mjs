// put the camera inside / right next to obstacles to look for ink blobs
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1');
await page.waitForTimeout(2000);
await page.evaluate(() => { const g = window.__game; document.querySelector('.mode[data-m="1"]').click(); g.start(); g.teleport(1500); });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const g = window.__game, out = [];
  for (const c of g.world.chunks) for (const o of c.cols) out.push({ ...o, cz: c.index });
  return out;
});
console.log('obstacles near', info.length, JSON.stringify(info.slice(0, 6)));
let n = 0;
for (const o of info.slice(0, 14)) {
  const views = o.kind === 0
    ? [['in', o.x, (o.y0 + o.y1) / 2, o.z + 0.01], ['near', o.x + o.r + 2.5, o.y0 + (o.y1 - o.y0) * 0.5, o.z + 4], ['top', o.x + 3, o.y1 + 6, o.z + 6]]
    : [['in', o.x, o.y, o.z + 0.01], ['near', o.x + o.r + 2, o.y + 1, o.z + 3]];
  for (const [name, x, y, z] of views) {
    await page.evaluate(([x, y, z]) => { const g = window.__game; g.S.mode = 'paused'; g.pipe.post.uniforms.uCloud.value = 0; g.pipe.post.uniforms.uFade.value = 1; document.getElementById('toast').classList.remove('show'); document.getElementById('marker').classList.add('hidden'); g.camera.position.set(x, y, z); g.camera.lookAt(x + 0.3, y - 0.2, z - 20); g.camera.updateMatrixWorld(); }, [x, y, z]);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `shots/inside/${String(n).padStart(2, '0')}-${o.kind ? 'arch' : 'spire'}-${name}.png` });
    n++;
  }
}
await browser.close();
console.log('done', n);
