import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const exe = (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe');
const shots = resolve(root, 'shots');
mkdirSync(shots, { recursive: true });
const query = process.argv[2] || '';
const tag = process.argv[3] || 'a';
const W = +(process.env.W || 1280), H = +(process.env.H || 720);

const browser = await chromium.launch({
  executablePath: exe,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', (m) => { if (m.type() !== 'log' || process.env.VERBOSE) console.log('[console]', m.type(), m.text().slice(0, 600)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
const url = pathToFileURL(resolve(root, 'dist/index.html')).href + (query ? '?' + query + '&start=0' : '?start=0');
await page.goto(url);
const shot = async (name) => { await page.screenshot({ path: resolve(shots, `${tag}-${name}.png`) }); console.log('shot', name); };
const st = () => page.evaluate(() => { const g = window.__game; if (!g) return null; const S = g.S; return { mode: S.mode, z: +S.z.toFixed(0), y: +S.y.toFixed(1), lx: +S.lx.toFixed(1), dist: +S.dist.toFixed(0), orbs: S.orbs, gates: S.gates, lives: S.lives, speed: +S.speed.toFixed(1), calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; });

const wait = (ms) => page.waitForTimeout(ms);
const steps = (process.env.STEPS || 'title,play1,play2,play3').split(',');
if (steps.includes('title')) { await wait(4000); console.log(await st()); await shot('title'); }
if (steps.includes('play1')) {
  await page.evaluate(() => window.__game.start());
  await wait(6000); console.log(await st()); await shot('play1');
}
if (steps.includes('play2')) {
  await page.mouse.move(W * 0.3, H * 0.35); await wait(5000); console.log(await st()); await shot('play2');
}
if (steps.includes('play3')) {
  await page.keyboard.down('Space'); await page.mouse.move(W * 0.7, H * 0.55); await wait(5000); await page.keyboard.up('Space');
  console.log(await st()); await shot('play3');
}
if (steps.includes('face')) {
  const set = (a, rad, fur, off = 0) => page.evaluate(([a, rad, fur, off]) => {
    document.getElementById('title').classList.add('hidden');
    const g = window.__game; g.S.dbgRad = rad; g.S.dbgA = a; g.S.dbgOff = off;
    g.dragon.root.traverse((o) => { if (o.geometry === g.dragon.FUR) o.visible = fur; });
  }, [a, rad, fur, off]);
  await set(0.5, 13, true); await wait(2500); await shot('face1');
  await set(0.5, 13, false); await wait(800); await shot('face2-nofur');
  await set(-0.9, 15, true); await wait(2500); await shot('face3');
  await set(1.6, 15, true); await wait(2500); await shot('face4-side');
  await set(3.1, 18, true); await wait(2500); await shot('face5-back');
}
if (steps.includes('tour')) {
  await page.evaluate(() => window.__game.start());
  for (const [name, z] of [['noon', 2600], ['sunset', 5300], ['night', 7900]]) {
    await page.evaluate((z) => { const g = window.__game; g.teleport(z); g.S.invuln = 99; }, z);
    await wait(5000); console.log(name, await st()); await shot('tour-' + name);
  }
}
if (steps.includes('panels')) {
  await page.evaluate(() => { const g = window.__game; g.start(); });
  await wait(2500); await page.evaluate(() => window.__game.pause()); await wait(600); await shot('pause');
  await page.evaluate(() => { const g = window.__game; g.resume(); g.S.dist = 1234; g.S.orbs = 56; g.S.gates = 7; g.gameOver(); });
  await wait(3500); await shot('over');
}
if (steps.includes('rewind')) {
  await page.evaluate(() => { const g = window.__game; g.start(); });
  await wait(4000);
  await page.evaluate(() => { const g = window.__game; g.S.invuln = 0; g.crash(); g.tryRewind(); });
  await wait(450); await shot('rewind');
}
await browser.close();
