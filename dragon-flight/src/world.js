import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { vnoise, smooth, clamp, lerp, rng32, pathX, pathDX, halfWidth, terrainH, WATER_Y } from './core.js';
import { mats } from './shaders.js';

const V3 = THREE.Vector3;
export const CHUNK_LEN = 160, SEG_Z = 64, GRID_NX = 200, POOL = 9;
const NX = GRID_NX + 1, NZ = SEG_Z + 1;
const ORB_CAP = 320;
// Orb pickup volume (round 11, enlarged in round 12): an ellipsoid around the head, far larger than the old
// r ~ 5.5 m sphere that was easy to miss, swept along the flight direction so a fast pass cannot tunnel
// between two frames. This only affects orbs; the wall / spire judgement (collide) is a separate, unchanged code path.
export const ORB_PICK = { x: 12, y: 10, z: 9 };

// ---------- prop geometry library ----------
function makeSpire(seed) {
  const prof = [[1.0, 0], [0.86, 0.1], [0.66, 0.26], [0.58, 0.42], [0.7, 0.48], [0.52, 0.6], [0.45, 0.78], [0.58, 0.84], [0.46, 0.92], [0.02, 1.0]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 9);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.84 + 0.32 * vnoise(x * 3.1 + seed * 1.7, z * 3.1 + y * 5.0);
    p.setXYZ(i, x * k, y, z * k);
  }
  g.deleteAttribute('uv');
  return g.toNonIndexed();
}

function makeArch(Rx, Ry, rTop, rLeg, seed) {
  const SEG = 22, SIDES = 7, pos = [];
  for (let i = 0; i <= SEG; i++) {
    const th = (Math.PI * i) / SEG, cx = Math.cos(th), sy = Math.sin(th);
    let tx = -Rx * sy, ty = Ry * cx;
    const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
    const nx = ty, ny = -tx;
    const rr = rTop + (rLeg - rTop) * Math.pow(1 - sy, 1.5);
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2;
      const k = 1 + 0.3 * (vnoise(i * 0.9 + seed, j * 1.7 + seed * 0.3) - 0.5);
      const ca = Math.cos(a) * rr * k, sa = Math.sin(a) * rr * k;
      pos.push(Rx * cx + nx * ca, Ry * sy + ny * ca, sa);
    }
  }
  const idx = [];
  for (let i = 0; i < SEG; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES;
    idx.push(a, c, b, b, c, d);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

function makeBoulder(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.75 + 0.5 * vnoise(x * 1.9 + seed, z * 1.9 + y * 2.3);
    p.setXYZ(i, x * k, y * k * 0.8, z * k);
  }
  g.deleteAttribute('uv');
  return g;
}

function makeCloud(seed) {
  const r = rng32(seed), parts = [], m = new THREE.Matrix4();
  const n = 5 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const u = (i / (n - 1)) * 2 - 1;
    const rad = (0.62 + 0.3 * r()) * (1 - 0.35 * u * u);
    m.makeScale(rad, rad * 0.8, rad * 0.9);
    m.setPosition(u * 1.25 + (r() - 0.5) * 0.25, rad * 0.35, (r() - 0.5) * 0.5);
    g.applyMatrix4(m);
    parts.push(g);
  }
  const nt = 3 + ((r() * 3) | 0);
  for (let i = 0; i < nt; i++) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const rad = 0.45 + 0.35 * r();
    m.makeScale(rad, rad * 0.85, rad * 0.9);
    m.setPosition((r() * 2 - 1) * 0.85, 0.6 + r() * 0.35, (r() - 0.5) * 0.4);
    g.applyMatrix4(m);
    parts.push(g);
  }
  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  // flat base
  const p = g.attributes.position, nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.12) { p.setY(i, -0.12); nr.setXYZ(i, 0, -1, 0); }
  return g;
}

const SPIRES = [1, 2, 3, 4, 5].map(makeSpire);
const BOULDERS = [1, 2, 3].map(makeBoulder);
const CLOUDS = [1, 2, 3, 4, 5].map(makeCloud);
function paint(g, fn) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const TREE_CROWN = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.82 + 0.36 * vnoise(x * 2.1 + 3.3, z * 2.1 + y * 1.7);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.deleteAttribute('uv');
  return paint(g, (x, y) => { const t = clamp(y * 0.5 + 0.5, 0, 1); return [lerp(0.33, 0.58, t), lerp(0.52, 0.76, t), lerp(0.33, 0.42, t)]; });
})();
const TREE_TRUNK = (() => {
  const g = new THREE.CylinderGeometry(0.6, 0.9, 1, 5).translate(0, 0.5, 0).toNonIndexed();
  g.deleteAttribute('uv');
  return paint(g, () => [0.52, 0.37, 0.29]);
})();
const GATE_GEO = new THREE.TorusGeometry(1, 0.08, 8, 48);
const HALO_GEO = new THREE.PlaneGeometry(1, 1);

const blocked = (x, y, z, cols) => {
  for (const o of cols) {
    if (o.kind === 1) { if (Math.hypot(x - o.x, y - o.y, z - o.z) < o.r + 5) return true; }
    else if (Math.hypot(x - o.x, z - o.z) < o.r + 5 && y > o.y0 - 5 && y < o.y1 + 5) return true;
  }
  return false;
};

export class World {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.chunks = [];
    this.map = new Map();
    const idx = new Uint16Array(GRID_NX * SEG_Z * 6);
    let q = 0;
    for (let j = 0; j < SEG_Z; j++) for (let k = 0; k < GRID_NX; k++) {
      const a = j * NX + k, b = a + 1, c = a + NX, d = c + 1;
      idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c;
    }
    const indexAttr = new THREE.BufferAttribute(idx, 1);
    this.lat = new Float32Array(NX);
    for (let k = 0; k < NX; k++) {
      const u = -1 + (2 * k) / GRID_NX, a = Math.abs(u);
      this.lat[k] = Math.sign(u) * (130 * a + 1170 * Math.pow(a, 3.5));
    }
    for (let n = 0; n < POOL; n++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * NZ * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NX * NZ * 3), 3));
      geo.setIndex(indexAttr);
      const mesh = new THREE.Mesh(geo, mats.terrain);
      mesh.layers.set(0);   // smooth vertex normals: ink follows real cliffs, not faceted terrain noise
      this.root.add(mesh);
      this.chunks.push({ mesh, rocks: null, clouds: [], rings: [], orbs: [], cols: [], index: -1e9, z0: 0, z1: 0 });
    }
    // river
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), mats.water);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = WATER_Y;
    this.water.layers.set(2);
    this.root.add(this.water);
    // sky
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mats.sky);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.sky.layers.set(1);
    this.root.add(this.sky);
    // orbs (instanced)
    this.orbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), mats.orb, ORB_CAP);
    this.haloMesh = new THREE.InstancedMesh(HALO_GEO, mats.haloOrb, ORB_CAP);
    this.orbMesh.frustumCulled = false;
    this.haloMesh.frustumCulled = false;
    this.haloMesh.layers.set(1);
    this.root.add(this.orbMesh, this.haloMesh);
    this._m = new THREE.Matrix4(); this._p = new V3(); this._q = new THREE.Quaternion(); this._s = new V3();
    this._q2 = new THREE.Quaternion(); this._e = new THREE.Euler();
  }

  reset() {
    for (const c of this.chunks) this.clearProps(c);
    this.map.clear();
    for (const c of this.chunks) c.index = -1e9;
  }

  clearProps(c) {
    if (c.rocks) { this.root.remove(c.rocks); c.rocks.geometry.dispose(); c.rocks = null; }
    if (c.trees) { this.root.remove(c.trees); c.trees.geometry.dispose(); c.trees = null; }
    for (const o of c.clouds) this.root.remove(o.mesh);
    for (const g of c.rings) this.root.remove(g.mesh, g.halo);
    c.clouds.length = 0; c.rings.length = 0; c.orbs.length = 0; c.cols.length = 0;
  }

  build(c, i) {
    c.index = i;
    this.map.set(i, c);
    const z0 = -i * CHUNK_LEN;
    c.z0 = z0; c.z1 = z0 - CHUNK_LEN;
    // ---- terrain grid (path-relative, dense near the canyon) ----
    const arr = c.mesh.geometry.attributes.position.array;
    let p = 0;
    for (let j = 0; j < NZ; j++) {
      const z = z0 - (j * CHUNK_LEN) / SEG_Z, px = pathX(z);
      for (let k = 0; k < NX; k++) { arr[p++] = px + this.lat[k]; arr[p++] = terrainH(px + this.lat[k], z); arr[p++] = z; }
    }
    c.mesh.geometry.attributes.position.needsUpdate = true;
    c.mesh.geometry.computeVertexNormals();
    c.mesh.geometry.attributes.normal.needsUpdate = true;
    const zm = z0 - CHUNK_LEN / 2;
    c.mesh.geometry.boundingSphere = new THREE.Sphere(new V3(pathX(zm), 80, zm), 1400);

    // ---- props ----
    this.clearProps(c);
    const r = rng32(i * 7919 + 12345);
    const rocks = [];
    const M = this._m, P = this._p, Q = this._q2, S = this._s, E = this._e;
    const add = (geo, x, y, z, ry, sx, sy, sz) => {
      const g = geo.clone();
      E.set(0, ry, 0); Q.setFromEuler(E); P.set(x, y, z); S.set(sx, sy, sz);
      g.applyMatrix4(M.compose(P, Q, S));
      rocks.push(g);
    };
    const diff = clamp(-z0 / 14000, 0, 1);

    // rock spires
    const nSp = 1 + ((r() * 3) | 0) + ((diff * 2) | 0);
    let narrowSkipped = 0;
    for (let k = 0; k < nSp; k++) {
      const z = z0 - (0.06 + 0.88 * r()) * CHUNK_LEN, w = halfWidth(z);
      const side = r() < 0.5 ? -1 : 1;
      const off = side * (w < 24 ? 0.62 + 0.3 * r() : 0.12 + 0.78 * r()) * w;
      const x = pathX(z) + off, base = terrainH(x, z) - 4;
      const hgt = 42 + r() * 70, rad = 4.5 + r() * 5;
      // draw every random value before the optional skip so later props keep the same RNG stream
      const geo = SPIRES[(r() * SPIRES.length) | 0], ry = r() * 6.28;
      // extremely narrow stretches: keep every other spire only (corridor stays readable and fair)
      if (w < 24 && (k & 1)) { narrowSkipped++; continue; }
      add(geo, x, base, z, ry, rad, hgt, rad);
      c.cols.push({ kind: 0, x, z, y0: base, y1: base + hgt, r: rad * 0.62 });
    }
    c.narrowSkipped = narrowSkipped;
    // natural arch
    if (r() < 0.45) {
      const z = z0 - (0.2 + 0.6 * r()) * CHUNK_LEN, w = halfWidth(z);
      const Rx = w * 1.02, Ry = 24 + r() * 34, ang = -Math.atan(pathDX(z));
      const px = pathX(z), rTop = 3.0 + r();
      add(makeArch(Rx, Ry, rTop, 6.5, i * 0.37), px, -4, z, ang, 1, 1, 1);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let s = 0; s <= 18; s++) {
        const th = (Math.PI * s) / 18, lx = Rx * Math.cos(th), ly = Ry * Math.sin(th);
        const rr = rTop + (6.5 - rTop) * Math.pow(1 - Math.sin(th), 1.5);
        c.cols.push({ kind: 1, x: px + lx * ca, y: ly - 4, z: z - lx * sa, r: rr + 0.4 });
      }
    }
    // boulders
    for (let k = 0; k < 7; k++) {
      const z = z0 - r() * CHUNK_LEN, w = halfWidth(z);
      const side = r() < 0.5 ? -1 : 1;
      const x = pathX(z) + side * (0.35 + 1.6 * r()) * w;
      const rad = 1.5 + r() * 4, y = terrainH(x, z) + rad * 0.15;
      add(BOULDERS[(r() * BOULDERS.length) | 0], x, y, z, r() * 6.28, rad * (0.8 + 0.5 * r()), rad * (0.6 + 0.4 * r()), rad * (0.8 + 0.5 * r()));
      if (rad > 3) c.cols.push({ kind: 1, x, y, z, r: rad * 0.85 });
    }
    if (rocks.length) {
      const g = mergeGeometries(rocks, false);
      rocks.forEach((x) => x.dispose());
      c.rocks = new THREE.Mesh(g, mats.rock);
      c.rocks.layers.set(4);   // normal pass: 'rock' ink (thinner, fades sooner)
      this.root.add(c.rocks);
    }

    // little round trees along the river banks
    const trees = [];
    for (let k = 0; k < 18; k++) {
      const z = z0 - r() * CHUNK_LEN, w = halfWidth(z);
      const x = pathX(z) + (r() < 0.5 ? -1 : 1) * (0.5 + 0.6 * r()) * w, y = terrainH(x, z);
      if (y < WATER_Y + 0.7 || y > 14) continue;
      const s = 2.0 + r() * 2.6;
      const put = (geo, px, py, pz, sx, sy, sz) => {
        const g = geo.clone();
        E.set(0, r() * 6.28, 0); Q.setFromEuler(E); P.set(px, py, pz); S.set(sx, sy, sz);
        g.applyMatrix4(M.compose(P, Q, S));
        trees.push(g);
      };
      put(TREE_TRUNK, x, y - 0.3, z, s * 0.22, s * 1.7, s * 0.22);
      put(TREE_CROWN, x, y + s * 1.75, z, s, s * 1.15, s);
    }
    if (trees.length) {
      const g = mergeGeometries(trees, false);
      trees.forEach((x) => x.dispose());
      c.trees = new THREE.Mesh(g, mats.tree);
      this.root.add(c.trees);
    }

    // orb lines (+ wind gates)
    const nLines = 1 + ((r() * 2) | 0);
    for (let k = 0; k < nLines; k++) {
      const zc = z0 - (0.14 + 0.72 * r()) * CHUNK_LEN;
      const off0 = (r() * 2 - 1) * halfWidth(zc) * 0.42;
      const y0 = 14 + r() * Math.min(70, halfWidth(zc) * 1.6);
      const n = 5 + ((r() * 3) | 0), type = (r() * 3) | 0, ph = r() * 6.28, amp = 6 + r() * 8, sl = (r() - 0.5) * 0.5;
      const line = [];
      for (let j = 0; j < n; j++) {
        const z = zc - (j - n / 2) * 9, ww = halfWidth(z);
        let off = off0 + (type === 2 ? Math.sin(ph + j * 0.6) * amp * 1.6 : 0) + sl * (j - n / 2) * 4;
        off = clamp(off, -ww * 0.6, ww * 0.6);
        const y = y0 + (type === 1 ? Math.sin(ph + j * 0.7) * amp : 0);
        const x = pathX(z) + off;
        if (y < terrainH(x, z) + 7 || blocked(x, y, z, c.cols)) continue;
        line.push({ x, y, z });
      }
      const mid = Math.floor(line.length / 2);
      const withGate = r() < 0.5 && line.length >= 4;
      line.forEach((o, j) => {
        c.orbs.push({ x: o.x, y: o.y, z: o.z, taken: false, ph: r() * 6.28 });
        if (withGate && j === mid) this.addGate(c, o.x, o.y, o.z + 2, 8.5);
      });
    }

    // clouds: rim layer + high cloud sea. Low canyon wisps are intentionally absent now.
    const nCl = 6 + ((r() * 3) | 0);   // slightly fewer clouds (was 7-9 per chunk)
    for (let k = 0; k < nCl; k++) {
      const z = z0 - r() * CHUNK_LEN, t = r();
      if (t < 0.2) continue;             // the low layer (old t < 0.2 wisps) has no clouds at all
      let x, y, S;
      if (t < 0.66) { x = pathX(z) + (r() * 2 - 1) * 150; y = 150 + r() * 50; S = 16 + r() * 20; }
      else { x = pathX(z) + (r() * 2 - 1) * 260; y = 215 + r() * 45; S = 26 + r() * 30; }
      y = Math.max(y, terrainH(x, z) + S * 0.6);
      const m = new THREE.Mesh(CLOUDS[(r() * CLOUDS.length) | 0], mats.cloud);
      m.position.set(x, y, z);
      m.scale.set(S, S * 0.55, S * 0.75);
      m.rotation.y = r() * 6.28;
      this.root.add(m);
      c.clouds.push({ x, y, z, r: S, mesh: m });
    }
  }

  addGate(c, x, y, z, rad) {
    const mesh = new THREE.Mesh(GATE_GEO, mats.gate);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(rad);
    mesh.rotation.y = -Math.atan(pathDX(z));
    const halo = new THREE.Mesh(HALO_GEO, mats.haloGate);
    halo.position.set(x, y, z);
    halo.scale.setScalar(rad * 2.7);
    halo.layers.set(1);
    this.root.add(mesh, halo);
    c.rings.push({ x, y, z, r: rad, taken: false, mesh, halo });
  }

  // highest stone spire top in the currently live chunks; used by the mobile high-altitude auto-boost
  maxSpireTop() {
    let top = 0;
    for (const c of this.chunks) for (const o of c.cols) if (o.kind === 0 && o.y1 > top) top = o.y1;
    return top;
  }

  // keep POOL chunks alive around the camera; `back` = metres kept behind it
  update(zc, back, time) {
    const i0 = Math.floor((-zc - back) / CHUNK_LEN);
    const have = new Set();
    let need = 0;
    for (const c of this.chunks) { if (c.index >= i0 && c.index < i0 + POOL) have.add(c.index); else need++; }
    let next = i0;
    for (const c of this.chunks) {
      if (c.index >= i0 && c.index < i0 + POOL) continue;
      while (have.has(next)) next++;
      this.build(c, next);
      have.add(next);
      if (--need <= 0) break;
    }
    this.water.position.set(pathX(zc), WATER_Y, zc);
    // orb instances
    const m = this._m, p = this._p, q = this._q, s = this._s;
    let n = 0;
    for (const c of this.chunks) for (const o of c.orbs) {
      if (o.taken || n >= ORB_CAP) continue;
      const sc = 1.3 + 0.12 * Math.sin(time * 5 + o.ph);
      p.set(o.x, o.y + Math.sin(time * 2.4 + o.ph) * 0.7, o.z);
      s.set(sc, sc, sc);
      m.compose(p, q, s);
      this.orbMesh.setMatrixAt(n, m);
      s.set(sc * 6.5, sc * 6.5, sc * 6.5);
      m.compose(p, q, s);
      this.haloMesh.setMatrixAt(n, m);
      n++;
    }
    this.orbMesh.count = n;
    this.haloMesh.count = n;
    this.orbMesh.instanceMatrix.needsUpdate = true;
    this.haloMesh.instanceMatrix.needsUpdate = true;
    for (const c of this.chunks) for (const g of c.rings) if (!g.taken) g.mesh.scale.setScalar(g.r * (1 + 0.04 * Math.sin(time * 3 + g.z)));
  }

  // a guaranteed line of orbs + a wind gate straight ahead, so a new player sees the goal at once
  addIntro(z, lx, y) {
    const c = this.map.get(Math.floor(-z / CHUNK_LEN));
    if (!c) return;
    const line = [];
    for (let j = 0; j < 6; j++) {
      const zz = z - 70 - j * 9, w = halfWidth(zz);
      const x = pathX(zz) + clamp(lx, -w * 0.45, w * 0.45), yy = clamp(y, 18, 110);
      if (this.collide(x, yy, zz, 6)) continue;
      line.push({ x, y: yy, z: zz });
    }
    line.forEach((o) => c.orbs.push({ x: o.x, y: o.y, z: o.z, taken: false, ph: Math.random() * 6.28 }));
    const g = line[line.length - 1];
    if (g && line.length >= 4) this.addGate(c, g.x, g.y, g.z - 6, 9);
  }

  // after a rewind: everything ahead of z counts as not collected yet
  restoreAfter(z) {
    for (const c of this.chunks) {
      for (const o of c.orbs) if (o.z > z) o.taken = false;
      for (const g of c.rings) if (g.z > z) { g.taken = false; g.mesh.visible = true; g.halo.visible = true; }
    }
  }

  collide(x, y, z, rad) {
    if (y - rad < terrainH(x, z)) return true;
    const i = Math.floor(-z / CHUNK_LEN);
    for (let k = i - 1; k <= i + 1; k++) {
      const c = this.map.get(k);
      if (!c) continue;
      for (const o of c.cols) {
        if (o.kind === 1) {
          const dx = x - o.x, dy = y - o.y, dz = z - o.z, rr = o.r + rad;
          if (dx * dx + dy * dy + dz * dz < rr * rr) return true;
        } else {
          if (y < o.y0 - rad || y > o.y1 + rad) continue;
          const dx = x - o.x, dz = z - o.z, rr = o.r + rad;
          if (dx * dx + dz * dz < rr * rr) return true;
        }
      }
    }
    return false;
  }

  collect(h, prevZ, onOrb, onGate) {
    for (const c of this.chunks) {
      if (c.z0 < h.z - 30 || c.z1 > h.z + 30) continue;
      for (const o of c.orbs) {
        if (o.taken) continue;
        const dx = (o.x - h.x) / ORB_PICK.x, dy = (o.y - h.y) / ORB_PICK.y;
        const zc = o.z > prevZ ? prevZ : o.z < h.z ? h.z : o.z;   // closest point of the flown segment (prevZ -> h.z)
        const dz = (o.z - zc) / ORB_PICK.z;
        if (dx * dx + dy * dy + dz * dz < 1) { o.taken = true; onOrb(o); }
      }
      for (const g of c.rings) {
        if (g.taken || !(prevZ > g.z && h.z <= g.z)) continue;
        const dx = g.x - h.x, dy = g.y - h.y;
        if (dx * dx + dy * dy < g.r * g.r) { g.taken = true; g.mesh.visible = false; g.halo.visible = false; onGate(g); }
      }
    }
  }

  cloudAt(h) {
    let v = 0;
    for (const c of this.chunks) {
      if (c.z0 < h.z - 130 || c.z1 > h.z + 130) continue;
      for (const o of c.clouds) {
        const dx = (h.x - o.x) / (o.r * 1.7), dy = (h.y - o.y - o.r * 0.25) / (o.r * 0.55), dz = (h.z - o.z) / (o.r * 0.9);
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < 1) v = Math.max(v, smooth(1, 0.5, d));
      }
    }
    return v;
  }
}
