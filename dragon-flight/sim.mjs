// headless logic simulation: fast-forward the game with a simple bot, report stats
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 400)); });
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1');
await page.waitForTimeout(1500);
const res = await page.evaluate(async ([policy, secs]) => {
  const g = window.__game, S = g.S;
  if (policy === 'title') { /* stay on the title screen */ } else { if (policy.endsWith('+casual')) document.querySelector('.mode[data-m="1"]').click(); g.start(); }
  const pol = policy.replace('+casual', '');
  const dt = 1 / 60, log = [];
  let crashes = 0, lastLives = S.lives, maxSpeed = 0, t0 = performance.now();
  for (let i = 0; i < secs * 60; i++) {
    // bot: steer to the nearest orb ahead, else cruise mid-canyon
    let best = null, bd = 1e9;
    for (const c of g.world.chunks) for (const o of c.orbs) { if (o.taken) continue; const dz = S.z - o.z; if (dz > 4 && dz < 70) { const d = dz + Math.abs(o.x - (S.lx + 0)) * 0.5; if (d < bd) { bd = d; best = o; } } }
    if (pol === 'orb' && best) { S.tx = best.x - g.pathX(best.z); S.ty = best.y; S.mouseT = -1e9; }
    else if (pol === 'lazy') { S.tx = 0; S.ty = 45; S.mouseT = -1e9; }
    else if (pol === 'wild') { S.tx = 45 * Math.sin(i / 90); S.ty = 60 + 50 * Math.sin(i / 57); S.mouseT = -1e9; }
    if (S.mode !== 'playing') break;
    g.step(dt);
    if (S.lives < lastLives) { crashes++; log.push({ t: +(i / 60).toFixed(1), z: +S.z.toFixed(0), y: +S.y.toFixed(0), lx: +S.lx.toFixed(0) }); lastLives = S.lives; }
    maxSpeed = Math.max(maxSpeed, S.speed);
    if (i % 9000 === 0) log.push({ t: i / 60, dist: +S.dist.toFixed(0), orbs: S.orbs, gates: S.gates, lives: S.lives, ms: +((performance.now() - t0) / (i + 1)).toFixed(3) });
  }
  return { policy, secs, mode: S.mode, dist: +S.dist.toFixed(0), orbs: S.orbs, gates: S.gates, lives: S.lives, crashes, maxSpeed: +maxSpeed.toFixed(1), log };
}, [process.argv[2] || 'orb', +(process.argv[3] || 150)]);
console.log(JSON.stringify(res).replace(/\},\{/g, '},\n{'));
await browser.close();
