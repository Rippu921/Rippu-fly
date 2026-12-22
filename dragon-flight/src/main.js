import * as THREE from 'three';
import { clamp, lerp, smooth, damp, hex, pathX, pathDX, terrainH, halfWidth, WATER_Y } from './core.js';
import { G, Pipeline } from './shaders.js';
import { World, ORB_PICK } from './world.js';
import { Dragon, Puffs, TAIL_LAG_SEC } from './dragon.js';
import { Sfx, NIGHT_DEFAULT_CHANCE } from './audio.js';
import { WaterFx } from './splash.js';

const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const q = new URLSearchParams(location.search);
const LIFE_IMGS = ['__LIFE1__', '__LIFE2__', '__LIFE3__'];   // left -> right: happy, calm, dazed (fixed in round 9)

// ---------- renderer ----------
const canvas = $('c');
// A browser without WebGL2 (old Safari, WebGL switched off) would otherwise leave a dead page with no explanation.
function fatal(msg) {
  const box = document.createElement('div');
  box.id = 'fatal';
  box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100;width:min(520px,88vw);padding:18px 22px;background:#fffdf5;border:2.5px solid #2a2238;border-radius:18px;font-size:17px;line-height:1.7;text-align:center;box-shadow:4px 6px 0 rgba(42,34,56,.2)';
  box.textContent = msg;
  document.body.appendChild(box);
  $('title').classList.add('hidden');
}
const NO_WEBGL = '当前浏览器无法启用 WebGL2，三维画面无法运行。请换用较新的浏览器（Chrome、Edge、Firefox，或 macOS 12 / iOS 15 以上的 Safari），也可以在 Android 手机上安装 APK。';
let renderer = null;
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL2 unavailable');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  fatal(NO_WEBGL);
  throw e;
}
renderer.autoClear = false;
renderer.setClearColor(new THREE.Color().setRGB(0.5, 0.5, 0.5), 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 1, 3200);
const pipe = new Pipeline(renderer);
const world = new World(scene);
// ---------- session start (round 12) ----------
// Every page load begins at a different stretch of the canyon, so the layout and the time of day you open onto
// change each time. The course is deterministic per distance, and every candidate has a clear corridor ahead.
// `?start=<metres>` (or the older `?z=`) pins the start; the regression tests do that. All runs of one page load share the spot.
const START_Z = q.has('start') ? +q.get('start') || 0 : q.has('z') ? +q.get('z') || 0 : ((Math.random() * 4) | 0) * 2600 + 100 + 20 * ((Math.random() * 86) | 0);
const dragon = new Dragon(scene);
const puffs = new Puffs(scene);
const waterFx = new WaterFx(scene);
const sfx = new Sfx();
let quality = 1;
let touchMode = q.has('touch');
try { touchMode = touchMode || window.matchMedia('(pointer: coarse)').matches; } catch (e) { /* ignore */ }
document.documentElement.classList.toggle('touch', touchMode);   // hides the keyboard / mouse help on touch devices

// ---------- time-of-day palettes ----------
const PAL = [
  { name: '晨曦', top: '#7fb0e0', hor: '#ffd9b8', fog: '#f7dcc6', sun: '#fff0d0', glow: 1, elev: 16, az: 35, light: '#fff4e6', shadow: '#9a98c8', cl: '#fff4ea', cs: '#cdbfe0', ra: '#c8794f', rb: '#a8553a', rc: '#e0a36a', sand: '#e9c996', grass: '#93ad6b', water: '#6fb6c9', wl: '#a9dbe4', ridge: '#b98a8a', ink: '#2a2238', hatch: 1, stars: 0 },
  { name: '正午', top: '#4f93dc', hor: '#d3e9f6', fog: '#dcebf2', sun: '#ffffff', glow: 0.8, elev: 58, az: 60, light: '#ffffff', shadow: '#9aa6d6', cl: '#ffffff', cs: '#c5d3ee', ra: '#cf7a48', rb: '#b25c38', rc: '#e6ad6c', sand: '#efd29c', grass: '#8fb565', water: '#58b4cf', wl: '#b5e6ee', ridge: '#9a7f8f', ink: '#2a2238', hatch: 1, stars: 0 },
  { name: '黄昏', top: '#5a5fae', hor: '#ffa160', fog: '#f3ab82', sun: '#ffd9a0', glow: 1.2, elev: 10, az: -40, light: '#ffd0a8', shadow: '#8378b8', cl: '#ffd6b0', cs: '#a583bd', ra: '#c9683f', rb: '#9e4a35', rc: '#e0905a', sand: '#e6b07c', grass: '#8c9a62', water: '#6a8fc0', wl: '#ffc9a0', ridge: '#8a5a78', ink: '#2e1f33', hatch: 1, stars: 0.1 },
  { name: '月夜', top: '#131a40', hor: '#3d4d80', fog: '#35426e', sun: '#dfe8ff', glow: 0.45, elev: 42, az: 120, light: '#a9bbe8', shadow: '#5a6496', cl: '#b4c2ea', cs: '#5c6a9c', ra: '#8a5a52', rb: '#6a4048', rc: '#a07868', sand: '#a89888', grass: '#5c7268', water: '#34508c', wl: '#8fa8e0', ridge: '#2c3560', ink: '#12142a', hatch: 0.5, stars: 1 },
].map((p) => {
  const o = {};
  for (const k in p) o[k] = typeof p[k] === 'string' && p[k][0] === '#' ? hex(p[k]) : p[k];
  return o;
});
const PMAP = { top: 'uSkyTop', hor: 'uSkyHor', fog: 'uFogCol', sun: 'uSunCol', light: 'uLight', shadow: 'uShadow', cl: 'uCloudLit', cs: 'uCloudShade', ra: 'uRockA', rb: 'uRockB', rc: 'uRockC', sand: 'uSand', grass: 'uGrass', water: 'uWater', wl: 'uWaterLit', ridge: 'uRidge', ink: 'uInk' };
let stageName = '';
function applyPalette(d) {
  const L = PAL.length, p = (((d / 2600) % L) + L) % L, i = Math.floor(p), f = smooth(0.72, 1.0, p - i), a = PAL[i], b = PAL[(i + 1) % L];
  for (const k in PMAP) G[PMAP[k]].value.lerpVectors(a[k], b[k], f);
  G.uSunGlow.value = lerp(a.glow, b.glow, f);
  G.uStars.value = lerp(a.stars, b.stars, f);
  pipe.post.uniforms.uHatch.value = lerp(a.hatch, b.hatch, f);
  const el = (lerp(a.elev, b.elev, f) * Math.PI) / 180, az = (lerp(a.az, b.az, f) * Math.PI) / 180;
  G.uSunDir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
  stageName = (f < 0.5 ? a : b).name;
}

// ---------- state ----------
// Round 13: "椎普上次游历的最高分" is the score of the last finished run. Until a run has ended it shows the preset
// FIRST_PREV_BEST; every death replaces it with that run's score, kept under LAST_KEY so it survives reopening.
// "本次启动游戏后的最高分" (S.best) only lives for the current page load.
const LAST_KEY = 'zhuipu-last-score';
const FIRST_PREV_BEST = 106905;
function readPrevBest() {
  try {
    const raw = localStorage.getItem(LAST_KEY);
    if (raw === null) return FIRST_PREV_BEST;
    const v = Number(raw);
    return Number.isFinite(v) && v >= 0 ? Math.floor(v) : FIRST_PREV_BEST;
  } catch (e) { return FIRST_PREV_BEST; }
}
const S = {
  mode: 'title', casual: false, t: 0, z: -START_Z, lx: 0, y: 52, vx: 0, vy: 0, speed: 44,
  boost: 0, boostFx: 0, wind: 3.0, bonus: 0, invuln: 0, blink: 0, knock: 0, lives: 3, orbs: 0, gates: 0, dist: 0, combo: 0,
  tx: 0, ty: 52, ax: 0, ay: 52, apT: 0, mx: 0, my: 0, mouseT: -1e9, touch: false, mouseDown: false, px: innerWidth / 2, py: innerHeight / 2,
  autoHigh: false, autoBoost: false, spireTop: 0, spireT: 0,
  waterMode: false, water: 0, waterPlanT: 0, waterLane: 0, waterSound: 0,
  canContinue: false, snap: null, camBlend: 0, dbgA: null, dbgRad: null, dbgOff: null, roll: 0, shake: 0, flash: 0, cloud: 0, inCloud: false, fade: 0, puffT: 0,
  hist: [], histT: 0, cd: 0, rewind: null, ringFlash: 0, swing: 0, ringFill: 0, ringDur: 1, ringKind: 0,
  best: 0, prevBest: readPrevBest(),
};
const REWIND_SEC = 5, REWIND_CD = 12;
// wind: wind = gear + bar; a full bar raises the gear and starts again from zero
const GEAR_MAX = 5;
const WIND_START = 3.0;       // every run opens at 3 full gears; the cap stays at 5
const WIND_GATE = 0.30;       // wind per gate (was 0.55: too strong)
const WIND_ORB = 0.05;        // round 10: every orb picked up also fills the wind bar (a full line ~ one gate)
const WIND_CLOUD = 0.24;      // wind per second spent inside cloud (was 0.16); linear in dwell time, not per entry
const WIND_TIME = 0.02;       // passive wind per second while flying
const WIND_DRAIN = 0.22;      // wind spent per second while boosting
const WIND_MIN = 0.03;        // at/below this, Shift cannot boost
const AUTO_CLEARANCE = 18;    // mobile auto-boost: metres above the tallest live stone spire
const AUTO_HYST = 8;          // hysteresis below the trigger height
const AUTO_FLOOR = 1.0;       // mobile auto-boost never drains below one full gear
const WATER_SURFACE_Y = WATER_Y + 1.8;   // body-centre height when the belly rests on the water
const WATER_ENTER_Y = WATER_Y + 2.8;     // start skimming just above the surface
const WATER_EXIT_Y = WATER_Y + 8.0;      // pull up beyond this to leave water mode
const WATER_SOUND_MIN = 0.3;             // the noise bed is at 30% at altitude...
const WATER_SOUND_LOW = 6, WATER_SOUND_TOP = 55;  // ...and reaches 100% at the surface
const waterLevelAt = (y) => 1 - smooth(WATER_SOUND_LOW, WATER_SOUND_TOP, y - WATER_Y);
function rememberBest(sc) {
  if (sc > S.best) S.best = sc;                       // best since this launch
  S.prevBest = sc;                                    // the run that just ended becomes "上次游历"
  try { localStorage.setItem(LAST_KEY, String(sc)); } catch (e) { /* ignore */ }
}
const keys = Object.create(null);
const head = new V3(), vel = new V3(), camPos = new V3(), camLook = new V3(), camOff = new V3(0, 4.5, -25), lookOff = new V3(), want = new V3(), tmp = new V3(), tmp2 = new V3();
const skill = { pulse: 0, flash: 0, fill: 0, kind: 0 };
const score = () => Math.floor(S.dist) + S.bonus;
// the gap between the two wrist rings floods with light for a few seconds (0 = gear-up, 1 = rewind)
function lightRings(kind, secs) { S.ringKind = kind; S.ringFill = secs; S.ringDur = secs; }
function addWind(v) {
  const g0 = Math.floor(S.wind);
  S.wind = Math.min(GEAR_MAX + 0.99, S.wind + v);
  const g1 = Math.floor(S.wind);
  if (g1 > g0) { toast('风息渐盛，已入' + CN[g1] + '档'); sfx.gear(g1); S.ringFlash = 0.6; lightRings(0, 3.2); }
}
// floating score text at a world position
function pop(text, o) {
  tmp.set(o.x, o.y, o.z).project(camera);
  if (tmp.z > 1) return;
  const n = document.createElement('span');
  n.className = 'pop';
  n.textContent = text;
  n.style.left = clamp((tmp.x * 0.5 + 0.5) * innerWidth, 40, innerWidth - 40) + 'px';
  n.style.top = clamp((-tmp.y * 0.5 + 0.5) * innerHeight, 90, innerHeight - 90) + 'px';
  el.pops.appendChild(n);
  setTimeout(() => n.remove(), 950);
}

// ---------- UI ----------
const el = {
  hud: $('hud'), title: $('title'), pause: $('pause'), over: $('over'), boot: $('boot'), toast: $('toast'), reticle: $('reticle'),
  dist: $('dist'), orbs: $('orbs'), score: $('score'), fill: $('boostFill'), time: $('timeName'), lives: $('lives'),
  best: $('best'), oDist: $('oDist'), oOrbs: $('oOrbs'), oScore: $('oScore'), oBest: $('oBest'), sound: $('btnSound'),
  skill: $('btnSkill'), skillCd: $('skillCd'), marker: $('marker'), markerLabel: $('markerLabel'), btnRewind: $('btnRewind'),
  trackName: $('trackName'), hudTrack: $('hudTrack'), btnNext: $('btnNext'), gears: $('gears'), gearTxt: $('gearTxt'), pops: $('pops'),
  coach: $('coach'), coachIcon: $('coachIcon'), coachLabel: $('coachLabel'), coachCap: $('coachCap'),
  prevBest: $('prevBest'), oPrevBest: $('oPrevBest'),
};
const cache = {};
const setText = (node, key, v) => { if (cache[key] !== v) { cache[key] = v; node.textContent = v; } };
let toastT = 0;
function toast(msg, dur = 1.3) { el.toast.textContent = msg; el.toast.classList.add('show'); toastT = dur; }
function setLives() {
  el.lives.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const im = document.createElement('img');
    im.src = LIFE_IMGS[i];
    if (i >= S.lives) im.className = 'lost';
    el.lives.appendChild(im);
  }
}
const show = (n, v) => n.classList.toggle('hidden', !v);
// ---------- ring tutorials (round 11) ----------
// Same look as the first-launch gate / orb marker: a dashed spinning ring with a label. One ring at a time,
// shown the first time its situation comes up and remembered in localStorage (?coach=1 replays them).
// The high-altitude auto-boost is taught on touch devices only, the left-mouse boost on desktop only.
const COACH_KEY = 'zhuipu-coach-v1';
const CN = ['零', '一', '二', '三', '四', '五'];
const COACH = {
  water: { label: '戏水', cap: '俯冲贴水，踏浪无伤', cap2: '踏浪而行，百害不侵', color: '#1b8a86', icon: '<path d="M4 20q4-6 8 0t8 0t8 0t8 0t8 0M4 32q4-6 8 0t8 0t8 0t8 0t8 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>' },
  high: { label: '凌空', cap: '飞越石峰，御风疾行', color: '#c98a12', icon: '<path d="M12 26l12-12 12 12M12 38l12-12 12 12" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>' },
  cloud: { label: '穿云', cap: '穿入云中，风息自生', color: '#2f9bd6', icon: '<path d="M14 35h20a8 8 0 0 0 1.2-15.9A11 11 0 0 0 13.8 21 7 7 0 0 0 14 35z" fill="#fff" fill-opacity=".9" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>' },
  mouse: { label: '按住左键', cap: '消耗风息，借风疾行', color: '#4d6fe8', icon: '<rect x="14" y="5" width="20" height="38" rx="10" fill="#fff" fill-opacity=".9" stroke="currentColor" stroke-width="2.6"/><path d="M24 5v15M14 20h20" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M14 20v-5a10 10 0 0 1 10-10z" fill="currentColor"/>' },
};
const coach = { cur: null, time: 0, lock: 0, hold: 0, shiftT: 0, known: {}, fresh: {} };
try { coach.known = JSON.parse(localStorage.getItem(COACH_KEY) || '{}') || {}; } catch (e) { coach.known = {}; }
if (q.has('coach')) coach.known = {};
for (const k in COACH) coach.fresh[k] = !coach.known[k];
function teach(k) {
  if (!coach.fresh[k]) return;                 // known from an earlier visit: nothing to remember
  coach.fresh[k] = false; coach.known[k] = 1;
  try { localStorage.setItem(COACH_KEY, JSON.stringify(coach.known)); } catch (e) { /* storage unavailable: this page load only */ }
}
function coachShow(k, cap) {
  const c = COACH[k];
  if (coach.cur !== k) {
    coach.cur = k; coach.time = 0;
    el.coach.style.setProperty('--cc', c.color);
    el.coachIcon.innerHTML = c.icon;
    el.coachLabel.textContent = c.label;
    el.coach.dataset.topic = k;
    show(el.coach, true);
  }
  el.coachCap.textContent = cap || c.cap;
}
function coachHide() { if (coach.cur) { coach.cur = null; show(el.coach, false); } }
// the action was just performed for the first time: keep the ring on the dragon for a moment instead of a banner
function coachLock(k, secs) { teach(k); coachShow(k, COACH[k].cap2); coach.lock = secs; }
function updateCoach(dt, shiftDown) {
  if (S.inCloud) teach('cloud');
  let k = null, x = 0, y = 0;
  const put = (px, py) => { x = (px * 0.5 + 0.5) * innerWidth; y = (-py * 0.5 + 0.5) * innerHeight; };
  const place = () => { el.coach.style.transform = `translate(${clamp(x, 120, innerWidth - 120).toFixed(1)}px,${clamp(y, 110, innerHeight - 150).toFixed(1)}px)`; };
  if (coach.lock > 0) {
    coach.lock -= dt;
    if (coach.lock <= 0) { coach.lock = 0; coachHide(); return; }
    k = coach.cur;
    tmp.copy(head).project(camera);
    if (tmp.z > 1) k = null; else { put(tmp.x, tmp.y); if (k === 'high') y -= Math.max(90, innerHeight * 0.2); }
    if (k) { coachShow(k, COACH[k].cap2); place(); return; }
  }
  if (!k && coach.fresh.water && !S.waterMode && S.y < 46 && terrainH(pathX(S.z) + S.lx, S.z) < WATER_Y - 0.8) {
    for (const d of [110, 85, 60]) {
      const z = S.z - d, wx = pathX(z) + S.lx;
      if (terrainH(wx, z) >= WATER_Y - 0.8) continue;
      tmp.set(wx, WATER_Y + 0.6, z).project(camera);
      if (tmp.z > 1) continue;
      k = 'water'; put(tmp.x, tmp.y); break;
    }
  }
  if (!k && touchMode && coach.fresh.high && S.y > S.spireTop + AUTO_CLEARANCE - 14) {
    tmp.copy(head).project(camera);
    if (tmp.z <= 1) { k = 'high'; put(tmp.x, tmp.y); y -= Math.max(90, innerHeight * 0.2); }
  }
  if (!k && coach.fresh.cloud && !S.inCloud) {
    let best = null;
    for (const c of world.chunks) for (const o of c.clouds) { const dz = S.z - o.z; if (dz > 40 && dz < 420 && (!best || o.z > best.z)) best = o; }
    if (best) {
      tmp.set(best.x, best.y + best.r * 0.2, best.z).project(camera);
      if (tmp.z <= 1 && Math.abs(tmp.x) < 0.92 && Math.abs(tmp.y) < 0.9) { k = 'cloud'; put(tmp.x, tmp.y); }
    }
  }
  if (!k && !touchMode && coach.fresh.mouse && S.dist > 260 && S.wind >= 1) {
    if (S.mouseDown) { coach.hold += dt; if (coach.hold > 0.5) teach('mouse'); }
    if (shiftDown) { coach.shiftT += dt; if (coach.shiftT > 1.5) teach('mouse'); }
    if (coach.fresh.mouse) { k = 'mouse'; x = S.px; y = S.py; }
  }
  if (!k) { coachHide(); return; }
  coachShow(k);
  coach.time += dt;
  if (coach.time > (k === 'mouse' ? 7 : 5)) teach(k);
  place();
}

function resetRun() {
  S.z = -START_Z; S.lx = 0; S.y = 52; S.vx = S.vy = 0; S.speed = 44;
  S.boost = 0; S.wind = WIND_START; S.bonus = 0; S.invuln = 1.5; S.blink = 0; S.knock = 0; S.lives = 3; S.orbs = 0; S.gates = 0; S.dist = 0; S.combo = 0;
  S.tx = 0; S.ty = 52; S.ax = 0; S.ay = 52; S.roll = 0; S.flash = 0; S.shake = 0;
  S.snap = null;
  S.hist.length = 0; S.histT = 0; S.cd = 0; S.rewind = null; S.ringFlash = 0; S.ringFill = 0;
  S.autoHigh = S.autoBoost = false; S.spireTop = 0; S.spireT = 0;
  S.waterMode = false; S.water = 0; S.waterPlanT = 0; S.waterLane = 0; S.waterSound = 0;
  head.set(pathX(S.z), S.y, S.z);
  dragon.reset(head, new V3(0, 0, -1));
  puffs.clear();
  waterFx.clear();
  world.reset();
  world.update(S.z, 160, S.t);
  camOff.set(0, 12.5, 38);
  lookOff.set(0, 2, -30);
  dragon.root.visible = true;
  setLives();
}
// The run parked by 暂停 → 回到标题: everything scoring depends on, so 继续飞行 can pick it up again.
const SNAP_KEYS = ['t', 'z', 'lx', 'y', 'vx', 'vy', 'speed', 'wind', 'lives', 'orbs', 'gates', 'dist', 'bonus', 'combo', 'cd', 'invuln',
  'tx', 'ty', 'casual', 'autoHigh', 'autoBoost', 'spireTop', 'waterMode', 'water', 'waterLane', 'waterPlanT'];
function snapshotRun() {
  const o = {};
  for (const k of SNAP_KEYS) o[k] = S[k];
  o.hist = S.hist.map((h) => ({ ...h }));
  return o;
}
function restoreRun(o) {
  for (const k of SNAP_KEYS) S[k] = o[k];
  S.hist = o.hist.map((h) => ({ ...h }));
  S.rewind = null; S.blink = 0; S.knock = 0; S.boost = 0; S.boostFx = 0; S.ringFlash = 0; S.shake = 0; S.flash = 0; S.cloud = 0; S.inCloud = false;
  head.set(pathX(S.z) + S.lx, S.y, S.z);
  vel.set(S.vx - pathDX(S.z) * S.speed, S.vy, -S.speed);
  dragon.reset(head, vel.clone().normalize());
  dragon.root.visible = true;
  puffs.clear();
  waterFx.clear();
  world.restoreAfter(S.z);                                  // whatever the title flight collected ahead does not count
  world.update(S.z, 160, S.t);
  document.querySelectorAll('.mode').forEach((x) => x.classList.toggle('on', (x.dataset.m === '1') === S.casual));
  setLives();
}
function start() {
  S.mouseDown = false;
  sfx.init();
  sfx.setState('play');
  const resumeRun = S.mode === 'title' && S.canContinue && S.lives > 0 && !!S.snap;
  if (resumeRun) {
    restoreRun(S.snap);                                     // back to the parked run: scoring continues from the saved data
    S.snap = null;
  } else {
    const wasOver = S.mode === 'over';
    resetRun();                                             // fresh run: 3 wind gears, reset score state
    if (wasOver) sfx.playNext();                            // after death only: a new library track
  }
  S.canContinue = true;
  S.mode = 'playing';
  if (!resumeRun) {
    S.invuln = 1.2; S.hist.length = 0; S.histT = 0; S.cd = 0; S.rewind = null;
    world.addIntro(S.z, S.lx, S.y);                         // the ring marker on the first gate / orb line is the tutorial
  } else {
    toast('继续飞行', 1.2);
  }
  show(el.title, false); show(el.over, false); show(el.pause, false); show(el.hud, true);
  el.lives.style.display = S.casual ? 'none' : '';
  canvas.style.cursor = 'none';
  $('btnStart').textContent = '开始飞行';
}
function pause() {
  if (S.mode !== 'playing') return;
  S.mode = 'paused';
  S.mouseDown = false;
  sfx.setState('pause');
  show(el.pause, true);
  canvas.style.cursor = '';
}
function resume() {
  if (S.mode !== 'paused') return;
  S.mode = 'playing';
  sfx.setState('play');
  show(el.pause, false);
  canvas.style.cursor = 'none';
}
function gameOver() {
  S.canContinue = false;                                    // only losing all three lives ends the run
  S.snap = null;
  S.mode = 'over';
  S.rewind = null;
  S.mouseDown = false;
  sfx.setState('over');
  sfx.over();
  const sc = score();
  rememberBest(sc);
  el.oDist.textContent = Math.floor(S.dist); el.oOrbs.textContent = S.orbs; el.oScore.textContent = sc; el.oBest.textContent = S.best;
  el.best.textContent = S.best; el.prevBest.textContent = S.prevBest; el.oPrevBest.textContent = S.prevBest;
  show(el.btnRewind, S.cd <= 0 && S.hist.length > 1);
  show(el.hud, false); show(el.over, true);
  canvas.style.cursor = '';
}
function home() {
  // Returning from pause parks the run in a snapshot and lets the title fly on in attract mode with the
  // head-on camera; 继续飞行 restores the snapshot, so scoring continues from the saved data. Death ends the run.
  const resumable = S.mode !== 'title' && S.mode !== 'over' && S.lives > 0;
  if (resumable) {
    if (S.rewind) finishRewind();                           // never park a half-finished rewind
    S.snap = snapshotRun();
  } else {
    S.snap = null;
  }
  S.mode = 'title';
  S.canContinue = resumable;
  S.mouseDown = false;
  S.rewind = null;
  S.autoHigh = S.autoBoost = false;
  S.waterMode = false; S.water = 0; S.waterPlanT = 0;
  S.knock = 0; S.boost = 0; S.boostFx = 0; S.shake = 0; S.flash = 0; S.blink = 0; S.inCloud = false;
  waterFx.clear();
  dragon.root.visible = true;
  sfx.setState('title');
  show(el.over, false); show(el.pause, false); show(el.hud, false); show(el.title, true);
  $('btnStart').textContent = resumable ? '继续飞行' : '开始飞行';
  toastT = 0; el.toast.classList.remove('show');
  canvas.style.cursor = '';
}
function toggleSound() {
  sfx.init();
  sfx.setOn(!sfx.on);
  el.sound.style.opacity = sfx.on ? 1 : 0.4;
}

// ---------- space-ring skill: rewind to the state of 5 s ago ----------
function tryRewind() {
  if (S.rewind || (S.mode !== 'playing' && S.mode !== 'over')) return;
  if (S.cd > 0) { toast('空间环充能中 ' + Math.ceil(S.cd) + ' 秒'); return; }
  const h = S.hist;
  if (h.length < 2) { toast('空间环尚无记录'); return; }
  const target = S.t - REWIND_SEC;
  let snap = h[0];
  for (const s of h) { if (s.t <= target) snap = s; else break; }
  if (S.mode === 'over') {
    S.mode = 'playing';
    S.canContinue = true;
    sfx.setState('play');
    show(el.over, false); show(el.hud, true);
    canvas.style.cursor = 'none';
  }
  S.rewind = { k: 0, dur: 0.9, from: { z: S.z, lx: S.lx, y: S.y }, snap };
  S.cd = REWIND_CD; S.ringFlash = 1; S.boost = 0; S.knock = 0; lightRings(1, 3.8);
  S.blink = 0;
  S.waterMode = false; S.water = 0; S.autoBoost = false; waterFx.clear();
  dragon.root.visible = false;   // hide the whole dragon (head included) for the rewind transition
  sfx.rewind();
  toast('空间环动，回溯' + CN[REWIND_SEC] + '秒', 1.6);
}
function finishRewind() {
  const s = S.rewind.snap;
  S.z = s.z; S.lx = s.lx; S.y = s.y; S.vx = s.vx * 0.5; S.vy = 0; S.speed = Math.max(30, s.speed * 0.8);
  S.lives = s.lives; S.orbs = s.orbs; S.gates = s.gates; S.dist = s.dist; S.bonus = s.bonus;
  S.wind = Math.max(0, s.wind - 1);   // the rewind costs one gear
  S.tx = S.lx; S.ty = S.y; S.boost = 0; S.invuln = 2.2; S.blink = 0; S.knock = 0; S.combo = 0;
  S.rewind = null; S.hist.length = 0; S.histT = 0;
  head.set(pathX(S.z) + S.lx, S.y, S.z);
  dragon.reset(head, new V3(0, 0, -1));
  S.waterMode = false; S.water = 0; S.waterPlanT = 0; S.waterLane = S.tx; waterFx.clear();
  dragon.root.visible = true;
  puffs.clear();
  world.restoreAfter(S.z);
  camOff.set(0, 12.5, 38);
  lookOff.set(0, 2, -30);
  setLives();
}
// first-time guidance: ring marker on the next wind gate (or the next orb line)
function updateMarker() {
  if (S.gates >= 2 || S.dist > 2200) { show(el.marker, false); return; }
  let best = null;
  for (const c of world.chunks) for (const g of c.rings) {
    if (g.taken) continue;
    const dz = S.z - g.z;
    if (dz > 12 && dz < 520 && (!best || g.z > best.z)) best = g;
  }
  if (!best) for (const c of world.chunks) for (const o of c.orbs) {
    if (o.taken) continue;
    const dz = S.z - o.z;
    if (dz > 6 && dz < 260 && (!best || o.z > best.z)) best = o;
  }
  if (!best) { show(el.marker, false); return; }
  tmp.set(best.x, best.y, best.z).project(camera);
  if (tmp.z > 1) { show(el.marker, false); return; }
  const x = clamp((tmp.x * 0.5 + 0.5) * innerWidth, 40, innerWidth - 40), y = clamp((-tmp.y * 0.5 + 0.5) * innerHeight, 80, innerHeight - 80);
  el.marker.style.transform = `translate(${x}px,${y}px)`;
  setText(el.markerLabel, 'mk', best.r ? '风环' : '灵珠');
  show(el.marker, true);
}

// ---------- music: one random pool (library tracks + the built-in default BGM) ----------
const trackLabel = (t) => (t ? `${t.title}${t.artist ? '　' + t.artist : ''}` : '…');   // <title>　<artist>
sfx.onTrack = (t) => { el.trackName.textContent = trackLabel(t); el.hudTrack.textContent = '♪ ' + trackLabel(t); };
el.btnNext.onclick = () => { sfx.init(); sfx.playNext(); };
// browsers only allow audio after a user gesture: the first click / key press starts a random track
const unlock = () => { sfx.init(); };   // the first gesture creates the audio context and draws the first random track
addEventListener('pointerdown', unlock, { once: true });
addEventListener('keydown', unlock, { once: true });
addEventListener('touchend', unlock, { once: true, passive: true });   // iOS Safari only counts touchend / click as a gesture for audio
addEventListener('click', unlock, { once: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());   // iOS pinch zoom
sfx.onTrack(null);

$('btnStart').onclick = start;
$('btnAgain').onclick = start;
$('btnResume').onclick = resume;
$('btnQuit').onclick = home;
$('btnHome').onclick = home;
$('btnPause').onclick = pause;
$('btnSound').onclick = toggleSound;
$('btnSkill').onclick = tryRewind;
$('btnRewind').onclick = tryRewind;
document.querySelectorAll('.mode').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.mode').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    S.casual = b.dataset.m === '1';
  };
});
addEventListener('touchstart', () => { touchMode = true; document.documentElement.classList.add('touch'); }, { passive: true });

addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') { if (S.mode === 'playing') pause(); else if (S.mode === 'paused') resume(); }
  else if (e.code === 'Space') { if (S.mode === 'playing') pause(); else if (S.mode === 'paused') resume(); }
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'KeyQ') tryRewind();
  else if (e.code === 'Enter') { if (S.mode === 'title' || S.mode === 'over') start(); else if (S.mode === 'paused') resume(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; S.touch = false; S.mouseDown = false; });
// desktop (round 11): holding the left mouse button boosts exactly like Shift; touch / pen never do
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) S.mouseDown = true; });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) S.mouseDown = false; });
addEventListener('pointercancel', () => { S.mouseDown = false; });
addEventListener('pointermove', (e) => {
  S.mx = (e.clientX / innerWidth) * 2 - 1;
  S.my = -((e.clientY / innerHeight) * 2 - 1);
  S.px = e.clientX; S.py = e.clientY;
  if (e.pointerType === 'mouse' && !(e.buttons & 1)) S.mouseDown = false;
  S.mouseT = performance.now();
  el.reticle.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- gameplay ----------
function pickSafe(dx, dy) {
  let best = null, bd = 1e9;
  for (const ox of [0, -22, 22, -40, 40]) for (const oy of [0, -18, 18, -34, 34]) {
    const tx = clamp(dx + ox, -46, 46), ty = clamp(dy + oy, 12, 200);
    let ok = true;
    for (let k = 1; k <= 9 && ok; k++) { const z = S.z - k * 9; if (world.collide(pathX(z) + tx, ty, z, 5)) ok = false; }
    const d = ox * ox + oy * oy;
    if (ok && d < bd) { bd = d; best = [tx, ty]; }
  }
  return best || [0, 215];
}

// While skimming the water, choose a lane over the river that stays clear of spires / arches / banks
// for the next ~1.5 s. The actual steering still goes through the normal damped vx.
const WATER_LANES = Array.from({ length: 33 }, (_, i) => (i - 16) * 2);   // -32..32, every 2 m
function pickWaterLane() {
  let best = 0, bestScore = 1e9;
  for (const ox of WATER_LANES) {
    let ok = true;
    // coarse pass first (cheap rejection), then 1 m fine pass so thin spires cannot slip through
    for (let d = 4; d <= 120 && ok; d += 4) {
      const z = S.z - d, x = pathX(z) + ox;
      if (world.collide(x, WATER_SURFACE_Y, z, 1.9)) ok = false;
    }
    for (let d = 1; d <= 120 && ok; d += 1) {
      const z = S.z - d, x = pathX(z) + ox;
      if (world.collide(x, WATER_SURFACE_Y, z, 1.9)) ok = false;
    }
    if (!ok) continue;
    let score = Math.abs(ox - S.lx) + Math.abs(ox) * 0.02;
    if (ox === S.waterLane) score -= 1.5;
    if (score < bestScore) { bestScore = score; best = ox; }
  }
  return best;
}

function crash() {
  if (S.invuln > 0 || S.rewind || S.waterMode) return;
  S.invuln = S.casual ? 1.2 : 2.2;
  S.blink = S.invuln;
  S.knock = 0.7; S.boost = 0; S.speed *= 0.55; S.combo = 0;
  S.shake = 1.2; S.flash = 1;
  sfx.hit();
  if (S.casual) { toast('撞上了！'); return; }
  S.lives--;
  setLives();
  if (S.lives <= 0) { gameOver(); return; }
  toast('撞上了！尚余' + CN[S.lives] + '命' + (touchMode ? '' : '，按 Q 回溯'));
}

function step(dt) {
  S.t += dt;
  G.uTime.value = S.t;
  const playing = S.mode === 'playing';
  const shiftDown = !!(keys.ShiftLeft || keys.ShiftRight);
  const holdBoost = shiftDown || S.mouseDown;   // desktop: the left mouse button is the same as Shift (round 11)
  S.camBlend = clamp(S.camBlend + (playing ? dt / 1.6 : -dt / 2.2), 0, 1);
  const b = smooth(0, 1, S.camBlend);
  S.ringFlash = damp(S.ringFlash, 0, 3.5, dt);
  const rw = S.rewind;
  if (S.cd > 0 && playing && !rw) S.cd -= dt;
  let prevZ = S.z;

  // Water-skimming state: reaching the river surface enters an invincible, auto-avoiding skimming mode.
  // Detection uses the current position; steering/integration below act on it for this frame.
  if (!playing || rw) {
    S.waterMode = false;
    if (rw) S.autoHigh = S.autoBoost = false;
  } else {
    const wx = pathX(S.z) + S.lx;
    const overWater = terrainH(wx, S.z) < WATER_Y - 0.8;
    if (!S.waterMode) {
      if (overWater && S.y <= WATER_ENTER_Y) {
        S.waterMode = true; S.waterPlanT = 0; S.waterLane = S.tx; S.knock = 0;
        // At the splash moment, lay the body out along the surface. Without this, a steep dive leaves
        // the old high trail arcing overhead and the chase camera spends seconds staring at the belly/tail.
        head.set(wx, S.y, S.z);
        dragon.reset(head, new V3(-pathDX(S.z), 0, -1).normalize());
        puffs.clear();
        waterFx.burst(wx, S.z, 1);
        sfx.splash();
        if (coach.fresh.water) coachLock('water', 3.2); else toast('踏浪无伤', 1.6);
      }
    } else if (!overWater || S.y > WATER_EXIT_Y) {
      S.waterMode = false;
    }
  }
  if (S.waterMode) S.invuln = Math.max(S.invuln, 0.25);
  S.water = damp(S.water, S.waterMode ? 1 : 0, 4, dt);

  if (rw) {
    // space-ring rewind: slide back along the flown path to the snapshot
    rw.k = Math.min(1, rw.k + dt / rw.dur);
    const e = smooth(0, 1, rw.k);
    S.z = lerp(rw.from.z, rw.snap.z, e);
    S.lx = lerp(rw.from.lx, rw.snap.lx, e);
    S.y = lerp(rw.from.y, rw.snap.y, e);
    S.vx = S.vy = 0; S.speed = 0;
    S.roll = damp(S.roll, 0, 6, dt);
    S.boostFx = damp(S.boostFx, 0, 6, dt);
    head.set(pathX(S.z) + S.lx, S.y, S.z);
    vel.set(0, 0, -1);
  } else {
    // speed / boost
    const base = playing ? 46 + 22 * clamp(S.dist / 9000, 0, 1) : S.mode === 'over' ? 20 : 44;
    if (playing) {
      S.spireT -= dt;
      if (S.spireT <= 0) { S.spireT = 0.25; S.spireTop = world.maxSpireTop(); }
    } else S.spireTop = 0;
    // Mobile (no boost button): automatic boost above the tallest live stone spire + clearance.
    // It drains only down to one full gear, then holds there (no trickle while still high).
    const autoNow = touchMode && playing && (S.autoHigh ? S.y > S.spireTop + AUTO_CLEARANCE - AUTO_HYST : S.y > S.spireTop + AUTO_CLEARANCE);
    S.autoHigh = autoNow;
    const autoBoost = autoNow && !holdBoost && S.wind > AUTO_FLOOR;
    if (autoBoost && !S.autoBoost) { if (coach.fresh.high) coachLock('high', 2.4); else toast('凌虚御风', 1.5); }
    S.autoBoost = autoBoost;
    const boosting = playing && ((holdBoost && S.wind > WIND_MIN) || autoBoost);
    const boostMul = 1.35 + 0.08 * Math.min(GEAR_MAX, Math.floor(S.wind));   // higher gear = stronger boost
    S.speed = damp(S.speed, base * (S.boost > 0 ? 1.75 : boosting ? boostMul : 1), 2.5, dt);
    S.boostFx = damp(S.boostFx, S.boost > 0 || boosting ? 1 : 0, 4, dt);
    if (boosting) S.wind = Math.max(autoBoost ? AUTO_FLOOR : 0, S.wind - WIND_DRAIN * dt);
    else if (playing && !holdBoost && !(autoNow && S.wind >= AUTO_FLOOR)) addWind(WIND_TIME * dt);   // no title/over idle charge; no trickle while auto-boost is held at its floor
    // empty latch: once the bar hits zero while Shift / the mouse button is held it stays empty; release to refill
    if (holdBoost && S.wind <= WIND_MIN) S.wind = 0;
    if (S.boost > 0) S.boost -= dt;
    if (S.invuln > 0) S.invuln -= dt;

    // steering targets
    if (playing) {
      if (S.knock > 0) {
        S.knock -= dt;
        S.tx = S.lx * 0.3; S.ty = clamp(S.y + 16, WATER_SURFACE_Y, 232);
      } else {
        const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
        const ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
        if (kx || ky || performance.now() - S.mouseT > 3500) {
          S.tx = clamp(S.tx + kx * 62 * dt, -60, 60);
          S.ty = clamp(S.ty + ky * 50 * dt, WATER_SURFACE_Y, 236);
        } else {
          S.tx = S.mx * 52;
          S.ty = clamp(95 + S.my * 105, WATER_SURFACE_Y, 236);
        }
      }
    } else {
      S.apT -= dt;
      if (S.apT <= 0) {
        S.apT = 0.22;
        const a = pickSafe(20 * Math.sin(S.t * 0.45), S.mode === 'over' ? 150 : 52 + 14 * Math.sin(S.t * 0.33 + 1));
        S.ax = a[0]; S.ay = a[1];
      }
      S.tx = damp(S.tx, S.ax, 3, dt);
      S.ty = damp(S.ty, S.ay, 3, dt);
    }
    if (playing && S.waterMode) {
      S.waterPlanT -= dt;
      if (S.waterPlanT <= 0) { S.waterPlanT = 0.08; S.waterLane = pickWaterLane(); }
      S.tx = S.waterLane;   // steer straight for the safe lane; S.vx/S.lx still smooth the motion
      if (S.ty < WATER_SURFACE_Y) S.ty = WATER_SURFACE_Y;
    }
    const maxV = 62;
    S.vx = damp(S.vx, clamp((S.tx - S.lx) * 5, -maxV, maxV), 9, dt);
    S.vy = damp(S.vy, clamp((S.ty - S.y) * 5, -maxV, maxV), 9, dt);

    // integrate
    prevZ = S.z;
    S.z -= S.speed * dt;
    S.lx = clamp(S.lx + S.vx * dt, -64, 64);
    S.y = clamp(S.y + S.vy * dt, WATER_SURFACE_Y, 238);
    const g = terrainH(pathX(S.z) + S.lx, S.z);
    if (S.y < g + 4.5 && g + 4.5 - S.y < 130 * dt) { S.y = g + 4.5; if (S.vy < 0) S.vy = 0; }
    if (S.y <= WATER_SURFACE_Y + 0.001 && S.vy < 0) S.vy = 0;
    head.set(pathX(S.z) + S.lx, S.y, S.z);
    vel.set(S.vx - pathDX(S.z) * S.speed, S.vy, -S.speed);
    S.roll = damp(S.roll, clamp(S.vx / 62, -1, 1) * 0.6, 6, dt);
  }
  const hx = pathX(S.z) + S.lx;
  skill.pulse = S.cd <= 0 && !rw ? 1 : 0;
  skill.flash = S.ringFlash;
  if (S.ringFill > 0) S.ringFill = Math.max(0, S.ringFill - dt);
  skill.fill = S.ringFill <= 0 ? 0 : Math.min(1, (S.ringDur - S.ringFill) / 0.25) * Math.min(1, S.ringFill / 0.9);
  skill.kind = S.ringKind;
  // keyboard steering + hard turns -> whip the mid-body and tail about
  const kb = playing && (keys.KeyD || keys.ArrowRight || keys.KeyA || keys.ArrowLeft);
  const turn = clamp(Math.abs(S.vx) / 45, 0, 1);
  S.swing = damp(S.swing, kb ? turn : turn * 0.25, kb && turn > S.swing ? 5 : 1.8, dt);
  dragon.update(dt, S.t, head, vel, S.roll, S.boostFx, skill, S.swing, holdBoost && playing);
  if (S.blink > 0) S.blink -= dt;
  const blinkHidden = S.blink > 0 && Math.floor(S.t * 12) % 2 === 0;
  dragon.root.visible = !S.rewind && !blinkHidden;
  if (rw && rw.k >= 1) { finishRewind(); dragon.root.visible = true; }

  // trailing auspicious-cloud puffs
  S.puffT -= dt;
  if (S.puffT <= 0 && !rw && !S.waterMode) {
    S.puffT = 0.035;
    const i = 22 + ((Math.random() * 25) | 0), p = dragon.spine[i];   // along the body, never right under the camera
    puffs.spawn(p.x + (Math.random() - 0.5) * 2.6, p.y + (Math.random() - 0.5) * 2.2, p.z, 0.35 + Math.random() * 0.65,
      (Math.random() - 0.5) * 5, 1.5 + Math.random() * 2.5, S.speed * 0.3, 0.45 + Math.random() * 0.45);
  }
  puffs.update(dt, camera.position);
  waterFx.update(dt, S, dragon);

  if (playing && !rw) {
    S.dist += S.speed * dt;
    if (world.collide(hx, S.y, S.z, 1.1)) crash();
    world.collect(head, prevZ, (o) => {
      S.orbs++; S.combo++;
      addWind(WIND_ORB);
      const pts = 10 + Math.min(S.combo, 10) * 2;   // consecutive pickups are worth more
      S.bonus += pts;
      pop('+' + pts, o);
      sfx.orb(S.combo);
      for (let k = 0; k < 4; k++) puffs.spawn(o.x, o.y, o.z, 0.9, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, -S.speed * 0.6, 0.45);
    }, (g) => {
      S.gates++;
      S.boost = 2.6;
      S.bonus += 50;
      pop('+50', g);
      addWind(WIND_GATE);
      sfx.gate();
      toast('借风疾行');
    });
    const c = Math.max(world.cloudAt(head), world.cloudAt(camera.position));
    S.cloud = damp(S.cloud, c, 7, dt);
    sfx.setCloud(S.cloud);
    if (c > 0.5) {
      addWind(WIND_CLOUD * dt);   // continuous while inside cloud, linear in dwell time
      if (!S.inCloud) { S.inCloud = true; sfx.cloud(); toast('穿云'); }
    }
    if (c < 0.2) S.inCloud = false;
    setText(el.dist, 'dist', Math.floor(S.dist));
    setText(el.orbs, 'orbs', S.orbs);
    setText(el.score, 'score', score());
    const gear = Math.min(GEAR_MAX, Math.floor(S.wind));
    el.fill.style.width = ((S.wind - gear) * 100).toFixed(1) + '%';
    setText(el.gearTxt, 'gear', gear + ' 档' + (S.autoBoost ? '（自动）' : ''));
    if (cache.gearN !== gear) { cache.gearN = gear; for (let i = 0; i < el.gears.children.length; i++) el.gears.children[i].classList.toggle('on', i < gear); }
    el.reticle.style.display = performance.now() - S.mouseT < 3500 ? 'block' : 'none';
    S.waterSound = waterLevelAt(S.y);
    sfx.wind(clamp(S.speed / 90, 0, 1), S.waterSound);
    // state history for the space-ring rewind (every 0.1 s, ~7 s kept)
    S.histT -= dt;
    if (S.histT <= 0) {
      S.histT = 0.1;
      S.hist.push({ t: S.t, z: S.z, lx: S.lx, y: S.y, vx: S.vx, vy: S.vy, speed: S.speed, lives: S.lives, orbs: S.orbs, gates: S.gates, dist: S.dist, wind: S.wind, bonus: S.bonus });
      if (S.hist.length > 70) S.hist.shift();
    }
    updateMarker();
    updateCoach(dt, shiftDown);
  } else {
    S.cloud = damp(S.cloud, 0, 5, dt);
    sfx.setCloud(0);
    show(el.marker, false);
    coachHide(); coach.lock = 0;
  }

  // camera: orbit (title / over) <-> chase (playing). Offsets are damped relative to the head,
  // so the framing never lags behind the dragon's forward motion.
  const a = S.dbgA ?? 0.45 + 0.3 * Math.sin(S.t * 0.25);
  let ang = lerp(a, Math.PI, b), rad = lerp(S.dbgRad ?? 25, 38, b), hgt = lerp(4.5, 12.5 + 4 * S.boostFx, b);
  if (S.dbgForce) { ang = S.dbgA ?? ang; rad = S.dbgRad ?? rad; hgt = S.dbgH ?? hgt; }   // test hook: fixed camera
  want.set(Math.sin(ang) * rad, hgt, -Math.cos(ang) * rad);
  want.x = lerp(want.x, pathX(head.z + want.z) + S.lx * 0.62 - head.x, b);
  // Dive guard: the body trails along the flown path, so a steep descent leaves the rear body and tail
  // hanging above the head, right across the chase view. Lift the camera until the sight line to the
  // look-ahead point clears the trailing body. Level flight and climbs need no lift at all.
  const clearY = S.dbgForce ? 0 : dragon.sightLineFloor(head, want.z, -30, 2, 3);
  if (Number.isFinite(clearY)) want.y = Math.max(want.y, clearY * b);   // -Infinity (nothing in view) times b = 0 would be NaN
  const k = lerp(10, 8, b);
  camOff.x = damp(camOff.x, want.x, k, dt);
  camOff.y = damp(camOff.y, want.y, k, dt);
  camOff.z = damp(camOff.z, want.z, k, dt);
  // hard floor: while the tail is rising past the lens the damped target alone would trail behind it
  const floorY = S.dbgForce ? 0 : dragon.sightLineFloor(head, camOff.z, -30, 2, 1.5);
  if (Number.isFinite(floorY)) camOff.y = Math.max(camOff.y, floorY * b);
  camPos.copy(head).add(camOff);
  const freeW = innerWidth - Math.min(430, innerWidth * 0.92) - innerWidth * 0.04;
  const side = clamp((innerWidth / 2 - 0.55 * freeW) * (27.7 / innerHeight), 0, 13) * (1 - b);
  tmp.set(lerp(0, pathX(head.z - 30) + S.lx * 0.8 - head.x, b), lerp(0.5, 2, b), lerp(0, -30, b));
  tmp.addScaledVector(tmp2.set(camOff.z, 0, -camOff.x).normalize(), S.dbgOff ?? side);
  lookOff.lerp(tmp, 1 - Math.exp(-8 * dt));
  camLook.copy(head).add(lookOff);
  S.shake = damp(S.shake, 0, 5, dt);
  S.flash = damp(S.flash, 0, 4, dt);
  camera.position.set(camPos.x + (Math.random() - 0.5) * S.shake, camPos.y + (Math.random() - 0.5) * S.shake, camPos.z);
  const gy = terrainH(camera.position.x, camera.position.z) + 5;
  if (camera.position.y < gy) camera.position.y = gy;
  camera.lookAt(camLook);
  camera.fov = damp(camera.fov, 58 + 12 * S.boostFx, 4, dt);
  camera.updateProjectionMatrix();

  world.update(camera.position.z, lerp(800, 160, b), S.t);
  // While a run is parked (暂停 → 回到标题) the title keeps flying in attract mode. The sky must stay on the
  // parked run's time of day, so 继续飞行 does not snap the weather to wherever the attract flight has got to.
  applyPalette(S.mode === 'title' && S.snap ? -S.snap.z : -S.z);
  sfx.setNight(stageName === '月夜');
  setText(el.time, 'time', stageName);

  // space-ring skill button
  const ready = S.cd <= 0 && !S.rewind;
  el.skill.classList.toggle('ready', ready);
  el.skill.classList.toggle('cd', !ready);
  setText(el.skillCd, 'cd', ready ? 'Q' : String(Math.ceil(S.cd)));

  S.fade = Math.min(1, S.fade + dt / 1.2);
  const u = pipe.post.uniforms;
  u.uBoost.value = S.boostFx * 0.9 + (playing ? 0.1 : 0);
  u.uFlash.value = S.flash;
  u.uCloud.value = S.cloud;
  u.uFade.value = S.fade;
  u.uRewind.value = rw ? Math.sin(Math.PI * rw.k) : 0;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) el.toast.classList.remove('show'); }
}

// ---------- loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality);
  renderer.setSize(w, h, false);
  const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  pipe.setSize(s.x, s.y);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// Mobile boot curtain: black while the page initialises, then a frosted-glass hand-over to the live scene.
// Desktop never shows it (the page is local and loads instantly).
const bootOn = touchMode && !!el.boot;
let bootStage = 0;
if (el.boot && !bootOn) el.boot.remove();
function bootTick() {
  if (!bootOn || bootStage === 2 || S.fade < 1) return;      // wait until the scene has fully faded in
  if (bootStage === 0) {
    bootStage = 1; el.boot.classList.add('glass'); el.boot.dataset.stage = 'glass';
    setTimeout(() => { el.boot.classList.add('gone'); el.boot.dataset.stage = 'gone'; bootStage = 2; }, 420);
  }
}

let last = performance.now(), acc = 0, accN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  acc += raw; accN++;
  if (acc > 2) {
    if (acc / accN > 1 / 38 && quality > 0.55 && !q.has('q')) { quality = Math.max(0.55, quality - 0.15); resize(); }
    acc = 0; accN = 0;
  }
  // Only the pause panel freezes the world. The title always flies on in attract mode (also with a parked
  // run: 继续飞行 puts the dragon back where the run was paused).
  if (S.mode !== 'paused') step(Math.min(0.05, raw));
  pipe.render(scene, camera);
  bootTick();
}

resize();
head.set(pathX(S.z), S.y, S.z);
dragon.reset(head, new V3(0, 0, -1));
el.best.textContent = S.best;
el.prevBest.textContent = S.prevBest;
setLives();
function teleport(z) {
  S.z = -z; S.lx = 0; S.y = 52; S.vx = S.vy = 0; S.tx = 0; S.ty = 52;
  S.autoHigh = S.autoBoost = false; S.spireTop = 0; S.spireT = 0;
  S.waterMode = false; S.water = 0; S.waterPlanT = 0; S.waterLane = 0;
  head.set(pathX(S.z), S.y, S.z);
  dragon.reset(head, new V3(0, 0, -1));
  puffs.clear();
  waterFx.clear();
  world.reset();
  world.update(S.z, 160, S.t);
  camOff.set(0, 12.5, 38);
  lookOff.set(0, 2, -30);
}
window.__game = {
  S, world, startZ: START_Z, dragon, puffs, waterFx, camera, pipe, G, sfx, coach, start, pause, resume, home, crash, gameOver, tryRewind, step, resetRun, teleport, addWind, score, renderer,
  pathX, terrainH, halfWidth, waterLevelAt, pickWaterLane, isTouch: () => touchMode, maxSpireTop: () => world.maxSpireTop(),
  tune: { GEAR_MAX, WIND_START, WIND_GATE, WIND_ORB, WIND_CLOUD, WIND_TIME, ORB_PICK, WIND_BOOST_MIN: WIND_MIN, WIND_DRAIN, TAIL_LAG_SEC, AUTO_CLEARANCE, AUTO_HYST, AUTO_FLOOR, WATER_SURFACE_Y, WATER_ENTER_Y, WATER_EXIT_Y, WATER_SOUND_MIN, WATER_SOUND_LOW, WATER_SOUND_TOP, NIGHT_DEFAULT_CHANCE },
};
if (q.has('auto')) start();
requestAnimationFrame(frame);
