// Worn wood: the picture of matter/polish.js, with the frozen game's numbers. Where the ball has rubbed the bare floor
// the wood goes a shade darker and warmer, smoother (a tighter shine) and its grain flatter.
import * as THREE from 'three';
import { PW, PH } from '../matter/polish.js'; import { NMK } from '../matter/marks.js'; import { NOISE } from './patch.js';

export function makeWearView(mat, board) {
  const { W, H } = board, tex = new THREE.DataTexture(new Uint8Array(PW * PH), PW, PH, THREE.RedFormat, THREE.UnsignedByteType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const U = { uPol: { value: tex } }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWearP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP; uniform sampler2D uPol; float gPol;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        gPol = sqrt(texture2D(uPol, (vWearP.xz + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)})).r);
        diffuseColor.rgb *= 1. - .28 * gPol; diffuseColor.rgb += pow(vec3(.10, .06, .03), vec3(2.2)) * gPol * .25; /* rubbed wood: darker, a little warmer */`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(.06, roughnessFactor - .32 * gPol); /* and smoother */')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, .5 * gPol)); /* its grain rubbed half flat */'); };
  mat.customProgramCacheKey = () => key + '|wear'; mat.needsUpdate = true;
  let seen = -1, of = null, wait = 0;
  return {
    sync(P) { if (!P) return; if (P !== of) { of = P; seen = -1; wait = 0; } if (P.rev === seen || wait-- > 0) return; seen = P.rev; wait = 9; tex.image.data.set(P.data); tex.needsUpdate = true; }, /* sent at most every tenth frame */
    clear() { tex.dispose(); },
  };
}

// Bruised walls: the picture of matter/marks.js. A gouge shows the raw, paler wood under the finish with a dark dent round it.
export function makeGougeView(mat) {
  const U = { uMk: { value: Array.from({ length: NMK }, () => new THREE.Vector4(0, -999, 0, 0)) } }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMkP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMkP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMkP; uniform vec4 uMk[' + NMK + '];\n' + (sh.fragmentShader.includes('float n2(') ? '' : NOISE))
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 p = vMkP; float mk = 0., dent = 0.;
          for (int i = 0; i < ${NMK}; i++) { vec4 m = uMk[i]; if (m.w > 0.) { float d = length(p - m.xyz); float rr = (.7 + 1.9 * m.w) * (.8 + .4 * n2(p.xy * 2.3 + p.z * 1.7 + float(i))); float s = smoothstep(rr, rr * .45, d); mk = max(mk, s * min(1., .35 + m.w)); dent = max(dent, s); } }
          vec3 raw = mix(pow(vec3(.78, .60, .40), vec3(2.2)) * .8, diffuseColor.rgb * 1.2 + .05, .45) * (.85 + .3 * n2(vec2((p.x + p.z) * 3., p.y * 9.))); /* the raw wood under the finish: the frozen game's tan, drawn half way to this wall's own wood (the plain tan read orange on the pale birch walls here) */
          diffuseColor.rgb = mix(diffuseColor.rgb, raw, mk * .62); diffuseColor.rgb *= 1. - .3 * smoothstep(.2, .6, dent) * (1. - mk); }`); };
  mat.customProgramCacheKey = () => key + '|gouge'; mat.needsUpdate = true;
  let seen = -1, of = null;
  return { sync(M) { if (!M || (M === of && M.rev === seen)) return; of = M; seen = M.rev; U.uMk.value.forEach((u, i) => { const m = M.list[i]; if (m) u.set(m[0], m[1], m[2], m[3]); else u.set(0, -999, 0, 0); }); } };
}
