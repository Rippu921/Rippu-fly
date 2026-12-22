// One-off helper (round 12): list vetted session start distances for START_SPOTS in src/main.js.
// A spot qualifies when the straight corridor ahead of it (centre line, y = 52, clearance radius 6 m) is free
// of terrain / spires / arches for at least 320 m and it sits in the stable part of a time-of-day palette.
// Re-run it whenever world.js changes the layout, then paste the printed array into src/main.js.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(new URL('../dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(1500);
const res = await page.evaluate(() => {
  const g = window.__game, w = g.world;
  const clearRun = (z) => { let d = 0; for (; d <= 400; d += 5) { const zz = z - d; if (w.collide(g.pathX(zz), 52, zz, 6)) break; } return d; };
  const palettes = [];
  for (let p = 0; p < 4; p++) {
    const row = [];
    for (let z = p * 2600 + 100; z <= p * 2600 + 1800; z += 20) { g.teleport(z); const c = clearRun(z); if (c >= 320) row.push([z, c]); }
    const kept = [];
    for (const [z, c] of row) if (!kept.length || z - kept[kept.length - 1][0] >= 140) kept.push([z, c]);
    palettes.push({ palette: p, qualified: row.length, kept });
  }
  // wall-collision fingerprint at the classic start: grid of collide(x, 52, z, 1.1) probes plus spire edge probes
  g.teleport(0);
  let hits = 0, total = 0, edgeOk = 0, edgeBad = 0;
  for (let z = 0; z >= -1200; z -= 6) for (let lx = -60; lx <= 60; lx += 2) { total++; if (w.collide(g.pathX(z) + lx, 52, z, 1.1)) hits++; }
  for (const c of w.chunks) for (const o of c.cols) {
    if (o.kind !== 0) continue;
    const y = (o.y0 + o.y1) / 2, inside = w.collide(o.x + o.r + 1.1 - 0.05, y, o.z, 1.1), outside = w.collide(o.x + o.r + 1.1 + 0.05, y, o.z, 1.1);
    if (inside && !outside) edgeOk++; else edgeBad++;
  }
  return { palettes, wall: { hits, total, spires: edgeOk + edgeBad, edgeOk, edgeBad }, pickup: g.tune.ORB_PICK };
});
console.log(JSON.stringify(res));
await browser.close();
