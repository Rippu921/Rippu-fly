// Music library: random playback from the manifest, loudness-normalised, silence-trimmed, loop-crossfaded.
// Add tracks with `node tools/add-music.mjs <file.mp3>` (updates src/music/tracks.js), then `node build.mjs`
// (generates src/music/tracks.data.js with the embedded audio).
import { TRACKS } from './music/tracks.js';
import { TRACK_DATA } from './music/tracks.data.js';

const TARGET_RMS = 0.1; // per-track loudness target (about -20 dBFS)

export function parseTrackName(file) {
  const base = file.replace(/\.[^.]+$/, '');
  const i = base.indexOf(' - ');
  return i > 0 ? { artist: base.slice(0, i).trim(), title: base.slice(i + 3).trim() } : { artist: '', title: base.trim() };
}

// Safari < 14.1 only has the callback form of decodeAudioData; newer engines return a promise as well.
function decodeAudioData(ctx, ab) {
  return new Promise((res, rej) => {
    let done = false;
    const ok = (b) => { if (!done) { done = true; res(b); } };
    const bad = (e) => { if (!done) { done = true; rej(e || new Error('decodeAudioData failed')); } };
    const p = ctx.decodeAudioData(ab, ok, bad);
    if (p && typeof p.then === 'function') p.then(ok, bad);
  });
}

async function b64ToBytes(b64) {
  try {
    const r = await fetch('data:audio/mpeg;base64,' + b64);
    return new Uint8Array(await r.arrayBuffer());
  } catch (e) {
    const s = atob(b64), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
}

// find the audible part and the loudness of a decoded track
function analyse(t, buf) {
  const sr = buf.sampleRate, n = buf.length;
  const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
  let sum = 0, peak = 0, first = -1, last = 0, cnt = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.max(Math.abs(a[i]), Math.abs(b[i]));
    if (v > peak) peak = v;
    if (v > 0.004) { if (first < 0) first = i; last = i; }
    if (i % 7 === 0) { sum += (a[i] * a[i] + b[i] * b[i]) * 0.5; cnt++; }
  }
  const rms = Math.sqrt(sum / Math.max(1, cnt));
  t.norm = Math.min(2.4, Math.max(0.4, TARGET_RMS / (rms || 1)));
  if (peak * t.norm > 0.97) t.norm = 0.97 / peak;
  t.startAt = Math.max(0, first / sr - 0.03);
  t.endAt = Math.min(buf.duration, last / sr + 0.08);
  t.seconds = buf.duration;
}

export class Library {
  constructor() {
    this.tracks = TRACKS.filter((t) => TRACK_DATA[t.file]).map((t, i) => {
      const p = parseTrackName(t.file);
      return { id: i, file: t.file, artist: t.artist ?? p.artist, title: t.title ?? p.title, gain: t.gain ?? 1, norm: 1, startAt: 0, endAt: 0, seconds: 0, buffer: null };
    });
    // the built-in generative tune is NOT selectable from the homepage / 换一首 / first draw / new run;
    // it can only be chosen by a night-time natural track-end hand-over (see Sfx.pickAfterEnd)
    this.defaultTrack = { file: null, isDefault: true, artist: '穿云越谷', title: '默认BGM', gain: 1, norm: 1, startAt: 0, endAt: 0, seconds: 0, buffer: null };
    // pool = the 7 library tracks only; ids are pool indices (the shuffle bag stores them)
    this.pool = this.tracks.map((t, i) => ({ ...t, id: i }));
    this.bag = [];
    this.last = -1;
  }
  get size() { return this.tracks.length; }
  refill() {
    this.bag = this.pool.map((t) => t.id);
    for (let i = this.bag.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
    }
    if (this.bag.length > 1 && this.bag[this.bag.length - 1] === this.last) this.bag.reverse(); // no immediate repeat
  }
  // next random track: every track plays once per cycle, never the same one twice in a row
  pick() {
    if (!this.pool.length) return null;
    if (!this.bag.length) this.refill();
    return this.pool[(this.last = this.bag.pop())];
  }
  peek() {
    if (!this.pool.length) return null;
    if (!this.bag.length) this.refill();
    return this.pool[this.bag[this.bag.length - 1]];
  }
  // decode + analyse (cached). At most `keep` decoded buffers stay in memory.
  async load(t, ctx, keep = []) {
    if (t.buffer) return t;
    for (const o of this.tracks) if (o.buffer && o !== t && !keep.includes(o)) o.buffer = null;
    const bytes = await b64ToBytes(TRACK_DATA[t.file]);
    const buf = await decodeAudioData(ctx, bytes.buffer);
    analyse(t, buf);
    t.buffer = buf;
    return t;
  }
}
