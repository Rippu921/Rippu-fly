// Diagnostic: (1) does the title / pause / over panel fit a phone-landscape viewport without scrolling,
// and is the start button inside the visible panel? (2) after pause -> home, is the world frozen, does the
// camera stay behind the dragon, and what does the water / wind bed do?
//   node diag-mobile.mjs [tag]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const tag = process.argv[2] || 'base';
const browser = await chromium.launch({
  executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
mkdirSync(resolve('shots'), { recursive: true });
const base = new URL('./dist/index.html', import.meta.url).href + '?q=1';
const errors = [];

function measure({ id, btnId }) {
  const p = document.getElementById(id), b = document.getElementById(btnId);
  const pr = p.getBoundingClientRect(), br = b.getBoundingClientRect(), cs = getComputedStyle(p);
  const se = document.scrollingElement;
  return {
    vw: innerWidth, vh: innerHeight,
    docScroll: se.scrollHeight - se.clientHeight,
    panelScroll: p.scrollHeight - p.clientHeight,
    panelTop: Math.round(pr.top), panelBottom: Math.round(pr.bottom), panelH: Math.round(pr.height),
    btnTop: Math.round(br.top), btnBottom: Math.round(br.bottom),
    btnVisible: br.top >= Math.max(0, pr.top) && br.bottom <= Math.min(innerHeight, pr.bottom),
    overflowY: cs.overflowY, touchAction: cs.touchAction,
  };
}

// ---------- 1) layout on several viewports ----------
const sizes = [[844, 390], [800, 360], [915, 412], [667, 375], [740, 360], [390, 844], [1024, 600], [1280, 720]];
const layout = [];
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', (e) => errors.push(`${w}x${h}: ${e.message}`));
  await page.goto(base);
  await page.waitForTimeout(1200);
  const title = await page.evaluate(measure, { id: 'title', btnId: 'btnStart' });
  await page.screenshot({ path: resolve('shots', `diag-${tag}-title-${w}x${h}.png`) });
  await page.evaluate(() => window.__game.start());
  await page.waitForTimeout(300);
  const hud = await page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) }; };
    const tl = r('#hud .tl'), tr = r('#hud .tr'), bl = r('#hud .bl'), sk = r('#btnSkill');
    const hit = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    return { tl, tr, bl, sk, topOverlap: hit(tl, tr), bottomOverlap: hit(bl, sk), offRight: bl ? bl.r - innerWidth : 0 };
  });
  await page.evaluate(() => window.__game.pause());
  await page.waitForTimeout(200);
  const pause = await page.evaluate(measure, { id: 'pause', btnId: 'btnResume' });
  await page.evaluate(() => { const g = window.__game; g.home(); g.gameOver(); });
  await page.waitForTimeout(200);
  const over = await page.evaluate(measure, { id: 'over', btnId: 'btnAgain' });
  layout.push({ size: `${w}x${h}`, title, hud, pause, over });
  await ctx.close();
}

// ---------- 2) pause -> home: world, camera, audio ----------
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.setDefaultNavigationTimeout(60000);
page.on('pageerror', (e) => errors.push(`pause-home: ${e.message}`));
await page.goto(base);
await page.waitForTimeout(1200);
const snap = () => page.evaluate(() => {
  const g = window.__game, S = g.S, cam = g.camera, d = g.dragon;
  cam.updateMatrixWorld();
  const rel = cam.position.clone().sub(d.spine[0]);
  const ahead = rel.dot(d.fwd);                       // > 0: camera in front of the dragon (face view); < 0: chase view
  return {
    mode: S.mode, canContinue: S.canContinue, btn: document.getElementById('btnStart').textContent,
    z: +S.z.toFixed(2), y: +S.y.toFixed(2), t: +S.t.toFixed(3), speed: +S.speed.toFixed(2),
    cam: cam.position.toArray().map((v) => +v.toFixed(2)), camQ: cam.quaternion.toArray().map((v) => +v.toFixed(4)),
    head: d.spine[0].toArray().map((v) => +v.toFixed(2)), cameraAheadOfDragon: +ahead.toFixed(1),
    windGain: g.sfx.windG ? +g.sfx.windG.gain.value.toFixed(4) : null, windMul: g.sfx.windMul, sfxState: g.sfx.state,
  };
});
await page.click('#btnStart');
await page.evaluate(() => { const g = window.__game, S = g.S; for (let i = 0; i < 150; i++) { S.invuln = 1e9; S.mouseT = 1e12; S.mx = 0; S.my = 0.3; g.step(1 / 60); } });
await page.waitForTimeout(1200);
const playing = await snap();
await page.evaluate(() => window.__game.pause());
await page.waitForTimeout(1500);
const paused = await snap();
await page.evaluate(() => window.__game.home());
await page.waitForTimeout(1500);
const home1 = await snap();
await page.waitForTimeout(2000);
const home2 = await snap();
await page.screenshot({ path: resolve('shots', `diag-${tag}-home-after-pause.png`) });
await ctx.close();

const frozen = home1.z === home2.z && home1.y === home2.y && home1.t === home2.t && JSON.stringify(home1.cam) === JSON.stringify(home2.cam) && JSON.stringify(home1.camQ) === JSON.stringify(home2.camQ) && JSON.stringify(home1.head) === JSON.stringify(home2.head);
console.log(JSON.stringify({ tag, layout, playing, paused, home1, home2, frozenAfterHome: frozen, errors }, null, 2));
await browser.close();
