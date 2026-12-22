import * as THREE from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// display-referred colour (no colour management) -> Vector3 in 0..1
export const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
export function rng32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- value noise ----------
function hash2(ix, iz) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
// normalised fbm, 0..1
export function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, z);
    n += a;
    x = x * 2.03 + 17.1;
    z = z * 2.03 + 9.2;
    a *= 0.5;
  }
  return s / n;
}

// ---------- canyon path (forward = -Z) ----------
export const pathX = (z) =>
  55 * Math.sin(z * 0.0035) + 26 * Math.sin(z * 0.0085 + 1.3) + 8 * Math.sin(z * 0.019 + 0.5);
export const pathDX = (z) =>
  55 * 0.0035 * Math.cos(z * 0.0035) + 26 * 0.0085 * Math.cos(z * 0.0085 + 1.3) + 8 * 0.019 * Math.cos(z * 0.019 + 0.5);
export const halfWidth = (z) => 34 + 12 * Math.sin(z * 0.0052 + 2.0) + 8 * Math.sin(z * 0.0131 + 0.7);
export const WATER_Y = -3.2;

// ---------- terrain height field ----------
export function terrainH(x, z) {
  const d = x - pathX(z);
  const aw = d < 0 ? -d : d;
  const sd = d < 0 ? 17.3 : 41.9;
  const w = halfWidth(z);

  // wall wobble along the canyon + side-canyon bays
  const warp = (fbm(z * 0.017 + sd, 7.7, 2) - 0.5) * 2.0;
  const bay = smooth(0.58, 0.8, fbm(z * 0.008 + sd * 3.3, 1.1, 2));
  let shift = warp * 9 * smooth(w * 0.3, w, aw) + bay * 46;
  if (shift < -0.2 * w) shift = -0.2 * w;

  let t = (aw - shift - w * 0.55) / (w * 1.3);
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  const rim = 100 + 80 * fbm(z * 0.0032 + sd, sd * 0.7, 3);
  const N = 5;
  const tt = t * N, fl = Math.floor(tt), fr = tt - fl;
  const ramp = clamp((fr - 0.3) / 0.7, 0, 1);
  let h = ((fl + ramp * 0.8 + ramp * ramp * (3 - 2 * ramp) * 0.2) / N) * rim;

  // roughness on walls / ledges
  h += (fbm(x * 0.032 + sd, z * 0.032, 3) - 0.5) * 14 * Math.min(1, t * 3);

  // floor: small bumps + river channel
  const floorK = 1 - smooth(0, 0.4, t);
  h += (fbm(x * 0.07, z * 0.07, 2) - 0.5) * 4 * floorK;
  const dip = 1 - smooth(0, w * 0.8, aw);
  h -= 9 * dip;

  // plateau beyond the rim: rolling ground + flat-topped mesas
  if (t >= 1) {
    const e = aw - w * 1.85;
    const m = fbm(x * 0.006 + 5.2, z * 0.006 - 3.1, 3);
    const mesa = smooth(0.52, 0.6, m);
    h += mesa * (28 + 46 * fbm(x * 0.002, z * 0.002, 2)) + (fbm(x * 0.02, z * 0.02, 2) - 0.5) * 10 * smooth(0, 40, e);
  }
  // far land sinks below the horizon so the edge melts into the haze
  if (aw > 760) h = lerp(h, -60, smooth(760, 1250, aw));
  return h;
}
