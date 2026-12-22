// Music checks for round 4: manual/homepage picks are library-only (no 默认BGM); a natural track end
// may hand over to 默认BGM only at night (35% chance); 默认BGM never chains into itself; plus the
// existing music chain checks (cloud low-pass, pause, random hand-over, new run, decode, RMS).
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: (process.env.BROWSER_PATH || 'C:/Program Files/CentBrowser/Application/chrome.exe'), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console]', m.type(), m.text().slice(0, 300)); } });
await page.goto(new URL('./dist/index.html', import.meta.url).href + '?q=1&start=0');
await page.waitForTimeout(2500);
const ev = (fn, arg) => page.evaluate(fn, arg);
const rms = () => ev(() => { const s = window.__game.sfx; if (!s.an) { s.an = s.ctx.createAnalyser(); s.an.fftSize = 2048; s.duckGain.connect(s.an); } const d = new Float32Array(2048); s.an.getFloatTimeDomainData(d); let q = 0; for (const v of d) q += v * v; return +Math.sqrt(q / d.length).toFixed(4); });
const info = () => ev(() => { const s = window.__game.sfx, g = window.__game; return JSON.stringify({ ctx: s.ctx && s.ctx.state, state: s.state, musicGain: s.musicGain && +s.musicGain.gain.value.toFixed(3), wind: s.windG && +s.windG.gain.value.toFixed(4), windMul: s.windMul, cutoff: s.musicFilter && Math.round(s.musicFilter.frequency.value), cur: s.cur && `${s.cur.artist} — ${s.cur.title}`, defaultOn: s.defaultOn, night: s.night, bar: document.getElementById('btnNext').textContent.trim(), mode: g.S.mode }); });
const title = () => ev(() => { const s = window.__game.sfx; return s.cur ? s.cur.title : '(none)'; });
const settle = () => page.waitForFunction(() => { const s = window.__game.sfx; return !!s.cur && !s.loading; }, null, { timeout: 40000 });
// The 40 unpicked draws below leave the shuffle bag anywhere, and a draw that lands on the track that is
// already playing is a no-op in playTrack() ("already playing"). Keep that track out of the bag before each
// 换一首 / new-run draw: the test is about "library track, never 默认BGM", not about bag alignment.
const freshBag = () => ev(() => { const s = window.__game.sfx; s.lib.bag = s.lib.pool.filter((t) => t !== s.cur).map((t) => t.id); });
const out = {};

out.pool = await ev(() => window.__game.sfx.lib.pool.map((t) => t.title));
out.beforeGesture = JSON.parse(await info());

// first gesture: library track only (the homepage must not be able to select 默认BGM)
await page.click('#btnNext'); await settle(); await page.waitForTimeout(2500);
out.firstGesture = { ...JSON.parse(await info()), rms: await rms() };
out.firstTitle = await title();
out.poolNoDefault = await ev(() => { const l = window.__game.sfx.lib; const picked = []; for (let i = 0; i < 40; i++) picked.push(l.pick().title); return { picked, defaultCount: picked.filter((x) => x === '默认BGM').length }; });

// manual 换一首 x3: never default
out.manual = [];
for (let i = 0; i < 3; i++) {
  const p = await title();
  await freshBag();
  await ev(() => document.getElementById('btnNext').click());
  await page.waitForFunction((p) => { const s = window.__game.sfx; return !!s.cur && !s.loading && s.cur.title !== p; }, p, { timeout: 40000 });
  await page.waitForTimeout(1200);
  out.manual.push(await title());
}

await page.click('#btnStart'); await settle(); await page.waitForTimeout(3000);
await ev(() => { window.__game.S.invuln = 1e9; });
out.afterStart = { ...JSON.parse(await info()), rms: await rms() };

// cloud muffle
await ev(() => { window.__game.world.cloudAt = () => 1; }); await page.waitForTimeout(900);
out.insideCloud = JSON.parse(await info());
await ev(() => { window.__game.world.cloudAt = () => 0; }); await page.waitForTimeout(900);
await page.keyboard.press('Space'); await page.waitForTimeout(1500);
out.paused = { ...JSON.parse(await info()), rms: await rms() };
await page.keyboard.press('Space'); await page.waitForTimeout(2000);
out.resumed = { ...JSON.parse(await info()), rms: await rms() };

// daytime natural end -> ordinary next library track, never default
await ev(() => { const g = window.__game, S = g.S; g.teleport(0); S.invuln = 1e9; S.mouseT = -1e9; S.tx = 0; S.ty = 140; S.y = 140; S.lx = 0; });
await page.waitForTimeout(500);
out.dayState = JSON.parse(await info());
const t0 = await title();
await ev(() => { const s = window.__game.sfx; if (s.cur.isDefault) s.defEnd = s.ctx.currentTime + 2.2; else s.inst.end = s.ctx.currentTime + 2.2; });
await page.waitForFunction((p) => { const s = window.__game.sfx; return !!s.cur && !s.loading && s.cur.title !== p; }, t0, { timeout: 40000 });
await page.waitForTimeout(1800);
out.dayEnd = { from: t0, to: await title(), state: JSON.parse(await info()) };

// night natural end, random=0.01 (< 0.35): switches to 默认BGM
await ev(() => { const g = window.__game, S = g.S; g.teleport(7800); S.invuln = 1e9; S.mouseT = -1e9; S.tx = 0; S.ty = 140; S.y = 140; S.lx = 0; });
await page.waitForTimeout(600);
out.nightState = { ...JSON.parse(await info()), timeName: await ev(() => document.getElementById('timeName').textContent) };
const beforeNightEnd = await title();
await ev(() => { window.__origRandom = Math.random; Math.random = () => 0.01; const s = window.__game.sfx; if (s.cur.isDefault) s.defEnd = s.ctx.currentTime + 2.2; else s.inst.end = s.ctx.currentTime + 2.2; });
await page.waitForFunction(() => { const s = window.__game.sfx; return !!s.cur && !s.loading && s.cur.isDefault && s.defaultOn; }, null, { timeout: 40000 });
await page.waitForTimeout(1200);
out.nightDefault = { from: beforeNightEnd, to: await title(), trackLabel: await ev(() => document.getElementById('trackName').textContent), state: JSON.parse(await info()) };

// 默认BGM 播完后即使仍在夜晚，也不允许连续默认：回到曲库曲目
await ev(() => { const s = window.__game.sfx; s.defEnd = s.ctx.currentTime + 2.2; });
await page.waitForFunction(() => { const s = window.__game.sfx; return !!s.cur && !s.loading && !s.cur.isDefault; }, null, { timeout: 40000 });
await page.waitForTimeout(1200);
out.afterDefault = { to: await title(), state: JSON.parse(await info()) };
await ev(() => { if (window.__origRandom) { Math.random = window.__origRandom; delete window.__origRandom; } });

// pure probability table: night+gamble only; no default when daytime / no gamble / after default
out.choice = await ev(() => {
  const s = window.__game.sfx;
  const nm = (t) => (t ? (t.isDefault ? '默认BGM' : 'library') : 'none');
  return {
    dayLow: nm(s.pickAfterEnd(false, 0.01, false)),
    nightLow: nm(s.pickAfterEnd(true, 0.01, false)),
    nightHigh: nm(s.pickAfterEnd(true, 0.99, false)),
    afterDefault: nm(s.pickAfterEnd(true, 0.01, true)),
    chance: window.__game.tune.NIGHT_DEFAULT_CHANCE,
  };
});

// new run after death: new library track, never default
const p1 = await title();
await freshBag();
await ev(() => { const g = window.__game; g.gameOver(); g.start(); });
await page.waitForFunction((p) => { const s = window.__game.sfx; return !!s.cur && !s.loading && s.cur.title !== p; }, p1, { timeout: 40000 });
out.newRun = { from: p1, to: await title() };
out.afterNewRun = JSON.parse(await info());

out.decode = await ev(async () => { const s = window.__game.sfx, a = []; for (const t of s.lib.tracks) { await s.lib.load(t, s.ctx, s.lib.tracks); a.push(`${t.title}: ${t.seconds.toFixed(0)}s gain x${t.norm.toFixed(2)} play ${t.startAt.toFixed(2)}–${t.endAt.toFixed(1)}s`); } return a; });
out.errors = errors;
console.log(JSON.stringify(out, null, 2));
const list = out.pool;
const checks = {
  poolLibraryOnly: list.length === 7 && !list.includes('默认BGM'),
  firstDrawLibrary: out.firstTitle !== '默认BGM' && out.firstGesture.cur && !out.firstGesture.cur.includes('默认BGM'),
  randomPicksExcludeDefault: out.poolNoDefault.defaultCount === 0 && out.poolNoDefault.picked.length === 40,
  manualNextExcludeDefault: out.manual.length === 3 && out.manual.every((t) => t !== '默认BGM'),
  noHomepageDefault: !out.beforeGesture.cur && out.beforeGesture.mode === 'title',
  startsWithAudio: out.afterStart.state === 'play' && out.afterStart.rms > 0.004,
  cloudMuffle: out.insideCloud.cutoff < out.afterStart.cutoff * 0.35,
  pauseDuck: out.paused.state === 'pause' && out.paused.windMul === 0.3 && out.paused.rms > 0.001 && out.resumed.state === 'play' && out.resumed.windMul === 1 && out.resumed.rms > 0.001,
  dayEndNoDefault: out.dayState.night === false && out.dayEnd.to !== '默认BGM' && out.dayEnd.to !== out.dayEnd.from,
  nightDetected: out.nightState.night === true && out.nightState.timeName === '月夜',
  nightEndDefault: out.nightDefault.to === '默认BGM' && out.nightDefault.state.defaultOn === true && out.nightDefault.trackLabel.includes('默认BGM') && out.nightDefault.trackLabel.includes('穿云越谷'),
  defaultEndsToLibrary: out.afterDefault.to !== '默认BGM' && out.afterDefault.state.defaultOn === false,
  choiceTable: out.choice.dayLow === 'library' && out.choice.nightLow === '默认BGM' && out.choice.nightHigh === 'library' && out.choice.afterDefault === 'library' && Math.abs(out.choice.chance - 0.35) < 1e-9,
  newRunLibrary: out.newRun.to !== '默认BGM' && out.newRun.to !== out.newRun.from,
  decodeAll: out.decode.length === 7 && out.decode.every((s) => !s.includes('NaN') && /:\s*[1-9]\d*s/.test(s)),
  noErrors: errors.length === 0,
};
console.log('checks', JSON.stringify(checks));
if (Object.values(checks).some((v) => !v)) process.exitCode = 1;
await browser.close();
