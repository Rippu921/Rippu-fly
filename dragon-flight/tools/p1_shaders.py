import io, sys

def patch(path, reps):
    s = open(path, encoding='utf-8').read()
    for old, new in reps:
        assert old in s, (path, old[:70])
        s = s.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(s)

# ---------- shaders: no more screen-wide 45 degree hatching, new materials ----------
s = open('src/shaders.js', encoding='utf-8').read()
a = s.index("  // pencil hatching in the darks")
b = s.index("  // ink\n")
s = s[:a] + s[b:]
open('src/shaders.js', 'w', encoding='utf-8').write(s)

patch('src/shaders.js', [
    ("const V_SKY = /* glsl */ `",
     """// light that floods the gap between the two rings of the wrist ring (gear-up / rewind)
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
  float e = 0.40 + 0.30*band + 0.36*n;
  float alpha = m*(e + 0.4*rim + 0.55*spark) + core*0.14*(0.5 + 0.5*n);
  // the light floods in from the inner ring outward, and thins out again at the end
  float wipe = smoothstep(0.0, 1.0, uFill*1.7 - (1.0 - r)*0.7);
  alpha *= wipe * uFill;
  vec3 col = mix(uTint, vec3(1.0), clamp(0.22 + 0.5*spark + 0.35*rim + 0.18*band, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
}`;

const V_SKY = /* glsl */ `"""),
    ("  ring: mat(F_GLOW, { smooth: true, uniforms: { uTint: tint('#5fb8ff'), uDash: { value: 0 } } }),",
     """  ring: mat(F_GLOW, { smooth: true, uniforms: { uTint: tint('#5fb8ff'), uDash: { value: 0 } } }),
  navel: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#c9cfe6') } }),
  cloaca: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#f1c6cd') } }),
  cloacaLine: mat(F_DRAGON, { smooth: true, uniforms: { uTint: tint('#dba0ac') } }),
  ringFill: new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime, uFill: { value: 0 }, uKind: { value: 0 }, uTint: tint('#7fd0ff') },
    vertexShader: V_FILL, fragmentShader: F_FILL, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }),"""),
])
print('shaders patched; hatch lines left:', open('src/shaders.js', encoding='utf-8').read().count('hA'))
