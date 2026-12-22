// numeric checks: front-paw actions (wiggle / pinch), hind "fin" duty cycle, whisker clearance, puff distance
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(2000);
const res = await page.evaluate(() => {
  const g = window.__game, d = g.dragon, S = g.S;
  document.querySelector('.mode[data-m="1"]').click();
  g.start(); g.S.invuln = 1e9;
  const f = d.legs.filter((l) => l.front), h = d.legs.filter((l) => !l.front);
  const acts = f.map(() => ({ wiggle: 0, pinch: 0, last: 9, lastKind: 0 })), maxZ = f.map(() => 0), maxCurl = f.map(() => 0);
  let finTime = 0, finSwitches = 0, lastOn = d.stream.on, secs = 120, minBody = 1e9, minHead = 1e9, minPuff = 1e9, minSpine = 1e9;
  const V = g.camera.position.constructor;
  const bodyR = (s) => (s < 0.14 ? 1.35 + (1.95 - 1.35) * (s / 0.14) : s < 0.5 ? 1.95 + (1.8 - 1.95) * ((s - 0.14) / 0.36) : 1.8 + (0.34 - 1.8) * Math.pow((s - 0.5) / 0.5, 1.25));
  const HEAD = [[0, 0.2, 0, 2.0, 1.8, 2.2], [0, 0.1, -1.9, 1.5, 1.4, 1.6], [0, -0.15, 2.9, 1.5, 1.1, 2.3], [0, 0.02, 4.6, 1.16, 0.92, 0.98]];
  const wp = new V(), lp = new V();
  for (let i = 0; i < secs * 60; i++) {
    // steer hard in all directions, also vertically (worst case for the neck and the whiskers)
    S.tx = 55 * Math.sin(i / 37); S.ty = 90 + 80 * Math.sin(i / 23); S.mouseT = -1e9; S.invuln = 1e9;
    g.step(1 / 60);
    if (d.stream.on) finTime += 1 / 60;
    if (d.stream.on !== lastOn) { finSwitches++; lastOn = d.stream.on; }
    f.forEach((l, k) => {
      if (l.act.t < acts[k].last) acts[k][l.act.kind === 0 ? 'wiggle' : 'pinch']++;
      acts[k].last = l.act.t; acts[k].lastKind = l.act.kind;
      maxZ[k] = Math.max(maxZ[k], Math.abs(l.wrist.rotation.z));
      for (const T of l.toes) maxCurl[k] = Math.max(maxCurl[k], Math.abs(T.toe.rotation.y - T.a));
    });
    if (i % 3 === 0) {
      d.head.updateMatrixWorld(true);
      for (const w of d.whisk) for (let j = 1; j < w.pts.length; j++) {
        wp.copy(w.pts[j]).applyMatrix4(d.head.matrixWorld);
        let best = 1e9, bi = 0;
        for (let q = 0; q < d.spine.length; q++) { const d2 = wp.distanceToSquared(d.spine[q]); if (d2 < best) { best = d2; bi = q; } }
        minBody = Math.min(minBody, Math.sqrt(best) - bodyR(bi / (d.spine.length - 1)));
        lp.copy(w.pts[j]);
        for (const e of HEAD) { const ex = (lp.x - e[0]) / e[3], ey = (lp.y - e[1]) / e[4], ez = (lp.z - e[2]) / e[5]; minHead = Math.min(minHead, Math.sqrt(ex * ex + ey * ey + ez * ez)); }
      }
      for (const o of g.puffs.it) if (o.life > 0.05) minPuff = Math.min(minPuff, Math.hypot(o.x - g.camera.position.x, o.y - g.camera.position.y, o.z - g.camera.position.z));
      // neck: distance from the skull's back to the first spine ring
      minSpine = Math.min(minSpine, d.spine[0].distanceTo(d.head.position));
    }
  }
  return {
    secs, frontActions: acts, frontMaxWristZ: maxZ.map((v) => +v.toFixed(2)), frontMaxToeSqueeze: maxCurl.map((v) => +v.toFixed(2)),
    finSeconds: +finTime.toFixed(1), finSwitches, hindFin: h.map((l) => +l.fin.toFixed(2)),
    whiskerMinBodyClearance: +minBody.toFixed(2), whiskerMinHeadScaled: +minHead.toFixed(2), puffMinCamDist: +minPuff.toFixed(1), neckMin: +minSpine.toFixed(2),
  };
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
