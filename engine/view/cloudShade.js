// Broken cloud: the sun reaches the board in drifting patches (a weather's `gaps`). One pattern for everything the sun lights,
// laid over the board from above, so floor, cover, walls and ball go into and out of the same shade together.
// It is written into three's own light code once (the sun's light is thinned before any material uses it); a material takes part
// by carrying the shared uniform (cloudy(mat), or view/patch.js which adds it). A material without it sees no cloud at all.
import * as THREE from 'three';
export const CLOUD = { value: new THREE.Vector4(0, 0, 90, 0) }; /* x, z: how far the pattern has drifted (in patch sizes); z: size of a patch, mm; w: how dark the shade is (0 = no cloud) */
const CODE = `uniform vec4 uCloud;
float cloudH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloudN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cloudH(i), cloudH(i + vec2(1., 0.)), f.x), mix(cloudH(i + vec2(0., 1.)), cloudH(i + vec2(1., 1.)), f.x), f.y); }
float cloudSun(vec3 viewPos) { if (uCloud.w <= 0.) return 1.; vec3 wp = transpose(mat3(viewMatrix)) * (viewPos - viewMatrix[3].xyz); vec2 q = wp.xz / uCloud.z + uCloud.xy;
  float n = .62 * cloudN(q) + .38 * cloudN(q * 2.3 + 7.1); return 1. - uCloud.w * (1. - smoothstep(.4, .58, n)); }
`;
let done = false;
export function installCloud() { if (done) return; done = true; const at = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(at)) throw new Error('cloudShade: the sun light code has changed'); 
  THREE.ShaderChunk.lights_pars_begin += '\n' + CODE; THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(at, at + '\n\t\tdirectLight.color *= cloudSun( geometryPosition );'); }
export function cloudy(mat) { const before = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uCloud = CLOUD; }; return mat; }
export function cloudFrame(gaps, t) { const v = CLOUD.value; if (!gaps) { v.w = 0; return; } v.z = gaps.size; v.w = gaps.shade; v.x = t * gaps.drift / gaps.size; v.y = t * gaps.drift * 0.35 / gaps.size; }
