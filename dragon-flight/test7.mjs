// close-ups: legs (hind longer), hind "fin" pose, front pad pinch, ring fill (gear-up / rewind), belly marks, whiskers
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const shots = resolve(root, 'shots');
mkdirSync(shots, { recursive: true });
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (n) => !only.length || only.includes(n);

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
await page.goto(pathToFileURL(resolve(root, 'dist/index.html')).href + '?q=1&start=0');
await page.waitForTimeout(2000);
const ev = (fn, arg) => page.evaluate(fn, arg);
await ev(() => { const g = window.__game; document.querySelector('.mode[data-m="1"]').click(); g.start(); g.teleport(2600); g.S.invuln = 1e9; document.getElementById('toast').classList.remove('show'); });
await page.waitForTimeout(800);

const stepN = (n) => ev((n) => { const g = window.__game; for (let i = 0; i < n; i++) { g.S.invuln = 1e9; g.S.mouseT = -1e9; g.step(1 / 60); } }, n);
const cam = async (target, off, name) => {
  await ev(([target, off]) => {
    const g = window.__game, V = g.camera.position.constructor, o = new V();
    g.S.mode = 'paused';
    const u = g.pipe.post.uniforms; u.uCloud.value = 0; u.uFade.value = 1; u.uFlash.value = 0;
    document.getElementById('marker').classList.add('hidden'); document.getElementById('toast').classList.remove('show');
    g.dragon.root.updateMatrixWorld(true);
    if (target === 'ring') g.dragon.legs[0].ring.getWorldPosition(o);
    else if (target === 'front') g.dragon.legs[0].wrist.getWorldPosition(o);
    else if (target === 'hind') g.dragon.legs[2].wrist.getWorldPosition(o);
    else if (target === 'hindR') g.dragon.legs[3].wrist.getWorldPosition(o);
    else if (target === 'mid') o.copy(g.dragon.legs[0].wrist.getWorldPosition(new V())).lerp(g.dragon.legs[2].wrist.getWorldPosition(new V()), 0.5);
    else if (target === 'belly') g.dragon.belly[0].m.getWorldPosition(o);
    else if (target === 'cloaca') g.dragon.belly[1].m.getWorldPosition(o);
    else if (target === 'head') g.dragon.head.getWorldPosition(o);
    else if (target === 'tail') o.copy(g.dragon.spine[30]);
    g.camera.position.set(o.x + off[0], o.y + off[1], o.z + off[2]);
    g.camera.lookAt(o);
    g.camera.updateMatrixWorld();
  }, [target, off]);
  await page.waitForTimeout(450);
  await page.screenshot({ path: resolve(shots, name + '.png') });
  console.log('shot', name);
};
const play = () => ev(() => { window.__game.S.mode = 'playing'; });

if (want('legs')) {
  await stepN(30);
  await cam('mid', [26, 2, 0], 't7-legs-side');
  await cam('mid', [0, 16, 30], 't7-legs-behind');
  await cam('mid', [-26, -3, 0], 't7-legs-left');
  await play();
}
if (want('fin')) {
  await ev(() => { const d = window.__game.dragon; d.stream.on = true; d.stream.left = 999; });
  await stepN(120);
  await cam('hindR', [16, 3, 4], 't7-fin-side');
  await cam('hindR', [0, 12, 20], 't7-fin-behind');
  await cam('hindR', [0, -14, 2], 't7-fin-below');
  await ev(() => { const d = window.__game.dragon; d.stream.on = false; d.stream.left = 999; });
  await play(); await stepN(120);
  await cam('hindR', [16, 3, 4], 't7-nofin-side');
  await play();
}
if (want('pinch')) {
  await ev(() => { const l = window.__game.dragon.legs[0]; l.act = { kind: 1, t: 0, dur: 1.2, reps: 2, next: 0, amp: 0, freq: 2 }; });
  await stepN(36);
  await cam('front', [5, -3, 9], 't7-pinch-a');
  await stepN(9);
  await cam('front', [5, -3, 9], 't7-pinch-b');
  await play();
}
if (want('fill')) {
  await stepN(40);
  await ev(() => { const g = window.__game; g.S.wind = 0.9; g.addWind(0.2); });   // gear-up
  await stepN(14);
  await cam('ring', [3.5, -3.5, 2.5], 't7-fill-gear');
  await stepN(40);
  await cam('ring', [0.5, -6, 0.5], 't7-fill-gear2');
  await play(); await stepN(80);
  await ev(() => { window.__game.tryRewind(); });
  await stepN(20);
  await cam('ring', [3.5, -3.5, 2.5], 't7-fill-rewind');
  await play(); await stepN(200);
  await cam('ring', [3.5, -3.5, 2.5], 't7-fill-off');
  await play();
}
if (want('belly')) {
  await stepN(20);
  await cam('belly', [0, -7, 0.01], 't7-navel');
  await cam('cloaca', [0, -7, 0.01], 't7-cloaca');
  await cam('tail', [0, -16, 6], 't7-belly-wide');
  await play();
}
if (want('whisk')) {
  await ev(() => { const S = window.__game.S; S.tx = 55; S.ty = 150; });
  await stepN(45);
  await cam('head', [7, 4, -13], 't7-whisk-right');
  await ev(() => { const S = window.__game.S; S.tx = -55; S.ty = 10; });
  await stepN(45);
  await cam('head', [-7, -2, -13], 't7-whisk-left');
  await play();
}
await browser.close();
