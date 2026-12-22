// Audio: one context, three chains.
//   music : default BGM (generative plucks) + library tracks -> shared low-pass (clouds muffle every source)
//           -> state volume -> duck -> master
//   sfx   : chimes / whooshes -> echo -> master (never filtered)
//   wash  : looped water/wind noise -> altitude-sensitive volume -> master
import { Library } from './music.js';

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const XFADE = 1.8;                 // crossfade between tracks / loop passes (s)
export const NIGHT_DEFAULT_CHANCE = 0.35;   // after a track ends at night: 35% chance to hand over to 默认BGM
const STATE_VOL = { title: 0.55, play: 1, pause: 1, over: 0.4 };   // pause keeps the BGM playing

export class Sfx {
  constructor() {
    this.ctx = null; this.on = true; this.beat = 0; this.idx = 4;
    this.state = 'title'; this.defaultOn = false; this.defEnd = 0; this.windK = 0; this.windMul = 1;
    this.waterK = 0;                // 0 = high / quiet (30%), 1 = right on the water surface (70% trough + 30% floor)
    this.lib = new Library();
    this.night = false;             // weather-aware: set by main from stageName === '月夜'
    this.inst = null; this.cur = null; this.loading = false; this.pending = false;
    this.onTrack = null;           // callback(track | null) for the UI
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    let c;
    try { c = new C({ sampleRate: 32000 }); } catch (e) { c = new C(); }   // 32 kHz keeps decoded tracks small
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = this.on ? 0.9 : 0;
    this.master.connect(c.destination);

    // ---- music chain ----
    this.musicFilter = c.createBiquadFilter();
    this.musicFilter.type = 'lowpass'; this.musicFilter.Q.value = 0.5;
    this.openHz = Math.min(20000, c.sampleRate * 0.45);   // fully open cutoff (must stay below Nyquist)
    this.musicFilter.frequency.value = this.openHz;
    this.cloudK = 0;
    this.musicGain = c.createGain();
    this.musicGain.gain.value = 0;
    this.duckGain = c.createGain();
    this.musicFilter.connect(this.musicGain); this.musicGain.connect(this.duckGain); this.duckGain.connect(this.master);
    this.bgmIn = c.createGain(); this.bgmIn.gain.value = 0; this.bgmIn.connect(this.musicFilter);   // the default BGM's plucks (x2.0 to match library loudness)
    this.libIn = c.createGain(); this.libIn.connect(this.musicFilter);
    const md = c.createDelay(1), mfb = c.createGain(), mw = c.createGain();
    md.delayTime.value = 0.31; mfb.gain.value = 0.3; mw.gain.value = 0.22;
    this.duckGain.connect(md); md.connect(mfb); mfb.connect(md); md.connect(mw); mw.connect(this.master);

    // ---- sfx bus with echo ----
    const delay = c.createDelay(1), fb = c.createGain(), wet = c.createGain();
    delay.delayTime.value = 0.31; fb.gain.value = 0.34; wet.gain.value = 0.35;
    this.bus = c.createGain();
    this.bus.connect(this.master);
    this.bus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(this.master);

    // ---- wind ----
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const src = c.createBufferSource();
    src.buffer = buf; src.loop = true;
    this.windF = c.createBiquadFilter();
    this.windF.type = 'bandpass'; this.windF.frequency.value = 400; this.windF.Q.value = 0.6;
    this.windG = c.createGain();
    this.windG.gain.value = 0.0;
    src.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.master);
    src.start();

    this.timer = setInterval(() => this.tick(), 420);
    this.loopTimer = setInterval(() => this.loopTick(), 300);
    this.applyState();
    if (!this.cur) this.playNext();   // first gesture: draw a random track
  }

  setOn(v) {
    this.on = v;
    if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }

  // ---------- music state ----------
  setState(state) {
    this.state = state;
    if (this.ctx) this.applyState();
  }
  setNight(v) {
    this.night = !!v;
  }
  applyState() {
    const c = this.ctx, now = c.currentTime, g = this.musicGain.gain;
    const tc = this.state === 'play' ? 0.45 : 0.7;   // start gently, everything else slower
    g.cancelScheduledValues(now);
    g.setTargetAtTime(STATE_VOL[this.state] ?? 1, now, tc);
    if (c.state === 'suspended') c.resume();
    // pause: the BGM keeps playing, only the water / wind bed drops
    this.windMul = this.state === 'pause' ? 0.3 : 1;
    this.wind(this.windK);
  }
  // flying through clouds: muffle every music source (default BGM and library alike)
  setCloud(k) {
    if (!this.ctx) return;
    k = clamp(k, 0, 1);
    if (Math.abs(k - this.cloudK) < 0.01 && k !== 0 && k !== 1) return;   // called every frame: only on real change
    this.cloudK = k;
    this.musicFilter.frequency.setTargetAtTime(this.openHz * Math.pow(700 / this.openHz, k), this.ctx.currentTime, 0.09);
  }
  // dip the music under a loud moment (gate whoosh, crash, rewind)
  duck(depth = 0.65, hold = 0.4) {
    const c = this.ctx;
    if (!c) return;
    const now = c.currentTime, g = this.duckGain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(depth, now, 0.04);
    g.setTargetAtTime(1, now + hold, 0.35);
  }
  // ---------- music playback ----------
  // Manual picks (first draw, 换一首, new run after death) are library-only: the homepage cannot select
  // 穿云越谷默认BGM. autoNext() is the only path that may choose the default BGM, and only after a
  // finished track at night.
  async playNext() {
    if (!this.ctx) return;
    if (this.loading) { if (performance.now() - this.loadStart > 250) this.pending = true; return; }   // same-gesture double calls are ignored
    const t = this.lib.pick();
    if (t) await this.playTrack(t);
  }
  async playTrack(t) {
    const c = this.ctx;
    if (!c || this.loading) return;
    if (this.cur === t && (t.isDefault || this.inst)) return;      // already playing
    this.loading = true;
    this.loadStart = performance.now();
    try {
      const nx = this.lib.peek();
      if (t.isDefault) {
        this.stopTrack(XFADE);
        this.startDefault(XFADE);
      } else {
        await this.lib.load(t, c, [t, nx]);
        this.stopDefault(XFADE);
        this.stopTrack(XFADE);
        this.inst = this.startInstance(t, c.currentTime + 0.05, XFADE);
      }
      this.cur = t;
      if (this.onTrack) this.onTrack(t);
      if (nx && nx !== t && !nx.isDefault) this.lib.load(nx, c, [t, nx]).catch(() => {});   // warm the next pick
    } catch (e) {
      console.warn('music: cannot play', t.file, e);
    } finally {
      this.loading = false;
      if (this.pending) { this.pending = false; this.playNext(); }
    }
  }
  startDefault(fade) {
    const now = this.ctx.currentTime;
    this.defaultOn = true;
    this.defEnd = now + 150 + Math.random() * 60;   // the generative tune also "ends" and hands over
    this.bgmIn.gain.cancelScheduledValues(now);
    this.bgmIn.gain.setTargetAtTime(2.0, now, fade / 3);
  }
  stopDefault(fade) {
    if (!this.defaultOn) return;
    this.defaultOn = false;
    const now = this.ctx.currentTime;
    this.bgmIn.gain.cancelScheduledValues(now);
    this.bgmIn.gain.setTargetAtTime(0, now, fade / 3);
  }
  startInstance(t, when, fade) {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
    src.buffer = t.buffer;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(t.norm * t.gain, when + fade);
    src.connect(g); g.connect(this.libIn);
    src.start(when, t.startAt);
    return { src, g, t, end: when + (t.endAt - t.startAt) };
  }
  stopTrack(fade) {
    const i = this.inst;
    if (!i) return;
    this.inst = null;
    const now = this.ctx.currentTime, g = i.g.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + fade);
    try { i.src.stop(now + fade + 0.05); } catch (e) { /* already stopped */ }
  }
  // Pure choice for a natural end-of-track hand-over. `afterDefault` prevents the generative tune
  // from chaining into itself; otherwise a night-time end gets NIGHT_DEFAULT_CHANCE to become 默认BGM.
  pickAfterEnd(night = this.night, rnd = Math.random(), afterDefault = !!(this.cur && this.cur.isDefault)) {
    if (!afterDefault && night && rnd < NIGHT_DEFAULT_CHANCE) return this.lib.defaultTrack;
    return this.lib.pick();
  }
  async autoNext(opts = {}) {
    if (!this.ctx || this.loading) return;
    const night = opts.night ?? this.night;
    const rnd = opts.rnd ?? Math.random();
    const afterDefault = opts.afterDefault ?? !!(this.cur && this.cur.isDefault);
    const t = this.pickAfterEnd(night, rnd, afterDefault);
    if (t) await this.playTrack(t);
  }
  // a finished track hands over automatically (no looping): random library track, or 默认BGM at night
  loopTick() {
    if (!this.ctx || this.ctx.state !== 'running' || this.loading || !this.cur) return;
    const now = this.ctx.currentTime;
    if (this.cur.isDefault) { if (now > this.defEnd - XFADE - 1.2) this.autoNext({ afterDefault: true }); return; }
    const i = this.inst;
    if (i && now > i.end - XFADE - 1.2) this.autoNext({ afterDefault: false });
  }

  // ---------- sound effects ----------
  wind(k, waterK = this.waterK) {
    this.windK = k;
    this.waterK = clamp(waterK, 0, 1);
    if (!this.ctx) return;
    const waterVol = 0.3 + 0.7 * this.waterK;   // global floor 30%, rises as the dragon descends to the water
    this.windF.frequency.setTargetAtTime(280 + 900 * k, this.ctx.currentTime, 0.25);
    this.windG.gain.setTargetAtTime((0.035 + 0.11 * k) * this.windMul * waterVol, this.ctx.currentTime, 0.25);
  }
  pluck(f, vol = 0.1, dur = 1.6, type = 'triangle', dest = this.bus) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    o.type = type; o.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 2.01;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    g2.gain.value = 0.3;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  // the built-in generative tune ("穿云越谷默认BGM"): pentatonic plucks over a low drone
  tick() {
    if (!this.ctx || !this.on || this.ctx.state !== 'running' || !this.defaultOn) return;
    this.beat++;
    if (this.beat % 8 === 0) this.pluck(this.beat % 16 === 0 ? 130.81 : 98.0, 0.07, 3.2, 'sine', this.bgmIn);
    if (Math.random() < 0.62) {
      this.idx = clamp(this.idx + ((Math.random() * 5) | 0) - 2, 0, SCALE.length - 1);
      this.pluck(SCALE[this.idx], 0.05 + Math.random() * 0.03, 1.8, 'triangle', this.bgmIn);
    }
  }
  burst(f0, f1, dur, vol, type = 'bandpass') {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + 0.05);
  }
  orb(n) { this.pluck(SCALE[n % SCALE.length] * 2, 0.09, 0.9); }
  gate() { this.burst(300, 2600, 0.8, 0.3); this.pluck(783.99, 0.1, 1.4); this.pluck(1046.5, 0.08, 1.6); this.duck(0.6, 0.6); }
  cloud() { this.burst(900, 300, 0.6, 0.12, 'lowpass'); }
  splash() { this.burst(280, 1800, 0.75, 0.24, 'bandpass'); this.pluck(196, 0.045, 1.4, 'sine'); }
  hit() { this.burst(500, 80, 0.45, 0.5, 'lowpass'); this.pluck(73.4, 0.3, 0.6, 'sine'); this.duck(0.5, 0.5); }
  rewind() { this.burst(2600, 240, 0.9, 0.32); [6, 5, 4, 3, 2, 1, 0].forEach((k, i) => setTimeout(() => this.pluck(SCALE[k] * 2, 0.08, 0.7), i * 70)); this.duck(0.4, 0.9); }
  gear(n) { this.pluck(SCALE[n % SCALE.length] * 2, 0.09, 1.2); this.pluck(SCALE[(n + 2) % SCALE.length] * 2, 0.07, 1.4); }
  over() { [4, 3, 1, 0].forEach((k, i) => setTimeout(() => this.pluck(SCALE[k] / 2, 0.1, 2.2), i * 260)); }
}
