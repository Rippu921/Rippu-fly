import * as THREE from 'three';
import { hex } from './core.js';

// ---------- shared (global) uniforms ----------
export const G = {
  uSunDir: { value: new THREE.Vector3(0.3, 0.7, -0.6).normalize() },
  uLight: { value: new THREE.Vector3(1, 1, 1) },
  uShadow: { value: new THREE.Vector3(0.6, 0.65, 0.84) },
  uFogCol: { value: new THREE.Vector3(0.86, 0.92, 0.95) },
  uFogDen: { value: 1 / 800 },
  uTime: { value: 0 },
  uRockA: { value: hex('#cf7a48') },
  uRockB: { value: hex('#b25c38') },
  uRockC: { value: hex('#e6ad6c') },
  uSand: { value: hex('#efd29c') },
  uGrass: { value: hex('#8fb565') },
  uWater: { value: hex('#58b4cf') },
  uWaterLit: { value: hex('#b5e6ee') },
  uCloudLit: { value: new THREE.Vector3(1, 1, 1) },
  uCloudShade: { value: hex('#c5d3ee') },
  uSkyTop: { value: hex('#4f93dc') },
  uSkyHor: { value: hex('#d3e9f6') },
  uSunCol: { value: new THREE.Vector3(1, 1, 1) },
  uSunGlow: { value: 1 },
  uStars: { value: 0 },
  uRidge: { value: hex('#8a6a7a') },
  uInk: { value: hex('#2a2238') },
};

const COMMON = /* glsl */ `
uniform vec3 uSunDir; uniform vec3 uLight; uniform vec3 uShadow; uniform vec3 uFogCol; uniform float uFogDen; uniform float uTime;
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }
vec3 toon3(vec3 base, vec3 n){
  float ndl = dot(n,uSunDir);
  float l1 = smoothstep(-0.03,0.03,ndl);
  float l2 = smoothstep(0.50,0.58,ndl);
  vec3 c = base*mix(uShadow,uLight,l1);
  c = mix(c, min(c*1.07+0.015,vec3(1.0)), l2*0.55);
  return c;
}
vec3 fogged(vec3 c, vec3 wp){
  float d = distance(wp, cameraPosition);
  float f = 1.0-exp(-pow(d*uFogDen,2.0));
  f = max(f, smoothstep(1100.0, 1260.0, d));
  return mix(c,uFogCol,f);
}
float pathX(float z){ return 55.0*sin(z*0.0035)+26.0*sin(z*0.0085+1.3)+8.0*sin(z*0.019+0.5); }
`;

const VERT = /* glsl */ `
varying vec3 vWorldPos; varying vec3 vNormal; varying vec3 vColor; varying vec2 vUv;
void main(){
  vec4 lp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    lp = instanceMatrix * lp;
  #endif
  vec4 wp = modelMatrix * lp;
  vWorldPos = wp.xyz;
  vUv = uv;
  #ifdef SMOOTH_N
    mat3 nm = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      nm = nm * mat3(instanceMatrix);
    #endif
    vNormal = normalize(transpose(inverse(nm)) * normal);
  #endif
  #ifdef USE_COLOR
    vColor = color;
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const NFRAG_FLAT = /* glsl */ `
varying vec3 vWorldPos;
void main(){ vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos))); gl_FragColor = vec4(n*0.5+0.5, 1.0); }`;
const NFRAG_SMOOTH = /* glsl */ `
varying vec3 vNormal;
void main(){ vec3 n = normalize(vNormal); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*0.5+0.5, 1.0); }`;

const NFRAG_ROCK = /* glsl */ `
varying vec3 vWorldPos;
void main(){ vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos))); gl_FragColor = vec4(n*0.5+0.5, 0.75); }`;

const NFRAG_LIGHT = /* glsl */ `
varying vec3 vNormal;
void main(){ vec3 n = normalize(vNormal); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*0.5+0.5, 0.5); }`;

const F_TERRAIN = /* glsl */ `
varying vec3 vWorldPos;
#ifdef SMOOTH_TERRAIN
  varying vec3 vNormal;
#endif
uniform vec3 uRockA, uRockB, uRockC, uSand, uGrass;
void main(){
#ifdef SMOOTH_TERRAIN
  // smooth vertex normals: no random dark triangles / faceted specks on the cliffs
  vec3 n = normalize(vNormal); if (!gl_FrontFacing) n = -n;
#else
  vec3 n = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
#endif
  vec3 wp = vWorldPos;
  float wob = (vnoise(wp.xz*0.018)-0.5)*16.0 + (vnoise(wp.xz*0.12)-0.5)*3.0;
  float band = (wp.y + wob)/10.0;
  float id = floor(band), f = fract(band);
  float h1 = hash21(vec2(id, 3.7)), h2 = hash21(vec2(id, 9.1));
  vec3 c = mix(uRockA, uRockB, smoothstep(0.25,0.75,h1));
  c = mix(c, uRockC, step(0.72,h2));
  c *= 0.93 + 0.13*hash21(vec2(id,5.3));
  float aa = fwidth(band);
  float ln = (1.0 - smoothstep(0.035, 0.035+aa*1.5, f)) * (1.0 - smoothstep(0.12, 0.45, aa));
  c = mix(c, c*0.78, ln*0.6);
  float topK = smoothstep(0.80,0.95,n.y);
  float veg = smoothstep(0.50,0.62, vnoise(wp.xz*0.045+3.0));
  c = mix(c, mix(uSand, uGrass, veg), topK);
  c *= mix(0.80, 1.0, smoothstep(-5.0,120.0,wp.y));
  c = mix(c, vec3(0.96,0.89,0.81), 0.24);   // watercolour wash: keeps the rock from looking greasy
  c = toon3(c, n);
  gl_FragColor = vec4(fogged(c, wp), 1.0);
}`;

const F_WATER = /* glsl */ `
varying vec3 vWorldPos;
uniform vec3 uWater, uWaterLit;
void main(){
  vec2 p = vec2(vWorldPos.x - pathX(vWorldPos.z), vWorldPos.z);
  float w1 = vnoise(vec2(p.x*0.35, p.y*0.06 + uTime*0.6));
  float w2 = vnoise(vec2(p.x*0.9+7.0, p.y*0.18 + uTime*1.1));
  float streak = smoothstep(0.70,0.74,w1)*0.6 + smoothstep(0.74,0.77,w2)*0.5;
  vec3 c = mix(uWater, uWaterLit, smoothstep(0.35,0.40,w1));
  c = mix(c, vec3(1.0), clamp(streak,0.0,1.0)*0.55);
  gl_FragColor = vec4(fogged(c, vWorldPos), 1.0);
}`;

const F_CLOUD = /* glsl */ `
varying vec3 vNormal; varying vec3 vWorldPos;
uniform vec3 uCloudLit, uCloudShade;
void main(){
  vec3 n = normalize(vNormal); if(!gl_FrontFacing) n = -n;
  float ndl = dot(n,uSunDir);
  float l = smoothstep(-0.05,0.10,ndl), l2 = smoothstep(0.55,0.70,ndl);
  vec3 c = mix(uCloudShade,uCloudLit,l);
  c = mix(c, vec3(1.0), l2*0.5);
  gl_FragColor = vec4(fogged(c,vWorldPos), 1.0);
}`;

const F_DRAGON = /* glsl */ `
varying vec3 vNormal; varying vec3 vWorldPos; varying vec3 vColor;
uniform vec3 uTint;
void main(){
  vec3 n = normalize(vNormal); if(!gl_FrontFacing) n = -n;
  vec3 base = uTint;
  #ifdef USE_COLOR
    base *= vColor;
  #endif
  float ndl = dot(n,uSunDir);
  float l1 = smoothstep(-0.30,-0.12,ndl);
  float l2 = smoothstep(0.45,0.55,ndl);
  vec3 c = base * mix(mix(vec3(1.0),uShadow,0.42), uLight, l1);
  c = mix(c, min(c*1.04+0.02,vec3(1.0)), l2*0.5);
  vec3 v = normalize(cameraPosition - vWorldPos);
  float rim = pow(1.0 - max(dot(n,v),0.0), 2.5);
  c += rim*0.10*uLight;
  gl_FragColor = vec4(fogged(c,vWorldPos), 1.0);
}`;

const F_VC = /* glsl */ `
varying vec3 vNormal; varying vec3 vWorldPos; varying vec3 vColor;
void main(){
  vec3 n = normalize(vNormal); if(!gl_FrontFacing) n = -n;
  gl_FragColor = vec4(fogged(toon3(vColor, n), vWorldPos), 1.0);
}`;

const F_GLOW = /* glsl */ `
varying vec3 vNormal; varying vec3 vWorldPos; varying vec2 vUv;
uniform vec3 uTint; uniform float uDash;
void main(){
  vec3 n = normalize(vNormal);
  float ndv = abs(dot(n, normalize(cameraPosition - vWorldPos)));
  vec3 c = mix(uTint, vec3(1.0), pow(ndv, 2.0)*0.75);
  if (uDash > 0.5) { float a = vUv.x*6.2831*4.0 - uTime*1.6; c = mix(c, vec3(1.0), smoothstep(0.2,0.6,abs(sin(a)))*0.7); }
  gl_FragColor = vec4(fogged(c,vWorldPos), 1.0);
}`;

const V_HALO = /* glsl */ `
varying vec2 vUv;
void main(){
  vec4 lp = vec4(0.0,0.0,0.0,1.0);
  float s = length(modelMatrix[0].xyz);
  #ifdef USE_INSTANCING
    lp = instanceMatrix * lp;
    s = length(instanceMatrix[0].xyz);
  #endif
  vec4 mv = modelViewMatrix * lp;
  mv.xy += position.xy * s;
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
const F_HALO = /* glsl */ `
varying vec2 vUv; uniform vec3 uTint; uniform float uAlpha;
void main(){
  float r = length(vUv-0.5)*2.0;
  float a = smoothstep(1.0,0.0,r); a *= a;
  gl_FragColor = vec4(uTint, a*uAlpha);
}`;

// light that floods the gap between the two rings of the wrist ring (gear-up / rewind)
const V_FILL = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const F_FILL = /* glsl */ `
varying vec2 vUv; uniform float uTime, uFill, uKind; uniform vec3 uTint;
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
void main(){
  if (uFill < 0.003) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p), a = atan(p.y, p.x);
  vec2 c = vec2(cos(a), sin(a));                 // seamless around the circle
  float m = smoothstep(0.63, 0.71, r) * (1.0 - smoothstep(0.93, 1.0, r));   // the gap between the two rings
  float core = 1.0 - smoothstep(0.0, 0.66, r);
  // gear-up: spirals winding outward; rewind: ripples running inward (time flowing back)
  float band = mix(0.5 + 0.5*sin(a*3.0 + r*16.0 - uTime*6.0), 0.5 + 0.5*sin(a*2.0 - r*22.0 + uTime*9.0), uKind);
  float n = vnoise(c*2.3 + vec2(r*7.0, uTime*1.4));
  float spark = smoothstep(0.74, 0.93, vnoise(c*7.0 + vec2(uTime*2.2, r*15.0)));
  float rim = smoothstep(0.66, 0.74, r) * (1.0 - smoothstep(0.76, 0.90, r));   // bright seams hugging both rings
  float e = 0.52 + 0.28*band + 0.36*n;
  float alpha = m*(e + 0.4*rim + 0.55*spark) + core*0.14*(0.5 + 0.5*n);
  // the light floods in from the inner ring outward, and thins out again at the end
  float wipe = smoothstep(0.0, 1.0, uFill*1.7 - (1.0 - r)*0.7);
  alpha *= wipe * uFill;
  vec3 col = mix(uTint, vec3(1.0), clamp(0.12 + 0.5*spark + 0.35*rim + 0.18*band, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
}`;

const V_SKY = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position*100.0 + cameraPosition, 1.0); }`;
const F_SKY = /* glsl */ `
varying vec3 vDir;
uniform vec3 uSkyTop, uSkyHor, uSunCol, uRidge, uInk;
uniform float uStars, uSunGlow;
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uSkyHor, uSkyTop, smoothstep(0.0,0.6,h));
  vec2 cp = d.xz / max(length(d.xz), 1e-4);
  // dry-brush streaks near the horizon
  float st = fbm2(vec2(cp.x*2.2 + cp.y*1.3, h*24.0) + 3.0);
  col = mix(col, min(uSkyHor*1.05, vec3(1.0)), smoothstep(0.56,0.78,st) * smoothstep(0.32,0.03,h) * 0.36);
  // stars
  if (uStars > 0.01) {
    vec3 g = d*110.0; vec3 id = floor(g); vec3 f = fract(g) - 0.5;
    float hs = hash21(id.xy + id.z*17.3);
    float star = step(0.986, hs) * smoothstep(0.36,0.0,length(f)) * smoothstep(0.03,0.25,h);
    col += vec3(0.9,0.95,1.0)*star*uStars*(0.65 + 0.35*sin(uTime*3.0 + hs*100.0));
  }
  // sun / moon
  float sd = dot(d, uSunDir);
  float disc = smoothstep(0.9990,0.9994,sd);
  float glow = pow(max(sd,0.0), 90.0)*0.55 + pow(max(sd,0.0), 9.0)*0.22;
  col += uSunCol*(disc*0.9 + glow*uSunGlow);
  // layered far ridges (paper-cut silhouettes)
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float rh = 0.012 + 0.022*fi + (0.10 - 0.022*fi)*fbm2(cp*(1.6 + fi*0.9) + fi*7.3);
    float m = smoothstep(rh + 0.0015, rh - 0.0015, h);
    vec3 rc = mix(uFogCol, uRidge, 0.16 + 0.17*fi);
    col = mix(col, rc, m);
    col = mix(col, uInk, smoothstep(0.004, 0.0, abs(h - rh)) * (0.16 + 0.12*fi));
  }
  col = mix(col, uFogCol, smoothstep(0.012, -0.10, h));
  gl_FragColor = vec4(col, 1.0);
}`;

function mat(frag, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, ...(o.uniforms || {}) },
    vertexShader: o.vert || VERT,
    fragmentShader: COMMON + frag,
    defines: { ...(o.smooth ? { SMOOTH_N: 1 } : {}), ...(o.defines || {}) },
    vertexColors: !!o.vc,
    side: o.side ?? THREE.FrontSide,
    depthTest: o.depthTest ?? true,
    depthWrite: o.depthWrite ?? true,
  });
}
const tint = (c) => ({ value: hex(c) });

export const mats = {
  terrain: mat(F_TERRAIN, { smooth: true, defines: { SMOOTH_TERRAIN: 1 }, side: THREE.DoubleSide }),
  rock: mat(F_TERRAIN, { side: THREE.DoubleSide }),
  water: mat(F_WATER),
  cloud: mat(F_CLOUD, { smooth: true }),
  sky: mat(F_SKY, { vert: V_SKY, side: THREE.BackSide, defines: { SMOOTH_N: 0 }, depthTest: false, depthWrite: false }),
  dragonWhite: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#ffffff') } }),
  fur: mat(F_DRAGON, { smooth: true, vc: true, uniforms: { uTint: tint('#ffffff') } }),
  tree: mat(F_VC, { smooth: true, vc: true }),
  gold: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#ffcc33') } }),
  blue: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#4d6fe8') } }),
  legBlue: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#a9bff5') } }),
  dark: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#2b2440') } }),
  pink: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#f08c9a') } }),
  eyeWhite: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#ffffff') } }),
  iris: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#57c8ee') } }),
  claw: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#8f9bb5') } }),
  orb: mat(F_GLOW, { smooth: true, uniforms: { uTint: tint('#ffc640'), uDash: { value: 0 } } }),
  gate: mat(F_GLOW, { smooth: true, uniforms: { uTint: tint('#6fd6ff'), uDash: { value: 1 } } }),
  ring: mat(F_GLOW, { smooth: true, uniforms: { uTint: tint('#5fb8ff'), uDash: { value: 0 } } }),
  navel: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#c9cfe6') } }),
  // cloacal slit: just an unlit hand-drawn ink line (no flesh fill, no volume)
  cloacaLine: new THREE.MeshBasicMaterial({ color: hex('#655268'), transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }),
  ringFill: new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime, uFill: { value: 0 }, uKind: { value: 0 }, uTint: tint('#7fd0ff') },
    vertexShader: V_FILL, fragmentShader: F_FILL, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }),
  haloOrb: new THREE.ShaderMaterial({
    uniforms: { uTint: tint('#ffd45a'), uAlpha: { value: 0.5 } },
    vertexShader: V_HALO, fragmentShader: F_HALO, transparent: true, depthWrite: false,
  }),
  haloRing: new THREE.ShaderMaterial({
    uniforms: { uTint: tint('#7fd0ff'), uAlpha: { value: 0.4 } },
    vertexShader: V_HALO, fragmentShader: F_HALO, transparent: true, depthWrite: false,
  }),
  haloGate: new THREE.ShaderMaterial({
    uniforms: { uTint: tint('#8fe0ff'), uAlpha: { value: 0.42 } },
    vertexShader: V_HALO, fragmentShader: F_HALO, transparent: true, depthWrite: false,
  }),
};

// ---------- post: ink lines + paper ----------
const POST_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const POST_FRAG = /* glsl */ `
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tNormal;
uniform vec2 uRes; uniform float uTime, uNear, uFar, uBoost, uFlash, uCloud, uFade, uHatch, uBoil, uRewind;
uniform vec3 uInk;
varying vec2 vUv;
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
float vz(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNear*uFar/(uFar - d*(uFar-uNear)); }
// Depth is nearest-filtered, so fractional sample offsets used to round to different texels: the stencil
// went asymmetric on slanted planes and drew noise-contour "moire" rings. Bilinear taps of the raw depth
// are exact on planes (depth is affine in 1/z), so the Laplacian stays zero there and the lines stay soft.
float vzL(vec2 uv){
  vec2 px = 1.0/uRes;
  vec2 p = uv*uRes - 0.5, f = fract(p), i = (floor(p) + 0.5) * px;
  float d00 = texture2D(tDepth, i).x, d10 = texture2D(tDepth, i + vec2(px.x, 0.0)).x;
  float d01 = texture2D(tDepth, i + vec2(0.0, px.y)).x, d11 = texture2D(tDepth, i + px).x;
  float d = mix(mix(d00, d10, f.x), mix(d01, d11, f.x), f.y);
  return uNear*uFar/(uFar - d*(uFar-uNear));
}
// cheap edge strength at a neighbouring point (nearest taps): depth jump or normal change
float edgeAt(vec2 uv, float ic, vec3 n0){
  float zf = vz(uv);
  float eD = smoothstep(0.006, 0.022, abs(1.0/zf - ic) * (1.0/ic));
  vec3 nf = texture2D(tNormal, uv).xyz*2.0-1.0;
  return max(eD, smoothstep(0.75, 1.25, distance(n0, nf)));
}
void main(){
  vec2 px = 1.0/uRes;
  float sc = uRes.y/540.0;
  float seed = floor(uTime*uBoil);
  vec2 q = vUv*uRes/sc;
  vec2 wob = (vec2(vnoise(q/24.0 + seed*3.7), vnoise(q/24.0 + 41.0 - seed*2.3)) - 0.5) * 1.5 * px*sc;
  vec2 wob2 = (vec2(vnoise(q/31.0 + 77.0 - seed*1.9), vnoise(q/31.0 + 13.0 + seed*4.1)) - 0.5) * 1.2 * px*sc;
  vec2 base = vUv;
  if (uRewind > 0.001) base += vec2(sin(vUv.y*90.0 + uTime*50.0)*0.006, sin(vUv.x*70.0 - uTime*43.0)*0.004) * uRewind;
  vec2 uv0 = base + wob;
  float zc = vzL(uv0);
  float th = mix(0.78, 0.42, smoothstep(30.0, 700.0, zc)) * sc;
  float c0 = 1.0/zc;
  float a0 = 1.0/vzL(uv0 + vec2(th, th)*px), a1 = 1.0/vzL(uv0 - vec2(th, th)*px);
  float a2 = 1.0/vzL(uv0 + vec2(th,-th)*px), a3 = 1.0/vzL(uv0 - vec2(th,-th)*px);
  float lap = (abs(a0 + a1 - 2.0*c0) + abs(a2 + a3 - 2.0*c0)) * zc;
  float eD = smoothstep(0.006, 0.022, lap);
  vec3 n0 = texture2D(tNormal, uv0).xyz*2.0-1.0;
  vec3 n1 = texture2D(tNormal, uv0 + vec2(th,0.0)*px).xyz*2.0-1.0;
  vec3 n2 = texture2D(tNormal, uv0 - vec2(th,0.0)*px).xyz*2.0-1.0;
  vec3 n3 = texture2D(tNormal, uv0 + vec2(0.0,th)*px).xyz*2.0-1.0;
  vec3 n4 = texture2D(tNormal, uv0 - vec2(0.0,th)*px).xyz*2.0-1.0;
  float nd = max(max(distance(n0,n1), distance(n0,n2)), max(distance(n0,n3), distance(n0,n4)));
  float al = texture2D(tNormal, uv0).a;
  float rock = (al > 0.70 && al < 0.80) ? 1.0 : 0.0;   // obstacles (spires, arches, boulders)
  // obstacles: only light interior creases (no stacks of black rings on spire tops), and they thin out sooner
  float eN = smoothstep(0.92, 1.50, nd) * mix(1.0, 0.28 * (1.0 - smoothstep(90.0, 320.0, zc)), rock);
  float fade = 1.0 - smoothstep(180.0, 1000.0, zc);
  fade *= mix(1.0, 1.0 - 0.6 * smoothstep(200.0, 650.0, zc), rock);
  fade *= mix(0.80, 1.0, clamp((al - 0.5) * 2.0, 0.0, 1.0));   // lighter ink on the dragon
  float edge = max(eD, eN) * fade;
  // ink only on thin lines: when the same edge goes on in all four directions it is an area, not a line
  // (noisy depth / normals on a grazing surface can otherwise fill a whole patch with ink)
  float ic = 1.0/zc;
  vec2 fd = vec2(4.0*th)*px;
  float f1 = edgeAt(uv0 + vec2(fd.x, 0.0), ic, n0), f2 = edgeAt(uv0 - vec2(fd.x, 0.0), ic, n0);
  float f3 = edgeAt(uv0 + vec2(0.0, fd.y), ic, n0), f4 = edgeAt(uv0 - vec2(0.0, fd.y), ic, n0);
  edge *= 1.0 - 0.96*min(min(f1, f2), min(f3, f4));
  if (!(edge >= 0.0)) edge = 0.0;                               // NaN guard: never a black patch

  vec3 col = texture2D(tColor, base + wob2).rgb;
  if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) col = vec3(0.92, 0.9, 0.86);

  // ink
  float inkVar = 0.80 + 0.20*vnoise(q*0.55 + seed*1.3);
  col = mix(col, uInk, edge*inkVar*0.82);

  // speed lines
  vec2 c = (vUv - 0.5) * vec2(uRes.x/uRes.y, 1.0);
  float r = length(c);
  float sl = vnoise(normalize(c)*16.0 + floor(uTime*16.0)*3.7);
  col = mix(col, vec3(1.0), smoothstep(0.76,0.84,sl) * smoothstep(0.30,0.72,r) * uBoost * 0.8);

  // cloud white-out
  col = mix(col, vec3(0.97,0.98,1.0), uCloud*0.86);
  // hit flash
  col = mix(col, vec3(1.0,0.32,0.26), uFlash * 0.42 * smoothstep(0.25, 0.85, r));
  // space-ring rewind: cyan wash + scan streaks
  if (uRewind > 0.001) {
    float scn = step(0.93, vnoise(vec2(vUv.y*140.0, uTime*34.0)));
    col = mix(col, vec3(0.74,0.93,1.0), 0.34*uRewind);
    col = mix(col, vec3(1.0), scn*0.4*uRewind);
    col += vec3(0.15,0.45,0.65)*uRewind*smoothstep(0.2, 0.9, r)*0.4;
  }
  col = mix(vec3(0.985,0.972,0.94), col, uFade);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Pipeline {
  constructor(renderer) {
    this.r = renderer;
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.rtC = new THREE.WebGLRenderTarget(s.x, s.y, { depthBuffer: true });
    this.rtC.depthTexture = new THREE.DepthTexture(s.x, s.y);
    this.rtN = new THREE.WebGLRenderTarget(s.x, s.y, { depthBuffer: true });
    this.nmSmooth = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_SMOOTH, defines: { SMOOTH_N: 1 }, side: THREE.DoubleSide });
    this.nmFlat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_FLAT, side: THREE.DoubleSide });
    this.nmLight = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_LIGHT, defines: { SMOOTH_N: 1 }, side: THREE.DoubleSide });
    this.nmRock = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: NFRAG_ROCK, side: THREE.DoubleSide });
    this.post = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.rtC.texture }, tDepth: { value: this.rtC.depthTexture }, tNormal: { value: this.rtN.texture },
        uRes: { value: new THREE.Vector2(s.x, s.y) }, uTime: G.uTime, uNear: { value: 1 }, uFar: { value: 3200 },
        uBoost: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 }, uFade: { value: 1 }, uHatch: { value: 1 }, uBoil: { value: 5 }, uRewind: { value: 0 },
        uInk: G.uInk,
      },
      vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    this.quad.frustumCulled = false;
    this.pscene = new THREE.Scene();
    this.pscene.add(this.quad);
    this.pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h) {
    this.rtC.setSize(w, h);
    this.rtN.setSize(w, h);
    this.post.uniforms.uRes.value.set(w, h);
  }
  render(scene, camera) {
    const r = this.r;
    camera.layers.enableAll();
    r.setRenderTarget(this.rtC);
    r.clear();
    r.render(scene, camera);
    r.setRenderTarget(this.rtN);
    r.clear();
    camera.layers.set(0);
    scene.overrideMaterial = this.nmSmooth;
    r.render(scene, camera);
    camera.layers.set(2);
    scene.overrideMaterial = this.nmFlat;
    r.render(scene, camera);
    camera.layers.set(3);
    scene.overrideMaterial = this.nmLight;
    r.render(scene, camera);
    camera.layers.set(4);
    scene.overrideMaterial = this.nmRock;
    r.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.enableAll();
    this.post.uniforms.uNear.value = camera.near;
    this.post.uniforms.uFar.value = camera.far;
    r.setRenderTarget(null);
    r.render(this.pscene, this.pcam);
  }
}
