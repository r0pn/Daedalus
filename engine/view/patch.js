// The frozen game's way of extending the standard lit material: world position, shared noise, and named slots for extra
// colour, roughness, normal and light code. Materials moved over from it (the sand, snow and mud layer) plug in here, so they
// are lit by the same lights and shadows as everything else.
export const NOISE = `

float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ p = mat3(.80, .36, -.48, -.60, .48, -.64, 0., .80, .60) * p; vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); /* rotated, quintic: no square cells at a threshold */
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float f3(vec3 p){ return n3(p) * .55 + n3(p * 2.07 + 11.) * .3 + n3(p * 4.3 + 23.) * .15; }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
vec3 s2l(vec3 c){ return pow(c, vec3(2.2)); }
vec3 bumpN(vec3 N, vec3 pos, float h, float k){ vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, N), r2 = cross(N, sx);
  float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * k; vec3 r = abs(det) * N - g; /* grazing views give a zero vector: keep the plain normal (a NaN here blew the ball reflection) */ return dot(r, r) > 1e-14 && dot(r, N) > 0. ? normalize(r) : N; }
`;
import { CLOUD } from './cloudShade.js';
// The mirror picture is taken from one place (the ball). A point elsewhere corrects its reflection by where its ray leaves the box
// (box-projected cube map), so walls and rim sit where they are, for the ball that has rolled on and for wet ground anywhere on the board.
export const BXFIX = 'uniform vec4 uBxC; uniform vec3 uBxH; vec3 bxFix(vec3 v, vec3 p) { if (uBxC.w < .5) return v; vec3 n = normalize(v); n += 1e-5 * (step(0., n) * 2. - 1.); vec3 hi = uBxH, lo = vec3(-uBxH.x, 0., -uBxH.z), m = max((hi - p) / n, (lo - p) / n); return normalize(p + n * min(min(m.x, m.y), m.z) - uBxC.xyz); }';
export function patch(mat, key, uniforms, vtx, frag) { // MeshStandardMaterial + world position + custom colour/normal code
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms); sh.uniforms.uCloud = CLOUD; /* broken cloud over the sun, view/cloudShade.js */
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vOp;' + (frag.vhead || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (frag.vnormal || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (frag.vbegin || ''))
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vOp = position;' + (vtx || ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vOp;\n' + NOISE + frag.head)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + frag.color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (frag.rough || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (frag.normal || ''))
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + (frag.light || ''))
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + (frag.out || ''));
  };
  mat.customProgramCacheKey = () => key;
}
