import * as THREE from 'three';
import { WATER_Y } from './core.js';

const V3 = THREE.Vector3;
const RING_GEO = new THREE.RingGeometry(0.5, 1.0, 32).rotateX(-Math.PI / 2);   // round 13: thicker foam band
const DROP_GEO = new THREE.SphereGeometry(1, 6, 4);
const RING_N = 18, DROP_N = 90;

// Stylised water-play effects: expanding surface ripples + little spray droplets.
// Everything is colour-pass only (layer 1) so it stays airy and light, with no ink clutter.
export class WaterFx {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.renderOrder = 5;
    scene.add(this.group);
    this.rings = [];
    for (let i = 0; i < RING_N; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(RING_GEO, mat);
      m.visible = false; m.layers.set(1); m.renderOrder = 5;
      this.group.add(m);
      this.rings.push({ m, mat, life: 0, max: 1, s0: 1, s1: 4, alpha: 0.7 });
    }
    this.drops = [];
    this.dropMesh = new THREE.InstancedMesh(
      DROP_GEO,
      new THREE.MeshBasicMaterial({ color: 0xf4ffff, transparent: true, opacity: 0.9, depthWrite: false }),
      DROP_N,
    );
    this.dropMesh.frustumCulled = false;
    this.dropMesh.layers.set(1);
    this.dropMesh.renderOrder = 5;
    this.group.add(this.dropMesh);
    for (let i = 0; i < DROP_N; i++) this.drops.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.15 });
    this._m = new THREE.Matrix4(); this._p = new V3(); this._q = new THREE.Quaternion(); this._s = new V3();
    this.k = 0; this.ringT = 0; this.dropT = 0;
    this.bowT = 0;
    this.clear();
  }

  clear() {
    for (const r of this.rings) { r.life = 0; r.m.visible = false; r.mat.opacity = 0; }
    for (const d of this.drops) d.life = 0;
    this.syncDrops();
  }

  ripple(x, z, s0 = 1, s1 = 5, life = 0.8, alpha = 0.7) {
    let pick = null;
    for (const r of this.rings) if (r.life <= 0) { pick = r; break; }
    if (!pick) pick = this.rings[0];
    pick.life = pick.max = life; pick.s0 = s0; pick.s1 = s1; pick.alpha = alpha;
    pick.m.position.set(x, WATER_Y + 0.045, z);
    pick.m.scale.set(s0, s0, s0);
    pick.m.visible = true;
    pick.mat.opacity = 0;
  }

  drop(x, y, z, vx, vy, vz, size, life) {
    const d = this.drops[this.k]; this.k = (this.k + 1) % this.drops.length;
    d.life = d.max = life; d.x = x; d.y = y; d.z = z; d.vx = vx; d.vy = vy; d.vz = vz; d.s = size;
  }

  // entry splash: a couple of big rings + an arc of spray
  burst(x, z, power = 1) {
    this.ripple(x, z, 1.4 * power, 8 * power, 1.05, 0.95);
    this.ripple(x, z, 0.7 * power, 4.2 * power, 0.75, 0.85);
    const n = Math.round(22 * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = Math.random();
      this.drop(
        x + Math.cos(a) * 1.8 * r, WATER_Y + 0.15 + Math.random() * 0.6, z + Math.sin(a) * 1.8 * r,
        Math.cos(a) * (4 + 9 * r), 9 + Math.random() * 12, Math.sin(a) * (3 + 7 * r) - 4,
        0.12 + Math.random() * 0.22, 0.55 + Math.random() * 0.45,
      );
    }
  }

  update(dt, S, dragon) {
    if (S.waterMode) {
      // foam wake along the belly and tail, plus side spray kicked up at the water line
      // a steady bow wave right ahead keeps the "playing in the water" read clear even in a busy frame
      this.bowT -= dt;
      if (this.bowT <= 0) {
        this.bowT = 0.24;
        const h = dragon.spine[0];
        this.ripple(h.x + Math.sin(S.t * 2.7) * 1.4, h.z - 6.5, 1.35, 5.4 + Math.sin(S.t * 1.9) * 0.75, 0.7, 0.92);   // round 13: x1.5
      }
      this.ringT -= dt;
      if (this.ringT <= 0) {
        this.ringT = 0.12 + Math.random() * 0.1;
        // bow waves / wake crests in the visible water ahead of the dragon, not under the chase camera
        const h = dragon.spine[0], side = Math.random() < 0.5 ? -1 : 1;
        this.ripple(
          h.x + side * (2.8 + Math.random() * 7.5), h.z - (4 + Math.random() * 24),
          1.35 + Math.random() * 1.2, 5.4 + Math.random() * 4.2, 0.8 + Math.random() * 0.55, 0.78 + Math.random() * 0.18,
        );
      }
      this.dropT -= dt;
      if (this.dropT <= 0) {
        this.dropT = 0.045;
        const i = 4 + ((Math.random() * 22) | 0), p = dragon.spine[i], sd = Math.random() < 0.5 ? -1 : 1;
        for (let k = 0; k < 2; k++) {
          this.drop(
            p.x + sd * (1.2 + Math.random() * 3.4), WATER_Y + 0.12 + Math.random() * 0.3, p.z + (Math.random() - 0.5) * 2.2,
            sd * (2.5 + Math.random() * 7.5), 6 + Math.random() * 10.5, -S.speed * 0.25 + (Math.random() - 0.5) * 3,
            0.21 + Math.random() * 0.33, 0.45 + Math.random() * 0.4,
          );
        }
      }
    }
    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) { r.m.visible = false; r.mat.opacity = 0; continue; }
      const u = 1 - r.life / r.max, sc = r.s0 + (r.s1 - r.s0) * (1 - (1 - u) * (1 - u));
      r.m.scale.set(sc, sc, sc);
      r.mat.opacity = r.alpha * Math.pow(1 - u, 1.25) * Math.min(1, u * 8);
    }
    for (const d of this.drops) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) continue;
      d.vy -= 19 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < WATER_Y - 0.1) d.life = 0;
    }
    this.syncDrops();
  }

  syncDrops() {
    const m = this._m, p = this._p, q = this._q, s = this._s;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      const a = d.life > 0 ? Math.min(1, d.life / 0.18) * d.s : 0;
      p.set(d.x, d.y, d.z); s.set(a, a * 1.35, a); m.compose(p, q, s);
      this.dropMesh.setMatrixAt(i, m);
    }
    this.dropMesh.instanceMatrix.needsUpdate = true;
  }
}
