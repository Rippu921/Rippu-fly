#!/usr/bin/env node
// Add music to the library, then run `node build.mjs`.
//
//   node tools/add-music.mjs "<file.mp3>" ["<more.mp3>" | "<folder>"] ...
//
// Each file is transcoded to 128 kbps MP3 (so the single-file game stays small), stored in assets/music/
// under its original name, and appended to src/music/tracks.js. Artist / title come from the file name
// "Artist - Title.mp3" (split at the first " - "); edit the manifest by hand to override them.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MUSIC_DIR = join(root, 'assets', 'music');
const MANIFEST = join(root, 'src', 'music', 'tracks.js');
const BITRATE = 128;
const TOOL_VERSION = 2;   // bump to force a re-encode of everything

export function parseTrackName(file) {
  const base = file.replace(/\.[^.]+$/, '');
  const i = base.indexOf(' - ');
  return i > 0 ? { artist: base.slice(0, i).trim(), title: base.slice(i + 3).trim() } : { artist: '', title: base.trim() };
}

// decode -> 128 kbps MP3, then decode the result again to make sure it is audible
async function transcode(src, dst) {
  const { MPEGDecoder } = await import('mpg123-decoder');
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const dec = new MPEGDecoder();
  await dec.ready;
  const { channelData, samplesDecoded, sampleRate } = dec.decode(new Uint8Array(readFileSync(src)));
  dec.free();
  const ch = channelData.length, enc = new Mp3Encoder(ch, sampleRate, BITRATE), out = [], BLOCK = 1152;
  const to16 = (f, i, n) => {
    const a = new Int16Array(n);
    for (let k = 0; k < n; k++) a[k] = Math.max(-32768, Math.min(32767, Math.round(f[i + k] * 32767)));
    return a;
  };
  for (let i = 0; i < samplesDecoded; i += BLOCK) {
    const n = Math.min(BLOCK, samplesDecoded - i);
    const l = to16(channelData[0], i, n), r = ch > 1 ? to16(channelData[1], i, n) : l;   // lamejs wants 16-bit samples
    const b = enc.encodeBuffer(l, r);
    if (b.length) out.push(Buffer.from(b));
  }
  const f = enc.flush();
  if (f.length) out.push(Buffer.from(f));
  const bytes = Buffer.concat(out);
  writeFileSync(dst, bytes);
  const v = new MPEGDecoder();
  await v.ready;
  const chk = v.decode(new Uint8Array(bytes));
  v.free();
  let peak = 0;
  for (const c of chk.channelData) for (let i = 0; i < chk.samplesDecoded; i += 11) peak = Math.max(peak, Math.abs(c[i]));
  if (peak < 0.02) throw new Error('encoded file is silent: ' + dst);
  return { sampleRate, channels: ch, seconds: samplesDecoded / sampleRate };
}

function manifestFiles(text) {
  return [...text.matchAll(/file:\s*(['"])(.*?)\1/g)].map((m) => m[2]);
}
function appendToManifest(file) {
  const text = readFileSync(MANIFEST, 'utf8');
  if (manifestFiles(text).includes(file)) return false;
  const i = text.lastIndexOf('];');
  if (i < 0) throw new Error('cannot find the end of TRACKS in ' + MANIFEST);
  const line = `  { file: ${JSON.stringify(file)} },\n`;
  writeFileSync(MANIFEST, text.slice(0, i) + line + text.slice(i));
  return true;
}

const args = process.argv.slice(2);
if (!args.length) {
  console.log('usage: node tools/add-music.mjs "<file.mp3>" ["<more.mp3>" | "<folder>"] ...');
  process.exit(1);
}
mkdirSync(MUSIC_DIR, { recursive: true });
const CACHE = join(MUSIC_DIR, '.cache.json');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
if (!existsSync(MANIFEST)) {
  writeFileSync(MANIFEST, `// Music library manifest. \`node tools/add-music.mjs <file.mp3>\` appends new tracks here; hand-edit only to
// override artist / title / gain or to reorder. \`file\` is the name inside assets/music/; when artist / title
// are omitted they are parsed from the file name "Artist - Title.mp3" (split at the first " - ").
export const TRACKS = [
];
`);
}
const files = [];
for (const a of args) {
  const p = resolve(a);
  if (!existsSync(p)) { console.warn('skip (not found):', a); continue; }
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) if (extname(f).toLowerCase() === '.mp3') files.push(join(p, f));
  else files.push(p);
}
for (const src of files) {
  const name = basename(src), dst = join(MUSIC_DIR, name);
  const meta = parseTrackName(name);
  const st = statSync(src), hit = cache[name];
  if (existsSync(dst) && hit && hit.v === TOOL_VERSION && hit.mtimeMs === st.mtimeMs && hit.size === st.size) console.log('cached  ', name);
  else {
    const t0 = Date.now();
    const info = await transcode(src, dst);
    console.log(`encoded ${name}  ${(statSync(dst).size / 1e6).toFixed(2)} MB  ${info.seconds.toFixed(0)} s  ${info.sampleRate} Hz  ${info.channels} ch  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  cache[name] = { v: TOOL_VERSION, mtimeMs: st.mtimeMs, size: st.size };
  console.log(appendToManifest(name) ? `  + ${meta.artist} — ${meta.title}` : '  already in manifest');
}
writeFileSync(CACHE, JSON.stringify(cache, null, 1));
console.log('now run: node build.mjs');
