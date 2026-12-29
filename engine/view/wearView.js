// Worn wood: the picture of matter/polish.js, with the frozen game's numbers. Where the ball has rubbed the bare floor
// the wood goes a shade darker and warmer, smoother (a tighter shine) and its grain flatter.
import * as THREE from 'three';
import { PW, PH } from '../matter/polish.js'; import { NMK } from '../matter/marks.js'; import { NSEC, ROUND_MAX } from '../matter/rims.js'; import { NOISE } from './patch.js'; import { PIC } from './assets.js';

export function makeWearView(mat, board) {
  const { W, H } = board, tex = new THREE.DataTexture(new Uint8Array(PW * PH), PW, PH, THREE.RedFormat, THREE.UnsignedByteType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const NH = Math.min(16, board.holes.length), rim = new THREE.DataTexture(new Uint8Array(NSEC * 16), NSEC, 16, THREE.RedFormat, THREE.UnsignedByteType); rim.magFilter = rim.minFilter = THREE.LinearFilter; rim.wrapS = THREE.RepeatWrapping; rim.needsUpdate = true;
  // TRIAL (?rimtex, pictures for robert, not in the release): his own hole-edge picture (groove/maze/assets/source/hole-1226) grows out of the edge
  // where the ball has leaned, sector by sector, in place of the plain dark bruise
  const RT = typeof location !== 'undefined' && /[?&]rimtex/.test(location.search), rimT = RT ? new THREE.TextureLoader().load(PIC.holeEdge) : null; if (rimT) rimT.colorSpace = THREE.SRGBColorSpace;
  const U = { uPol: { value: tex }, uRim: { value: rim }, uRimT: { value: rimT }, uRimH: { value: Array.from({ length: 16 }, (_, i) => { const h = board.holes[i]; return h ? new THREE.Vector3(h.x, h.z, h.r) : new THREE.Vector3(0, 0, -1); }) } }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWearP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP; uniform sampler2D uPol, uRim, uRimT; uniform vec3 uRimH[16]; float gPol; float wearN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        gPol = sqrt(texture2D(uPol, (vWearP.xz + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)})).r);
        diffuseColor.rgb *= 1. - .09 * gPol; /* was .28: after a few minutes on one board the ball's usual lane read as a dark bar of shadow with no wall to throw it (robert on 1635, level 2 top left). A rubbed lane shows by its tighter shine and flatter grain, hardly by tone */ diffuseColor.rgb += pow(vec3(.10, .06, .03), vec3(2.2)) * gPol * .25; /* rubbed wood: darker, a little warmer */
        ${RT ? `{ float gr = .6 + .4 * wearN(vWearP.xz * vec2(1.3, .16)) ; diffuseColor.rgb *= mix(vec3(1.), vec3(.86, .66, .42), min(1., gPol * 1.1) * gr * .8); } /* trial: the plywood ages along the rolled lane: the pale finish rubs through to the same warm amber as his hole picture, streaked along the grain */` : ''}
        for (int i = 0; i < ${NH}; i++) { vec3 o = uRimH[i]; vec2 dv = vWearP.xz - o.xy; float d = length(dv) - o.z; if (d > 9. || d < -.5) continue; float w = texture2D(uRim, vec2(atan(dv.y, dv.x) / 6.2831853, (float(i) + .5) / 16.)).r; if (w < .01) continue;
          ${RT ? `{ vec3 t = textureLod(uRimT, .5 + dv / o.z * .163, 1.).rgb / vec3(.80, .61, .41); t = max(t, vec3(.42 - .2 * w)); /* his picture as a tint over our wood: 1 where his wood is plain */
            float m = smoothstep(o.z * 1.35, o.z * .25, d) * clamp(gPol * 1.5 + w * 1.2, 0., 1.); /* it comes up where the ball has ROLLED past the hole (robert: 'the plywood should age where the ball roll'), and where it leaned on the edge */
            diffuseColor.rgb *= mix(vec3(1.), clamp(t, 0., 1.3), m); continue; }` : ''}
          float chip = wearN(vWearP.xz * 1.7 + float(i) * 7.), edge = smoothstep((.5 + 2.2 * w) * (.7 + .6 * chip), 0., d); diffuseColor.rgb *= 1. - edge * (.12 + .3 * w); } /* a worn edge: the finish is gone and the wood bruised dark, wider the more that side has been leaned on, ragged like chipped wood */`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(.06, roughnessFactor - .32 * gPol); /* and smoother */')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, .5 * gPol)); /* its grain rubbed half flat */'); };
  mat.customProgramCacheKey = () => key + '|wear' + (RT ? 't' : ''); mat.needsUpdate = true;
  let seen = -1, of = null, wait = 0; let rimSeen = -1, rimOf = null, rimWait = 0;
  return {
    rims(R) { if (!R || (R === rimOf && R.rev === rimSeen) || rimWait-- > 0) return; rimOf = R; rimSeen = R.rev; rimWait = 9; const d = rim.image.data; for (let i = 0; i < NH; i++) { const e = board.holes[i].edge; for (let k = 0; k < NSEC; k++) d[i * NSEC + k] = Math.round(255 * e[k] / ROUND_MAX); } rim.needsUpdate = true; },
    sync(P) { if (!P) return; if (P !== of) { of = P; seen = -1; wait = 0; } if (P.rev === seen || wait-- > 0) return; seen = P.rev; wait = 9; tex.image.data.set(P.data); tex.needsUpdate = true; }, /* sent at most every tenth frame */
    clear() { tex.dispose(); rim.dispose(); },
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
          vec3 raw = pow(vec3(.78, .60, .40), vec3(2.2)) * (.85 + .3 * n2(vec2((p.x + p.z) * 3., p.y * 9.)));
          diffuseColor.rgb = mix(diffuseColor.rgb, raw * .8, mk * .76); /* Dec 28: bruises a little stronger than the frozen game's .62 (robert: stronger, not vulgar) */ /* the frozen game's numbers: the bruise shows the raw wood under the finish (Mac check of build 0029: a paler version could not be seen) */ diffuseColor.rgb *= 1. - .25 * smoothstep(.2, .6, dent) * (1. - mk); }`); };
  mat.customProgramCacheKey = () => key + '|gouge'; mat.needsUpdate = true;
  let seen = -1, of = null;
  return { sync(M) { if (!M || (M === of && M.rev === seen)) return; of = M; seen = M.rev; U.uMk.value.forEach((u, i) => { const m = M.list[i]; if (m) u.set(m[0], m[1], m[2], m[3]); else u.set(0, -999, 0, 0); }); } };
}
