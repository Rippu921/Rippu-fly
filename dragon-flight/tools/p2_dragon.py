def patch(path, reps):
    s = open(path, encoding='utf-8').read()
    for old, new in reps:
        assert old in s, (path, old[:80])
        s = s.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(s)

P = 'src/dragon.js'
patch(P, [
    ("import { clamp, lerp, smooth, rng32, vnoise } from './core.js';",
     "import { clamp, lerp, smooth, damp, rng32, vnoise } from './core.js';"),
    ("const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3();\nconst NOP = { pulse: 0, flash: 0 };",
     "const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3();\nconst NOP = { pulse: 0, flash: 0, fill: 0, kind: 0 };"),
    # leaf helper
    ("function fur(x, y, z, dx, dy, dz, len, rad) {",
     """// leaf / flame shape: base at `base`, pointing along `dir`, flat face normal `nrm`
function leaf(geo, mat, base, dir, nrm, len, rad, flat) {
  const y = new V3().copy(dir).normalize();
  const z = new V3().copy(nrm).addScaledVector(y, -nrm.dot(y)).normalize();
  const x = new V3().crossVectors(y, z);
  const m = M(geo, mat, base.x, base.y, base.z);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  m.scale.set(rad, len, rad * flat);
  return m;
}
function fur(x, y, z, dx, dy, dz, len, rad) {"""),
    # keep the head frame (the leg loop reuses the scratch vectors)
    ("    this.fwd = new V3(0, 0, -1);", "    this.fwd = new V3(0, 0, -1);\n    this.hx = new V3(1, 0, 0); this.hy = new V3(0, 1, 0);"),
    ("    _y.crossVectors(this.fwd, _x);\n", "    _y.crossVectors(this.fwd, _x);\n    this.hx.copy(_x); this.hy.copy(_y);\n"),
    # constructor: belly marks + no-ink list
    ("""    this.FUR = FUR;
    // layer 3 = "light ink" objects (drawn with thinner/softer outlines in the normal pass)
    this.root.traverse((o) => { if (o.isMesh && o.layers.mask === 1) o.layers.set(3); });
  }""",
     """    this.FUR = FUR;
    // layer 3 = "light ink" objects (drawn with thinner/softer outlines in the normal pass)
    this.root.traverse((o) => { if (o.isMesh && o.layers.mask === 1) o.layers.set(3); });
    // layer 1 = colour pass only, no ink at all (glows, soft marks)
    for (const o of this.noInk) o.layers.set(1);
    this.buildBelly();
  }"""),
    # brows
    ("""      e.add(M(SPH, mats.blue, s * 0.02, 0.6, -0.05, 0.4, 0.13, 0.9, 0.42, 0, 0));
      e.add(M(FUR, mats.blue, s * 0.08, 0.56, -0.15, 0.3, 1.8, 0.2, -1.45, 0, 0));""",
     """      // flame brow: thick rounded head at the inner end, tapering up and back toward the horn
      // (eye-local +x points outward/back on the right side and inward/front on the left, hence -s)
      const bx = -s;
      e.add(M(SPH, mats.blue, bx * 0.6, 0.5, 0.12, 0.42, 0.2, 0.3));
      e.add(leaf(FUR, mats.blue, new V3(bx * 0.5, 0.5, 0.1), new V3(-bx * 1.75, 0.55, -0.25), new V3(0, 0.35, 1), 2.0, 0.36, 0.62));"""),
    # ears
    ("    // mane ruff, kept behind the face (irregular layered locks)",
     """    // ears: leaf-shaped, set behind the eyes and below the horns, pink inside
    for (const s of [-1, 1]) {
      const base = new V3(s * 1.45, 0.3, 0.0), dir = new V3(s * 0.72, 0.62, -0.38), nrm = new V3(s * 0.55, -0.1, 0.85).normalize();
      add(leaf(FUR, mats.dragonWhite, base, dir, nrm, 2.8, 0.9, 0.3));
      add(leaf(FUR, mats.pink, base.clone().addScaledVector(nrm, 0.17), dir, nrm, 2.1, 0.58, 0.2));
    }
    // mane ruff, kept behind the face (irregular layered locks)"""),
    # whisker state
    ("      this.whisk.push({ s, geo, SIDES, pts: Array.from({ length: SEG + 1 }, () => new V3()) });",
     "      this.whisk.push({ s, geo, SIDES, pts: Array.from({ length: SEG + 1 }, () => new V3()), init: false });"),
])

s = open(P, encoding='utf-8').read()

# ---------- legs ----------
a = s.index("  buildLegs() {"); b = s.index("  buildTail() {")
s = s[:a] + r'''  buildLegs() {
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
        // front paws: one random action every 5-12 s (sideways wiggle, or a little pad pinch)
        act: front ? { kind: 0, next: 1 + Math.random() * 4, t: 9, dur: 1, amp: 0, freq: 2, reps: 1 } : null,
        // hind paws: blend into the streamlined "fin" pose
        fin: 0, finK: side > 0 ? 2.4 : 1.8,
      });
    }
  }

  // subtle ventral marks: the navel on the mid-belly, and the transverse cloacal slit just behind the hind legs
  buildBelly() {
    this.belly = [];
    const mk = (s, mat, sx, sy, sz) => {
      const m = M(SPH, mat, 0, 0, 0, sx, sy, sz);
      m.layers.set(1);
      this.root.add(m);
      this.belly.push({ s, m, sx, sy, sz });
    };
    mk(0.3, mats.navel, 0.3, 0.07, 0.24);
    mk(0.57, mats.cloaca, 0.62, 0.07, 0.2);
    mk(0.57, mats.cloacaLine, 0.4, 0.085, 0.06);
  }

''' + s[b:]

# ---------- leg animation ----------
a = s.index("      const ph = g.phase, w = t * 2.6;"); b = s.index("    // --- tail tuft ---")
s = s[:a] + r'''      const ph = g.phase, w = t * 2.6;
      let hipX = (g.front ? -0.25 : 0.45) + 0.42 * Math.sin(w + ph) + boost * 0.6;
      let kneeX = (g.front ? 0.3 : -0.25) + 0.32 * Math.sin(w + ph + 0.9) + boost * 0.35, kneeZ = 0;
      // the paw dangles on its own: faster rhythm, own phase, trails with climb / bank
      let wristX = (g.front ? -0.15 : 0.15) + 0.5 * Math.sin(t * 3.4 + ph * 1.7 + 0.6) - vel.y * 0.01 + boost * 0.5;
      let wristZ = 0.45 * Math.sin(t * 2.3 + ph * 2.9 + 1.9) + roll * 0.9;
      if (!g.front) {
        // second hind-leg action: the paws trail behind like fins, backs of the paws upright, letting the air flow past
        g.fin = damp(g.fin, this.stream.on ? 1 : 0, g.finK, dt);
        const f = smooth(0, 1, g.fin);
        hipX = lerp(hipX, 1.1, f); kneeX = lerp(kneeX, 0.2, f); wristX = lerp(wristX, 1.5, f); wristZ = lerp(wristZ, -g.side * 1.2, f);
      } else {
        const a = g.act;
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
      g.hip.rotation.x = hipX; g.hip.rotation.z = -g.side * (0.1 + 0.07 * Math.sin(t * 2.1 + ph * 2.3));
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
    const fu = mats.ringFill.uniforms;
    fu.uFill.value = skill.fill; fu.uKind.value = skill.kind;

    // --- ventral marks ---
    for (const b of this.belly) {
      const i0 = Math.round(b.s * (S - 1)), N = this.spineN[i0], B = this.spineB[i0], T = this.spineT[i0];
      _m.makeBasis(B, N, T);
      _p.copy(this.spine[i0]).addScaledVector(N, -bodyR(b.s) * 0.975);
      _m.setPosition(_p);
      _m.decompose(b.m.position, b.m.quaternion, b.m.scale);
      b.m.scale.set(b.sx, b.sy, b.sz);
    }

''' + s[b:]

# ---------- whiskers ----------
a = s.index("    // --- whiskers ---"); b = s.index("  }\n}\n\n// small auspicious-cloud puffs")
s = s[:a] + r'''    // --- whiskers ---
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
        ).applyMatrix4(this.head.matrixWorld);
        // keep out of the body tube
        let best = 1e9, bi = 0;
        for (let j = 0; j < 24; j++) { const d2 = _p.distanceToSquared(this.spine[j]); if (d2 < best) { best = d2; bi = j; } }
        const lim = bodyR(bi / (S - 1)) + 0.4;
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
''' + s[b:]

open(P, 'w', encoding='utf-8').write(s)
print('dragon patched; wave refs:', s.count('g.wave'), '| pivot refs:', s.count('g.pivot'))
