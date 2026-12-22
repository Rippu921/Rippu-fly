def patch(path, reps):
    s = open(path, encoding='utf-8').read()
    for old, new in reps:
        assert old in s, (path, old[:80])
        s = s.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(s)

patch('src/shaders.js', [
    # rocks get their own normal-pass layer: alpha 0.75 tags them so the post pass can thin their ink
    ("const NFRAG_LIGHT = /* glsl */ `",
     """const NFRAG_ROCK = /* glsl */ `
varying vec3 vWorldPos;
void main(){ vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos))); gl_FragColor = vec4(n*0.5+0.5, 0.75); }`;

const NFRAG_LIGHT = /* glsl */ `"""),
    ("""  float eN = smoothstep(0.75, 1.25, nd);
  float fade = 1.0 - smoothstep(180.0, 1000.0, zc);
  fade *= mix(0.72, 1.0, clamp((texture2D(tNormal, uv0).a - 0.5) * 2.0, 0.0, 1.0));   // lighter ink on the dragon
  float edge = max(eD, eN) * fade;

  vec3 col = texture2D(tColor, base + wob2).rgb;
""",
     """  float al = texture2D(tNormal, uv0).a;
  float rock = (al > 0.70 && al < 0.80) ? 1.0 : 0.0;   // obstacles (spires, arches, boulders)
  // obstacles: only light interior creases (no stacks of black rings on spire tops), and they thin out sooner
  float eN = smoothstep(0.75, 1.25, nd) * mix(1.0, 0.38 * (1.0 - smoothstep(90.0, 320.0, zc)), rock);
  float fade = 1.0 - smoothstep(180.0, 1000.0, zc);
  fade *= mix(1.0, 1.0 - 0.6 * smoothstep(200.0, 650.0, zc), rock);
  fade *= mix(0.72, 1.0, clamp((al - 0.5) * 2.0, 0.0, 1.0));   // lighter ink on the dragon
  float edge = max(eD, eN) * fade;
  if (!(edge >= 0.0)) edge = 0.0;                               // NaN guard: never a black patch

  vec3 col = texture2D(tColor, base + wob2).rgb;
  if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) col = vec3(0.92, 0.9, 0.86);
"""),
    ("    this.nmLight = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_LIGHT, defines: { SMOOTH_N: 1 }, side: THREE.DoubleSide });",
     "    this.nmLight = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_LIGHT, defines: { SMOOTH_N: 1 }, side: THREE.DoubleSide });\n    this.nmRock = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_ROCK, side: THREE.DoubleSide });"),
    ("""    camera.layers.set(3);
    scene.overrideMaterial = this.nmLight;
    r.render(scene, camera);""",
     """    camera.layers.set(3);
    scene.overrideMaterial = this.nmLight;
    r.render(scene, camera);
    camera.layers.set(4);
    scene.overrideMaterial = this.nmRock;
    r.render(scene, camera);"""),
])

patch('src/world.js', [
    ("      c.rocks = new THREE.Mesh(g, mats.terrain);\n      c.rocks.layers.set(2);", "      c.rocks = new THREE.Mesh(g, mats.terrain);\n      c.rocks.layers.set(4);   // normal pass: 'rock' ink (thinner, fades sooner)"),
])

patch('src/dragon.js', [
    # the wrist-ring halo is a flat quad in the normal pass: its outline would be inked as a dark frame
    ("        const core = M(TORUS, mats.ring, 0, 0, 0, 1, 1, 1), halo = M(HALO, mats.haloRing, 0, 0, 0, 4.6, 4.6, 4.6);",
     "        const core = M(TORUS, mats.ring, 0, 0, 0, 1, 1, 1), halo = M(HALO, mats.haloRing, 0, 0, 0, 4.6, 4.6, 4.6);\n        this.noInk.push(halo);"),
    # puffs shrink away near the camera, so a trailing cloud can never fill the lens with a dark ring
    ("  update(dt) {\n    for (let i = 0; i < this.it.length; i++) {", "  update(dt, cam) {\n    for (let i = 0; i < this.it.length; i++) {"),
    ("        sc = o.s * smooth(0, 0.2, 1 - t) * Math.pow(t, 0.6);",
     "        sc = o.s * smooth(0, 0.2, 1 - t) * Math.pow(t, 0.6);\n        if (cam) sc *= smooth(5, 12, Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z));"),
])

patch('src/main.js', [
    ("    const i = 24 + ((Math.random() * 36) | 0), p = dragon.spine[i];", "    const i = 22 + ((Math.random() * 25) | 0), p = dragon.spine[i];   // along the body, never right under the camera"),
    ("  puffs.update(dt);", "  puffs.update(dt, camera.position);"),
])
print('p4 ok')
