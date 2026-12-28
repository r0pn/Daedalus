// Worn wood: the picture of matter/polish.js, with the frozen game's numbers. Where the ball has rubbed the bare floor
// the wood goes a shade darker and warmer, smoother (a tighter shine) and its grain flatter.
import * as THREE from 'three';
import { PW, PH } from '../matter/polish.js';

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
