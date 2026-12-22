import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rng32, vnoise } from './core.js';
import { mats } from './shaders.js';

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
export const TAIL_LAG_SEC = 2.0;   // head -> mid-body takes ~1 s, head -> tail ~2 s
const DIVE_VY = -10;               // m/s: sinking faster than this counts as a dive for the hind-leg pose
const SLOW_SPEED = 30;             // m/s: drifting slower than this (after death, mid-rewind) means the normal pose
const SPH = new THREE.SphereGeometry(1, 18, 12);
const CONE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
const TORUS = new THREE.TorusGeometry(1, 0.1, 10, 40);
const HALO = new THREE.PlaneGeometry(1, 1);

// flame/petal-shaped tuft (base at origin, tip at +Y), vertex-coloured base -> tip
function petal(c0, c1) {
  const pts = [[0.02, 0], [0.55, 0.06], [0.9, 0.22], [1.0, 0.42], [0.8, 0.68], [0.42, 0.9], [0.02, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 7);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i);
    col[i * 3] = lerp(c0[0], c1[0], t); col[i * 3 + 1] = lerp(c0[1], c1[1], t); col[i * 3 + 2] = lerp(c0[2], c1[2], t);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const FUR = petal([0.86, 0.89, 0.95], [0.76, 0.84, 0.98]);   // silver mane, lit or shaded
const BLADE = petal([0.66, 0.77, 1.0], [0.24, 0.4, 0.96]);

function M(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.frustumCulled = false;
  return m;
}
// leaf / flame shape: base at `base`, pointing along `dir`, flat face normal `nrm`
function leaf(geo, mat, base, dir, nrm, len, rad, flat) {
  const y = new V3().copy(dir).normalize();
  const z = new V3().copy(nrm).addScaledVector(y, -nrm.dot(y)).normalize();
  const x = new V3().crossVectors(y, z);
  const m = M(geo, mat, base.x, base.y, base.z);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  m.scale.set(rad, len, rad * flat);
  return m;
}
function fur(x, y, z, dx, dy, dz, len, rad) {
  const m = M(FUR, mats.fur, x, y, z);
  m.quaternion.setFromUnitVectors(UP, new V3(dx, dy, dz).normalize());
  m.scale.set(rad, len, rad * 0.6);
  return m;
}

function fixWinding(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array;
  const a = new V3(), b = new V3(), c = new V3(), e1 = new V3(), e2 = new V3(), fn = new V3(), vn = new V3(), t = new V3();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]);
    fn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    vn.fromBufferAttribute(n, ix[i]).add(t.fromBufferAttribute(n, ix[i + 1])).add(t.fromBufferAttribute(n, ix[i + 2]));
    if (fn.dot(vn) < 0) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; }
  }
  return g;
}

// static tapered tube along a curve
function taperedTube(curve, segs, sides, rad) {
  const fr = curve.computeFrenetFrames(segs, false);
  const pos = [], nor = [], idx = [], P = new V3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; curve.getPointAt(t, P);
    const N = fr.normals[i], B = fr.binormals[i], r = rad(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const nx = c * N.x + s * B.x, ny = c * N.y + s * B.y, nz = c * N.z + s * B.z;
      pos.push(P.x + nx * r, P.y + ny * r, P.z + nz * r); nor.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + 1, c = a + sides + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return fixWinding(g);
}

// dynamic tube: pts[0] is the "head" end (tangent points toward lower index)
const _T = new V3(), _N = new V3(), _B = new V3(), _d = new V3();
function dynTubeGeo(rings, sides) {
  const n = rings * (sides + 1), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const idx = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + 1, c = a + sides + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  g.setIndex(idx);
  return g;
}
function writeTube(geo, pts, sides, radFn, up) {
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
  const n = pts.length, K = sides + 1;
  for (let i = 0; i < n; i++) {
    _T.subVectors(pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]).normalize();
    _N.copy(up).addScaledVector(_T, -up.dot(_T));
    if (_N.lengthSq() < 1e-4) _N.set(0, 0, 1).addScaledVector(_T, -_T.z);   // stable frame through vertical bends
    _N.normalize();
    _B.crossVectors(_T, _N);
    const r = radFn(i / (n - 1));
    for (let j = 0; j < K; j++) {
      const ang = (j / sides) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang), o = (i * K + j) * 3;
      _d.set(c * _B.x + s * _N.x, c * _B.y + s * _N.y, c * _B.z + s * _N.z);
      pos[o] = pts[i].x + _d.x * r; pos[o + 1] = pts[i].y + _d.y * r; pos[o + 2] = pts[i].z + _d.z * r;
      nor[o] = _d.x; nor[o + 1] = _d.y; nor[o + 2] = _d.z;
    }
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
}

const bodyR = (s) =>
  s < 0.14 ? lerp(1.35, 1.95, smooth(0, 0.14, s))
    : s < 0.5 ? lerp(1.95, 1.8, (s - 0.14) / 0.36)
      : lerp(1.8, 0.34, Math.pow((s - 0.5) / 0.5, 1.25));

const _v = new V3(), _side = new V3(), _up = new V3(), _x = new V3(), _y = new V3(), _p = new V3(), _p2 = new V3(), _r = new V3(), _dir = new V3();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3();
const NOP = { pulse: 0, flash: 0, fill: 0, kind: 0 };
// head ellipsoids (x, y, z, rx, ry, rz): skull, neck collar, muzzle, nose
const HEAD_ELL = [[0, 0.2, 0, 2.0, 1.8, 2.2], [0, 0.1, -1.9, 1.5, 1.4, 1.6], [0, -0.15, 2.9, 1.5, 1.1, 2.3], [0, 0.02, 4.6, 1.16, 0.92, 0.98]];

export class Dragon {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.trail = [];
    this.fwd = new V3(0, 0, -1);
    this.hx = new V3(1, 0, 0); this.hy = new V3(0, 1, 0);
    this.S = 60; this.K = 12; this.LEN = 38;
    this.spine = []; this.spineT = []; this.spineN = []; this.spineB = []; this._smooth = [];
    for (let i = 0; i < this.S; i++) {
      this.spine.push(new V3()); this.spineT.push(new V3(0, 0, -1)); this.spineN.push(new V3(0, 1, 0)); this.spineB.push(new V3(1, 0, 0)); this._smooth.push(new V3());
    }
    this.tailLag = TAIL_LAG_SEC;
    this.lagHist = [];
    this.lagUpGain = 5.6;
    this.lagSideGain = 3.4;
    this.spineBendLimit = 0.16;
    // mouth cycles: open for ~4 s, closed for ~1.7 s -> closed about 30% of the time
    this.mouth = { open: true, left: 2.0 + Math.random() * 2.5, amt: 1 };
    // side wind: random gusts alternate left/right and grow when the tail is lifted toward the chase view
    this.gust = { side: Math.random() < 0.5 ? -1 : 1, cur: 0, left: 1.8 + Math.random() * 2.2, power: 0.75 + Math.random() * 0.25, amp: 0, lift: 0 };
    this.head = new THREE.Group();
    this.root.add(this.head);
    this.buildHead();
    this.buildBody();
    this.buildFur();
    this.buildLegs();
    this.buildTail();
    this.FUR = FUR;
    // layer 3 = "light ink" objects (drawn with thinner/softer outlines in the normal pass)
    this.root.traverse((o) => { if (o.isMesh && o.layers.mask === 1) o.layers.set(3); });
    // layer 1 = colour pass only, no ink at all (glows, soft marks)
    for (const o of this.noInk) o.layers.set(1);
    this.buildBelly();
  }

  reset(head, dir) {
    this.trail.length = 0;
    for (let i = 0; i < 160; i++) this.trail.push(new V3().copy(head).addScaledVector(dir, -i * 0.6));
    this.fwd.copy(dir);
    this.lagHist.length = 0;
  }

  sample(dist, out) {
    const tr = this.trail;
    let n = tr.length - 1, ax = tr[n].x, ay = tr[n].y, az = tr[n].z, rem = dist;
    while (n > 0) {
      const b = tr[n - 1], dx = ax - b.x, dy = ay - b.y, dz = az - b.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l >= rem) { const k = rem / (l || 1); return out.set(ax - dx * k, ay - dy * k, az - dz * k); }
      rem -= l; ax = b.x; ay = b.y; az = b.z; n--;
    }
    return out.set(ax, ay, az);
  }

  // sample the recorded steering signal at a past time (linear between frames)
  lagAt(when, key) {
    const h = this.lagHist;
    if (!h.length || when <= h[0].t) return 0;
    const last = h[h.length - 1];
    if (when >= last.t) return last[key];
    let lo = 0, hi = h.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (h[m].t <= when) lo = m; else hi = m;
    }
    const a = h[lo], b = h[hi], k = (when - a.t) / Math.max(1e-6, b.t - a.t);
    return a[key] + (b[key] - a[key]) * k;
  }

  // Chase-camera helper. The body trails along the flown path, so a steep descent leaves the rear body
  // and tail hanging above the head, straight across the chase view. Returns the smallest camera height
  // (relative to the head) at which the line from the camera to a look-ahead point clears every rear
  // ring and the tail tuft by `margin`. camZ / lookZ / lookY are offsets from the head (behind = +z).
  sightLineFloor(head, camZ, lookZ, lookY, margin = 3) {
    const S = this.S, L = this.LEN, span = camZ - lookZ;
    if (!(span > 1)) return -Infinity;                   // camera not behind the dragon: nothing to clear
    let need = -Infinity;
    const test = (p, r) => {
      const u = (camZ - (p.z - head.z)) / span;       // 0 at the lens, 1 at the look-ahead point
      if (u <= 0 || u >= 0.9) return;                 // only what sits between the lens and the target
      const v = (p.y - head.y + r + margin - lookY * u) / (1 - u);
      if (v > need) need = v;
    };
    for (let i = 0; i < S; i++) {
      const s = i / (S - 1);
      if (1.6 + s * L < 8) continue;                  // head and neck are the intended subject of the view
      test(this.spine[i], Math.max(bodyR(s), 0.5));
    }
    const tip = this.spine[S - 1], T = this.spineT[S - 1];   // tail tuft: blades fan out 6-9.5 m behind the last ring and splay ~3 m off the axis
    for (let k = 1; k <= 8; k++) test(_p.copy(tip).addScaledVector(T, -k * 1.1), 3.0);
    return need;
  }

  buildHead() {
    const h = this.head, W = mats.dragonWhite;
    const add = (m) => { h.add(m); return m; };
    // skull, muzzle, nose
    add(M(SPH, W, 0, 0.2, 0, 2.0, 1.8, 2.2));
    add(M(SPH, W, 0, 0.1, -1.9, 1.5, 1.4, 1.6));   // neck collar: hides the tube joint from every angle
    add(M(SPH, W, 0, -0.15, 2.9, 1.5, 1.1, 2.3));
    add(M(SPH, W, 0, 0.02, 4.6, 1.16, 0.92, 0.98));
    for (const s of [-1, 1]) {
      add(M(SPH, mats.dark, s * 0.45, 0.34, 5.42, 0.19, 0.11, 0.11));
      // half-lidded almond eye (heavy upper lid, dark lash line), blue brow + cheek mark
      const e = new THREE.Group();
      e.position.set(s * 1.2, 0.78, 1.9);
      e.rotation.y = s * 0.62;
      h.add(e);
      e.add(M(SPH, mats.eyeWhite, 0, 0, 0, 0.58, 0.52, 0.34));
      e.add(M(SPH, mats.iris, -s * 0.04, -0.05, 0.2, 0.37, 0.4, 0.2));
      e.add(M(SPH, mats.dark, -s * 0.04, -0.06, 0.32, 0.17, 0.22, 0.1));
      e.add(M(SPH, mats.eyeWhite, -s * 0.04 + 0.12, 0.05, 0.4, 0.085, 0.085, 0.05));
      e.add(M(SPH, mats.dragonWhite, 0, 0.3, 0.04, 0.66, 0.34, 0.42, 0.22, 0, 0));
      e.add(M(SPH, mats.dark, 0, 0.07, 0.3, 0.56, 0.05, 0.2, 0.22, 0, 0));
      // flame brow: thick rounded head at the inner end, tapering up and back toward the horn
      // (eye-local +x points outward/back on the right side and inward/front on the left, hence -s)
      const bx = -s;
      e.add(M(SPH, mats.blue, bx * 0.6, 0.5, 0.12, 0.42, 0.2, 0.3));
      e.add(leaf(FUR, mats.blue, new V3(bx * 0.5, 0.5, 0.1), new V3(-bx * 1.75, 0.55, -0.25), new V3(0, 0.35, 1), 2.0, 0.36, 0.62));
      e.add(M(SPH, mats.blue, s * 0.05, -0.72, 0.05, 0.11, 0.34, 0.2, 0, 0, s * 0.35));
      add(M(CONE, mats.eyeWhite, s * 0.82, -0.95, 4.0, 0.15, 0.5, 0.15, Math.PI, 0, 0));
    }
    // lower jaw, slightly open
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.7, 1.1);
    jaw.rotation.x = 0.2;
    h.add(jaw);
    this.jaw = jaw;
    jaw.add(M(SPH, W, 0, -0.5, 1.8, 1.3, 0.58, 2.3));
    jaw.add(M(SPH, mats.pink, 0, -0.08, 2.0, 1.0, 0.2, 1.8));
    for (const s of [-1, 1]) jaw.add(M(CONE, mats.eyeWhite, s * 0.8, -0.12, 3.6, 0.13, 0.42, 0.13));
    // horns (gold, antler-like), rising above the mane
    for (const s of [-1, 1]) {
      const c1 = new THREE.QuadraticBezierCurve3(new V3(s * 0.85, 1.7, -0.2), new V3(s * 1.75, 4.7, -0.5), new V3(s * 1.5, 6.7, -3.7));
      add(new THREE.Mesh(taperedTube(c1, 12, 7, (t) => 0.58 * (1 - t) + 0.06), mats.gold)).frustumCulled = false;
      const c2 = new THREE.QuadraticBezierCurve3(new V3(s * 1.4, 3.5, -0.65), new V3(s * 2.6, 4.3, -0.9), new V3(s * 3.0, 5.5, -2.1));
      add(new THREE.Mesh(taperedTube(c2, 6, 6, (t) => 0.34 * (1 - t) + 0.05), mats.gold)).frustumCulled = false;
    }
    // ears: leaf-shaped, set behind the eyes and below the horns, pink inside
    for (const s of [-1, 1]) {
      const base = new V3(s * 1.45, 0.3, 0.0), dir = new V3(s * 0.72, 0.62, -0.38), nrm = new V3(s * 0.55, -0.1, 0.85).normalize();
      add(leaf(FUR, mats.dragonWhite, base, dir, nrm, 2.8, 0.9, 0.3));
      add(leaf(FUR, mats.pink, base.clone().addScaledVector(nrm, 0.17), dir, nrm, 2.1, 0.58, 0.2));
    }
    // mane ruff, kept behind the face (irregular layered locks)
    const mr = rng32(31);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + (mr() - 0.5) * 0.25, cx = Math.cos(a), sy = Math.sin(a);
      add(fur(cx * 1.65, 0.15 + sy * 1.5, -0.7, cx * (0.35 + 0.3 * mr()), sy * (0.2 + 0.3 * mr()), -1.0, 2.3 + mr() * 1.3, 0.85 + mr() * 0.25));
    }
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2 + (mr() - 0.5) * 0.25, cx = Math.cos(a), sy = Math.sin(a);
      add(fur(cx * 1.45, 0.1 + sy * 1.35, -1.7, cx * (0.3 + 0.3 * mr()), sy * (0.15 + 0.3 * mr()), -1.0, 3.0 + mr() * 1.6, 0.95 + mr() * 0.3));
    }
    for (let i = 0; i < 2; i++) add(fur(0, 1.85, 0.6 - i * 0.9, 0, 1, -0.8 - i * 0.3, 2.2, 0.7));
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) add(fur(s * (1.7 + 0.15 * i), -0.9 - 0.35 * i, 0.2 - i * 0.9, s * 0.6, -0.6, -1.0, 3.2 - i * 0.4, 0.85));
    for (let i = 0; i < 2; i++) add(fur((i - 0.5) * 0.7, -1.6, 1.4, (i - 0.5) * 0.5, -1, -0.5, 2.0, 0.7));
    // whiskers
    this.whisk = [];
    for (const s of [-1, 1]) {
      const SEG = 14, SIDES = 5, geo = dynTubeGeo(SEG + 1, SIDES);
      const m = new THREE.Mesh(geo, mats.dragonWhite);
      m.frustumCulled = false;
      h.add(m);
      this.whisk.push({ s, geo, SIDES, pts: Array.from({ length: SEG + 1 }, () => new V3()), init: false });
    }
  }

  buildBody() {
    const S = this.S, K = this.K, n = S * (K + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const col = new Float32Array(n * 3);
    for (let i = 0; i < S; i++) {
      const s = i / (S - 1), tb = smooth(0.7, 0.97, s);
      for (let j = 0; j <= K; j++) {
        const a = (j / K) * Math.PI * 2, sn = Math.sin(a), o = (i * (K + 1) + j) * 3;
        const db = smooth(0.55, 1.0, sn) * 0.5 * (1 - tb);
        col[o] = lerp(1 - 0.13 * db, 0.33, tb);
        col[o + 1] = lerp(1 - 0.06 * db, 0.5, tb);
        col[o + 2] = lerp(1, 0.97, tb);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const idx = [];
    for (let i = 0; i < S - 1; i++) for (let j = 0; j < K; j++) {
      const a = i * (K + 1) + j, b = a + 1, c = a + K + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    g.setIndex(idx);
    this.bodyGeo = g;
    const m = new THREE.Mesh(g, mats.fur);
    m.frustumCulled = false;
    this.root.add(m);
  }

  buildFur() {
    const r = rng32(77);
    this.fur = [];
    // neck mane: wraps over the top from one side to the other
    for (let k = 0; k < 24; k++) {
      const s = 0.03 + 0.19 * Math.pow(k / 24, 1.1);
      this.fur.push({
        s, ang: -0.35 + (k % 6) * 0.6 + (r() - 0.5) * 0.25, out: 0.85,
        len: (2.5 - 3.5 * s) * (0.8 + 0.4 * r()), rad: (1.0 - 1.0 * s) * (0.8 + 0.4 * r()), ph: r() * 6.28,
      });
    }
    // slim swept-back dorsal spikes, classic dragon ridge
    for (let k = 0; k < 20; k++) {
      const s = 0.23 + 0.72 * (k / 19);
      this.fur.push({ s, ang: Math.PI / 2, out: 0.38, len: (1.6 - 0.6 * s) * (0.85 + 0.3 * r()), rad: 0.36 * (1 - 0.3 * s), ph: r() * 6.28, flat: 0.5 });
    }
    this.furMesh = new THREE.InstancedMesh(FUR, mats.fur, this.fur.length);
    this.furMesh.frustumCulled = false;
    this.root.add(this.furMesh);
  }

  buildLegs() {
    this.legs = [];
    this.noInk = [];
    this.stream = { on: false, left: 3 + Math.random() * 5 };   // hind paws: streamlined "fin" pose about half of the time
    const talon = (parent, p0, p1, p2, r0) => {
      const m = new THREE.Mesh(taperedTube(new THREE.QuadraticBezierCurve3(p0, p1, p2), 6, 6, (u) => r0 * (1 - u) + 0.02), mats.claw);
      m.frustumCulled = false;
      parent.add(m);
    };
    for (const [s, front] of [[0.13, true], [0.52, false]]) for (const side of [-1, 1]) {
      const L = front ? 1 : 1.5;   // the hind legs are clearly longer than the front ones
      const leg = new THREE.Group(), hip = new THREE.Group(), knee = new THREE.Group(), wrist = new THREE.Group();
      leg.add(hip); hip.add(knee); knee.add(wrist);
      // thigh + elbow tufts
      hip.add(M(SPH, mats.dragonWhite, 0, -0.85 * L, -0.15, 0.98, 1.6 * L, 1.08));
      for (let i = 0; i < 3; i++) hip.add(fur(-0.25 + 0.25 * i, (-0.7 - 0.45 * i) * L, -0.8, 0, -0.3, -1, 1.9 - i * 0.2, 0.55));
      // shin
      knee.position.set(0, -1.95 * L, 0.05);
      knee.add(M(SPH, mats.dragonWhite, 0, -0.6 * L, 0.1, 0.7, 1.25 * L, 0.76));
      // the space ring sits on the front legs only (as in the reference art)
      let ring = null, ring2 = null;
      const motes = [];
      if (front) {
        // space ring: bright core + spinning dashed inner ring + soft halo
        ring = new THREE.Group();
        ring.position.set(0, -1.0, 0.12);
        ring.rotation.x = Math.PI / 2;
        ring2 = M(TORUS, mats.gate, 0, 0, 0, 0.7, 0.7, 0.7);
        const core = M(TORUS, mats.ring, 0, 0, 0, 1, 1, 1), halo = M(HALO, mats.haloRing, 0, 0, 0, 4.6, 4.6, 4.6);
        this.noInk.push(halo);
        // light that floods the gap between the two rings (gear-up / rewind) + orbiting motes
        const fill = M(HALO, mats.ringFill, 0, 0, 0, 2, 2, 1);
        this.noInk.push(fill);
        ring.add(core, ring2, halo, fill);
        for (let k = 0; k < 8; k++) { const mo = M(SPH, mats.ring, 0, 0, 0, 0.02); this.noInk.push(mo); ring.add(mo); motes.push(mo); }
        knee.add(ring);
      }
      // paw: palm + four toes (each on its own joint, with talon and pad) + rear dewclaw
      wrist.position.set(0, -1.5 * L, 0.2);
      const paw = new THREE.Group();
      paw.scale.setScalar(front ? 1 : 1.1);
      wrist.add(paw);
      const py = -0.2, pz = 0.2;
      paw.add(M(SPH, mats.legBlue, 0, py, pz, 0.85, 0.45, 0.9));
      const toes = [];
      for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 0.5, dx = Math.sin(a), dz = Math.cos(a);
        const toe = new THREE.Group();
        toe.rotation.order = 'YXZ';
        toe.position.set(dx * 0.55, py - 0.05, pz + dz * 0.55);
        toe.rotation.y = a;
        toe.add(M(SPH, mats.legBlue, 0, 0, 0.6, 0.3, 0.28, 0.7));
        talon(toe, new V3(0, 0.03, 1.1), new V3(0, 0.19, 1.75), new V3(0, -0.75, 2.1), 0.22);
        const pad = M(SPH, mats.gold, 0, -0.31, 0.6, 0.3, 0.2, 0.4);
        toe.add(pad);
        paw.add(toe);
        toes.push({ toe, pad, a });
      }
      talon(paw, new V3(side * 0.4, py, pz - 0.5), new V3(side * 0.8, py + 0.1, pz - 1.1), new V3(side * 0.85, py - 0.7, pz - 1.45), 0.18);
      paw.add(M(SPH, mats.gold, 0, py - 0.44, pz + 0.05, 0.66, 0.27, 0.7));
      paw.add(M(SPH, mats.gold, 0, py - 0.42, pz - 0.5, 0.44, 0.22, 0.4));
      this.root.add(leg);
      this.legs.push({
        s, side, front, leg, hip, knee, wrist, ring, ring2, motes, toes,
        phase: (front ? 0 : 1.6) + (side > 0 ? 0 : 0.9),
        // front paws: one random action every 5-12 s (sideways wiggle, or a little pad pinch).
        // The third streamlined pose is NOT in this random sequence; it only appears while Shift is held.
        act: front ? { kind: 0, next: 1 + Math.random() * 4, t: 9, dur: 1, amp: 0, freq: 2, reps: 1 } : null,
        // hind paws: blend into the streamlined "fin" pose
        fin: 0, finK: side > 0 ? 2.4 : 1.8,
      });
    }
  }

  // subtle ventral marks: navel on the mid-belly, and a vertical hand-drawn cloacal slit behind the hind legs
  buildBelly() {
    this.belly = [];
    const mk = (s, mat, sx, sy, sz) => {
      const m = M(SPH, mat, 0, 0, 0, sx, sy, sz);
      m.layers.set(1);
      this.root.add(m);
      this.belly.push({ s, m, sx, sy, sz });
    };
    mk(0.3, mats.navel, 0.3, 0.07, 0.24);

    // cloaca: a single tapered ink line along the body's long axis (vertical in the belly view).
    // No pink fill and no volume: just the line, resting just outside the belly surface.
    const g = new THREE.PlaneGeometry(0.07, 0.62, 1, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i) / 0.31;                               // -1..1 along the slit
      const taper = 0.25 + 0.75 * Math.cos(u * Math.PI * 0.5);  // thin ends, full center
      p.setX(i, p.getX(i) * taper);
    }
    g.rotateX(-Math.PI / 2);                                    // plane Y -> local Z (head-tail axis)
    const line = new THREE.Mesh(g, mats.cloacaLine);
    line.layers.set(1);
    line.renderOrder = 2;
    this.root.add(line);
    this.belly.push({ s: 0.57, m: line, sx: 1, sy: 1, sz: 1, line: true });
  }

  buildTail() {
    const r = rng32(9);
    this.tail = new THREE.Group();
    this.root.add(this.tail);
    this.tail.add(M(SPH, mats.blue, 0, 0, 0, 0.55, 0.55, 0.7));
    this.blades = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, len = 6 + r() * 3.5;
      const m = M(BLADE, mats.fur, 0, 0, 0, 0.95, len, 0.5);
      this.tail.add(m);
      this.blades.push({ m, ax: Math.cos(a) * 0.5, ay: Math.sin(a) * 0.36, ph: r() * 6.28 });
    }
  }

  update(dt, t, head, vel, roll, boost, skill = NOP, swing = 0, boostHeld = false) {
    // --- trail ---
    const tr = this.trail, last = tr[tr.length - 1];
    if (last.distanceToSquared(head) > 0.36) { tr.push(head.clone()); if (tr.length > 420) tr.shift(); } else last.copy(head);

    // --- head ---
    _v.copy(vel).normalize();
    this.fwd.lerp(_v, 1 - Math.exp(-9 * dt)).normalize();
    _side.crossVectors(this.fwd, UP).normalize();
    _up.copy(UP).multiplyScalar(Math.cos(roll)).addScaledVector(_side, Math.sin(roll)).normalize();
    _x.crossVectors(_up, this.fwd).normalize();
    _y.crossVectors(this.fwd, _x);
    this.hx.copy(_x); this.hy.copy(_y);
    _m.makeBasis(_x, _y, this.fwd);
    _m.setPosition(head);
    _m.decompose(this.head.position, this.head.quaternion, this.head.scale);

    // record the head's world steering velocity (up / sideways); each body ring reads a delayed sample
    this.lagHist.push({
      t,
      up: clamp(vel.y / 58, -1.25, 1.25),
      side: clamp(vel.x / 58, -1.25, 1.25),
    });
    while (this.lagHist.length > 2 && this.lagHist[0].t < t - 4.6) this.lagHist.shift();

    // side-wind system: alternate sides at random intervals; a lifted tail catches more of the gust
    // and swings out of the chase view instead of covering the player's forward view.
    const gust = this.gust;
    gust.lift = Math.max(0, this.lagAt(t - this.tailLag, 'up'));
    gust.left -= dt;
    if (gust.left <= 0) {
      gust.side = -gust.side;
      gust.left = 1.6 + Math.random() * 2.5;
      gust.power = 0.75 + Math.random() * 0.25;
    }
    gust.cur = damp(gust.cur, gust.side * gust.power, 3.2, dt);
    gust.amp = 2.4 + 7.4 * smooth(0.12, 0.85, gust.lift) + 1.5 * smooth(50, 160, head.y);

    // --- spine ---
    const S = this.S, L = this.LEN;
    for (let i = 0; i < S; i++) {
      const s = i / (S - 1), dist = 1.6 + s * L;
      this.sample(dist, _p);
      // neck: the first rings are pinned to the back of the skull and blend into the flown path,
      // so fast vertical moves can never open a gap between head and body
      const nk = smooth(0, 7, dist);
      if (nk < 1) _p.lerpVectors(_p2.copy(head).addScaledVector(this.fwd, -dist), _p, nk);
      // idle undulation, irregular rather than one fixed wave
      const amp = 1.3 * smooth(2, 10, dist) * (1 - 0.3 * s);
      const n0 = vnoise(t * 0.5, 1.7);
      _p.y += amp * (Math.sin(dist * 0.33 - t * 5.0 + n0 * 4.0) + 0.5 * (vnoise(dist * 0.11 + t * 0.7, 2.2) - 0.5));
      _p.x += 0.6 * amp * Math.sin(dist * 0.26 - t * 4.1 + 1.3 + n0 * 3.0);
      if (swing > 0.01 && s > 0.12) {
        // hard keyboard turns: the mid-body and tail whip about at random (noise-driven phase and strength)
        this.sample(dist - 1.2, _p2);
        const lx = -(_p2.z - _p.z), lz = _p2.x - _p.x, ll = Math.hypot(lx, lz) || 1;
        const k = Math.pow((s - 0.12) / 0.88, 1.25) * swing;
        const n1 = vnoise(t * 0.9, 3.3), n2 = vnoise(t * 1.9, 7.7), n3 = vnoise(t * 0.6, 11.1);
        const w = 0.6 * Math.sin(dist * 0.46 - t * 9.0 + n1 * 6.283)
          + 0.5 * Math.sin(dist * 0.29 + t * 6.3 + n2 * 9.0)
          + 1.4 * (vnoise(dist * 0.16 - t * 2.4, 5.5 + n3 * 3.0) - 0.5);
        const a = k * (2.6 + 1.6 * n2);
        _p.x += (lx / ll) * a * w;
        _p.z += (lz / ll) * a * w;
        _p.y += k * 1.2 * Math.sin(dist * 0.38 - t * 7.3 + n2 * 6.283);
      }
      // Traveling steering wave: the head answers at once, the middle around TAIL_LAG_SEC / 2,
      // and the tail at TAIL_LAG_SEC. Delays are fixed by body position, never triggered by the
      // latest key press; a small smooth jitter per ring keeps the wave from looking mechanical.
      const lw = Math.pow(s, 1.25);
      if (lw > 0.0001) {
        // smooth (not per-ring random) delay drift: natural variation without ripples between neighbours
        const drift1 = vnoise(s * 2.6 + 4.7, t * 0.19) - 0.5;
        const drift2 = vnoise(s * 5.4 + 1.3, t * 0.11 + 7.0) - 0.5;
        const delay = Math.max(0, this.tailLag * s + s * (0.20 * drift1 + 0.12 * drift2));
        _p.y += this.lagAt(t - delay, 'up') * this.lagUpGain * lw;
        _p.x += this.lagAt(t - delay, 'side') * this.lagSideGain * lw;
      }
      const gw = Math.pow(s, 1.35);
      if (gw > 0.001) {
        const flutter = (vnoise(s * 3.6 + 21.0, t * 0.75) - 0.5) * 0.35;
        _p.x += (gust.cur + flutter) * gust.amp * gw;
      }
      this.spine[i].copy(_p);
    }
    // light spatial smoothing: the steering wave plus trail-polyline kinks must never fold the tube
    const sm = this._smooth;
    for (let i = 0; i < S; i++) sm[i].copy(this.spine[i]);
    for (let i = 8; i < S - 1; i++) {
      this.spine[i].copy(sm[i]).multiplyScalar(0.52).addScaledVector(sm[i - 1], 0.24).addScaledVector(sm[i + 1], 0.24);
    }
    // curvature limiter: a long smooth wave is fine, but a sharp local kink can fold the tube
    if (this.spineBendLimit > 0) {
      for (let pass = 0; pass < 6; pass++) {
        for (let n = 0; n < S - 9; n++) {
          const i = pass % 2 ? S - 2 - n : 8 + n;
          _p.copy(this.spine[i - 1]).add(this.spine[i + 1]).multiplyScalar(0.5);
          _p2.copy(this.spine[i]).sub(_p);
          const dl = _p2.length();
          if (dl > this.spineBendLimit) this.spine[i].copy(_p).addScaledVector(_p2, this.spineBendLimit / dl);
        }
      }
    }
    for (let i = 0; i < S; i++) {
      const T = this.spineT[i], N = this.spineN[i], B = this.spineB[i];
      T.subVectors(this.spine[Math.max(0, i - 1)], this.spine[Math.min(S - 1, i + 1)]).normalize();
      N.copy(UP).addScaledVector(T, -T.y);
      if (N.lengthSq() < 1e-4) N.set(0, 0, 1).addScaledVector(T, -T.z);       // avoid a degenerate up vector at vertical bends
      N.normalize();
      B.crossVectors(T, N);
    }
    writeTube(this.bodyGeo, this.spine, this.K, bodyR, UP);

    // --- fur along the back ---
    for (let k = 0; k < this.fur.length; k++) {
      const f = this.fur[k], fi = f.s * (S - 1), i0 = Math.min(S - 2, Math.floor(fi)), fr = fi - i0;
      const P = _p.lerpVectors(this.spine[i0], this.spine[i0 + 1], fr);
      const T = this.spineT[i0], N = this.spineN[i0], B = this.spineB[i0];
      const ca = Math.cos(f.ang), sa = Math.sin(f.ang);
      _r.set(N.x * sa + B.x * ca, N.y * sa + B.y * ca, N.z * sa + B.z * ca);
      const rr = bodyR(f.s) * 0.8;
      P.addScaledVector(_r, rr);
      _dir.copy(T).multiplyScalar(-1).addScaledVector(_r, f.out).addScaledVector(N, 0.14 * Math.sin(t * 6 + f.ph)).normalize();
      _q.setFromUnitVectors(UP, _dir);
      _s.set(f.rad, f.len, f.rad * (f.flat ?? 0.45));
      this.furMesh.setMatrixAt(k, _m.compose(P, _q, _s));
    }
    this.furMesh.instanceMatrix.needsUpdate = true;

    // --- legs ---
    // hind paws: about half of every minute in the streamlined "fin" pose (26-34 s on, 26-34 s off)
    // holding Shift (or touch boost) overrides both: hind legs go into the fin pose and the front paws
    // enter their third, streamlined pose, which never appears in the normal random action sequence.
    // Round 12: in a dive the hind legs leave the fin pose and dangle like the front paws; only a held boost keeps it.
    this.stream.left -= dt;
    if (this.stream.left <= 0) { this.stream.on = !this.stream.on; this.stream.left = 26 + Math.random() * 8; }
    const forced = !!boostHeld;
    const diving = vel.y < DIVE_VY;
    const slow = vel.length() < SLOW_SPEED;   // round 13: a slow drift (after death) is no time for the streamlined fin pose
    const fu = mats.ringFill.uniforms;
    fu.uFill.value = skill.fill; fu.uKind.value = skill.kind;
    for (const g of this.legs) {
      const i0 = Math.round(g.s * (S - 1));
      const T = this.spineT[i0], N = this.spineN[i0], B = this.spineB[i0], rr = bodyR(g.s);
      _x.crossVectors(N, T);
      _m.makeBasis(_x, N, T);
      _p.copy(this.spine[i0]).addScaledVector(B, g.side * rr * 0.82).addScaledVector(N, -rr * 0.4);
      _m.setPosition(_p);
      _m.decompose(g.leg.position, g.leg.quaternion, g.leg.scale);
      const ph = g.phase, w = t * 2.6;
      let hipX = (g.front ? -0.25 : 0.45) + 0.42 * Math.sin(w + ph) + boost * 0.6;
      let kneeX = (g.front ? 0.3 : -0.25) + 0.32 * Math.sin(w + ph + 0.9) + boost * 0.35, kneeZ = 0;
      // the paw dangles on its own: faster rhythm, own phase, trails with climb / bank
      let wristX = (g.front ? -0.15 : 0.15) + 0.5 * Math.sin(t * 3.4 + ph * 1.7 + 0.6) - vel.y * 0.01 + boost * 0.5;
      let wristZ = 0.45 * Math.sin(t * 2.3 + ph * 2.9 + 1.9) + roll * 0.9;
      let hipZ = -g.side * (0.1 + 0.07 * Math.sin(t * 2.1 + ph * 2.3));
      if (!g.front) {
        // second hind-leg action: the paws trail behind like fins, backs of the paws upright, letting the air flow past
        g.fin = damp(g.fin, (forced || (this.stream.on && !diving && !slow)) ? 1 : 0, g.finK, dt);
        const f = smooth(0, 1, g.fin);
        hipX = lerp(hipX, 1.3, f); hipZ = lerp(hipZ, -g.side * 0.42, f); kneeX = lerp(kneeX, 0.1, f); wristX = lerp(wristX, 1.4, f); wristZ = lerp(wristZ, g.side * 1.2, f);
      } else {
        // always restore the toes first, so an interrupted pinch can never leave them squeezed
        for (const T of g.toes) { T.toe.rotation.y = T.a; T.toe.rotation.x = 0; T.pad.scale.set(0.3, 0.2, 0.4); }
        const a = g.act;
        if (!forced) {
          if (t > a.next) {
            a.kind = Math.random() < 0.5 ? 0 : 1; a.t = 0;
            if (a.kind === 0) { a.dur = 0.9 + Math.random() * 0.9; a.amp = (0.5 + Math.random() * 0.55) * (Math.random() < 0.5 ? -1 : 1); a.freq = 1.2 + Math.random() * 1.2; }
            else { a.dur = 1.0 + Math.random() * 0.6; a.reps = 1 + ((Math.random() * 2) | 0); }
            a.next = t + a.dur + 5 + Math.random() * 7;
          }
          if (a.t < a.dur) {
            a.t += dt;
            const u = Math.min(1, a.t / a.dur);
            if (a.kind === 0) {
              // sideways wiggle
              const off = a.amp * Math.sin(Math.PI * u) * Math.sin(u * Math.PI * 2 * a.freq);
              wristZ += off * 1.3; kneeZ = off * 0.45;
            } else {
              // pad pinch: the paw turns its pads to the camera and the toes squeeze them
              const env = Math.sin(Math.PI * u);
              wristX += 1.45 * env;
              for (let i = 0; i < 4; i++) {
                const T = g.toes[i], q = Math.pow(Math.sin(Math.PI * clamp(u * a.reps * 1.2 - i * 0.06, 0, 1)), 2) * env;
                T.toe.rotation.y = T.a * (1 - 0.72 * q);
                T.toe.rotation.x = 0.3 * q;
                T.pad.scale.set(0.3 * (1 + 0.3 * q), 0.2 * (1 - 0.45 * q), 0.4 * (1 + 0.3 * q));
              }
            }
          }
        }
        // third front-paw pose: both paws sweep back like the hind fins, backs upright in the airflow
        g.fin = damp(g.fin, forced ? 1 : 0, g.finK, dt);
        const f = smooth(0, 1, g.fin);
        if (f > 0.001) {
          hipX = lerp(hipX, 1.24, f); hipZ = lerp(hipZ, -g.side * 0.44, f); kneeX = lerp(kneeX, 0.08, f); wristX = lerp(wristX, 1.62, f); wristZ = lerp(wristZ, g.side * 1.18, f);
        }
      }
      g.hip.rotation.x = hipX; g.hip.rotation.z = hipZ;
      g.knee.rotation.x = kneeX; g.knee.rotation.z = kneeZ;
      g.wrist.rotation.x = wristX; g.wrist.rotation.z = wristZ;
      if (g.ring) g.ring.scale.setScalar(1.35 * (1 + skill.pulse * (0.1 + 0.12 * Math.sin(t * 7)) + skill.flash * 1.8 + 0.12 * skill.fill));
      if (g.ring2) g.ring2.rotation.z = t * (1.6 + 6 * skill.fill);
      for (let k = 0; k < g.motes.length; k++) {
        const a = t * (1.8 + 0.7 * (k % 3)) * (k % 2 ? 1 : -1) + k * 0.785, mo = g.motes[k];
        mo.position.set(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0);
        mo.scale.setScalar(0.015 + 0.075 * skill.fill * (0.55 + 0.45 * Math.sin(t * 9 + k * 1.7)));
      }
    }

    // --- mouth ---
    // random open/close beats: open ~4.1 s, closed ~1.7 s -> closed for roughly 30% of the time
    this.mouth.left -= dt;
    if (this.mouth.left <= 0) {
      this.mouth.open = !this.mouth.open;
      this.mouth.left = this.mouth.open ? 3.1 + Math.random() * 2.1 : 1.2 + Math.random() * 1.0;
    }
    this.mouth.amt = damp(this.mouth.amt, this.mouth.open ? 1 : 0, this.mouth.open ? 7 : 10, dt);
    this.jaw.rotation.x = lerp(0.015, 0.2, this.mouth.amt);

    // --- ventral marks ---
    for (const b of this.belly) {
      const i0 = Math.round(b.s * (S - 1)), N = this.spineN[i0], B = this.spineB[i0], T = this.spineT[i0];
      _m.makeBasis(B, N, T);
      _p.copy(this.spine[i0]).addScaledVector(N, -bodyR(b.s) * (b.line ? 1.032 : 0.975));
      _m.setPosition(_p);
      _m.decompose(b.m.position, b.m.quaternion, b.m.scale);
      if (!b.line) b.m.scale.set(b.sx, b.sy, b.sz);
    }

    // --- tail tuft ---
    const T = this.spineT[S - 1], N = this.spineN[S - 1], B = this.spineB[S - 1];
    _m.makeBasis(B, N, _v.copy(T).multiplyScalar(-1));
    _m.setPosition(this.spine[S - 1]);
    _m.decompose(this.tail.position, this.tail.quaternion, this.tail.scale);
    for (const b of this.blades) {
      _dir.set(b.ax + 0.12 * Math.sin(t * 5 + b.ph), b.ay + 0.12 * Math.cos(t * 4.3 + b.ph), 1).normalize();
      b.m.quaternion.setFromUnitVectors(UP, _dir);
    }

    // --- whiskers ---
    // They trail behind every sideways / vertical move (keyboard or mouse), flare with altitude, wobble at random,
    // and are pushed out of the body so they can never cut through it.
    this.head.updateMatrixWorld(true);
    const vLat = clamp(vel.dot(this.hx) / 60, -1, 1), vUp = clamp(vel.dot(this.hy) / 60, -1, 1);
    const hgt = clamp((head.y - 10) / 190, 0, 1), amp = 0.75 + 0.9 * hgt, mv = clamp(Math.abs(vLat) + Math.abs(vUp), 0, 1.5);
    _m2.copy(this.head.matrixWorld).invert();
    for (const w of this.whisk) {
      const n = w.pts.length;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), k = Math.pow(u, 1.35);
        const n1 = vnoise(t * 1.7 + w.s * 9.1, u * 2.6 + 1.3) - 0.5, n2 = vnoise(t * 2.3 + w.s * 4.7, u * 3.1 + 8.2) - 0.5;
        const x = w.s * (1.0 + 2.9 * Math.pow(u, 0.8) + 0.35 * u * Math.sin(u * 7 - t * 5));
        const y = -0.35 - 1.1 * u * u + (0.35 + 0.9 * hgt) * u * Math.sin(u * 6 - t * 4.2 + w.s) + 1.3 * hgt * u * u;
        const z = 4.9 - 8.2 * u;
        _p.set(
          x - vLat * 2.6 * k * amp + n1 * (0.9 + 2.2 * mv) * k * amp,
          y - vUp * 2.0 * k * amp + n2 * (0.9 + 2.0 * mv) * k * amp,
          z,
        );
        if (i > 0) for (const e of HEAD_ELL) {   // keep out of the head
          const ex = (_p.x - e[0]) / e[3], ey = (_p.y - e[1]) / e[4], ez = (_p.z - e[2]) / e[5];
          const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (d < 1.14 && d > 1e-4) { const q = 1.14 / d; _p.set(e[0] + ex * q * e[3], e[1] + ey * q * e[4], e[2] + ez * q * e[5]); }
        }
        _p.applyMatrix4(this.head.matrixWorld);
        // keep out of the body tube
        let best = 1e9, bi = 0;
        for (let j = 0; j < S; j++) { const d2 = _p.distanceToSquared(this.spine[j]); if (d2 < best) { best = d2; bi = j; } }
        const lim = bodyR(bi / (S - 1)) + 0.6;
        if (best < lim * lim) {
          _d.subVectors(_p, this.spine[bi]);
          if (_d.lengthSq() < 1e-6) _d.set(w.s, 0, 0);
          _p.copy(this.spine[bi]).addScaledVector(_d.normalize(), lim);
        }
        _p.applyMatrix4(_m2);
        if (i === 0 || !w.init) w.pts[i].copy(_p); else w.pts[i].lerp(_p, 1 - Math.exp(-(22 - 10 * u) * dt));
      }
      w.init = true;
      writeTube(w.geo, w.pts, w.SIDES, (u) => 0.15 * (1 - u * 0.8), UP);
    }
  }
}

// small auspicious-cloud puffs trailing the dragon
export class Puffs {
  constructor(scene, n = 90) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mats.cloud, n);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.it = Array.from({ length: n }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
    this.k = 0;
    this._m = new THREE.Matrix4(); this._p = new V3(); this._q = new THREE.Quaternion(); this._s = new V3();
  }
  clear() { for (const o of this.it) o.life = 0; }
  spawn(x, y, z, s, vx, vy, vz, life) {
    const o = this.it[this.k];
    this.k = (this.k + 1) % this.it.length;
    o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.s = s; o.life = o.max = life;
  }
  update(dt, cam) {
    for (let i = 0; i < this.it.length; i++) {
      const o = this.it[i];
      let sc = 0;
      if (o.life > 0) {
        o.life -= dt;
        const t = clamp(o.life / o.max, 0, 1);
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        sc = o.s * smooth(0, 0.2, 1 - t) * Math.pow(t, 0.6);
        if (cam) sc *= smooth(5, 12, Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z));
      }
      this._p.set(o.x, o.y, o.z);
      this._s.set(sc, sc, sc);
      this.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
