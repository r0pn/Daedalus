// The picture of matter/age.js: wear drawn from numbers, never from a photo, so nothing slides or turns and every hole
// wears its own way. robert's five reference pictures (fresh hole with a grey metal scuff, amber halo, scoop through the
// plies, deeper scoop, its height map) are the target; his verdict on the first try was "out of scale and too big of
// damages" and "the texture is pivoting". So: everything hangs on the hole's own edge, in millimetres, and uSize scales it.
//
// A hole's edge, by how much that side has been leaned on (w, 0..1, smooth round the hole):
//   first   the sharp edge breaks into a thin pale chamfer and the bronze leaves a grey smear with fine hairs
//   then    the finish round it warms to amber, soft, widest where it is most worn
//   last    the edge is scooped: a shallow bowl cut down through the plies, which show as contour rings (bands of its depth)
// The floor: where many runs have crossed (never one line) the birch goes satin, a little warmer, its grain lifts darker.
// Walls: a knock leaves a small pressed bowl, wider than tall (the ball slides), the hardest ones with a pale chipped lip.
import * as THREE from 'three';
import { AS, AW, AH } from '../matter/age.js'; import { NMK } from '../matter/marks.js';

const AGN = 'float agN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }';
export const AGE_LOOK = { size: 1, floor: 1 }; // the sandbox's knobs: size of all damage (1 = as built), strength of the floor's ageing

export function makeAgeView(mat, board, plyPic) {
  const { W, H } = board, NH = Math.min(16, board.holes.length), f = (v) => v.toFixed(3);
  const sec = new THREE.DataTexture(new Uint8Array(AS * 16), AS, 16, THREE.RedFormat, THREE.UnsignedByteType); sec.magFilter = sec.minFilter = THREE.LinearFilter; sec.wrapS = THREE.RepeatWrapping; sec.needsUpdate = true;
  const flo = new THREE.DataTexture(new Uint8Array(AW * AH), AW, AH, THREE.RedFormat, THREE.UnsignedByteType); flo.magFilter = flo.minFilter = THREE.LinearFilter; flo.needsUpdate = true;
  const pnt = new THREE.DataTexture(new Uint8Array(AW * AH), AW, AH, THREE.RedFormat, THREE.UnsignedByteType); pnt.magFilter = pnt.minFilter = THREE.LinearFilter; pnt.needsUpdate = true;
  const U = { uAgPly: { value: plyPic || null }, uAgS: { value: sec }, uAgF: { value: flo }, uAgK: { value: new THREE.Vector4(1, 1, 1, 0) }, uAgH: { value: Array.from({ length: 16 }, (_, i) => { const h = board.holes[i]; return h ? new THREE.Vector3(h.x, h.z, h.r) : new THREE.Vector3(0, 0, -1); }) } };
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAgP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAgP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAgP; uniform sampler2D uAgS, uAgF, uAgPly; uniform vec3 uAgH[16]; uniform vec4 uAgK; vec2 gAgG = vec2(0.); float gAgR = 0.; ${AGN}
      float agSec(float th, float row){ float u = th / 6.2831853 * ${AS}. - .5, i = floor(u), t = u - i; t = t * t * (3. - 2. * t); return texture2D(uAgS, vec2((i + .5 + t) / ${AS}., row)).r; } /* eased between sectors: no facets round the hole */`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 P = vAgP.xz; float grain = agN(P * vec2(2.4, .2));
        /* the floor, where many runs crossed */
        float fa = texture2D(uAgF, (P + vec2(${f(W / 2)}, ${f(H / 2)})) / vec2(${f(W)}, ${f(H)})).r, fm = clamp(fa * (.7 + .6 * grain), 0., 1.) * uAgK.z;
        diffuseColor.rgb *= mix(vec3(1.), vec3(.88, .73, .54), fm * .62); /* warmer, hardly darker: a darkened lane once read as a stray shadow (robert on 1635) */
        diffuseColor.rgb *= 1. - .09 * fm * smoothstep(.5, .85, agN(P * vec2(5., .35) + 3.)); /* the grain lifts and darkens, like a handled stair rail */
        gAgR -= .3 * fm; /* satin first */
        /* the holes */
        for (int i = 0; i < ${NH}; i++) { vec3 o = uAgH[i]; vec2 dv = P - o.xy; float rl = length(dv), d = rl - o.z, sz = uAgK.x * o.z / 6.3;
          if (d > 5. * sz || d < -.4) continue; vec2 rd = dv / max(rl, 1e-4); float th = atan(dv.y, dv.x), w = agSec(th, (float(i) + .5) / 16.); if (w < .003) continue;
          float nz = agN(rd * 1.6 + float(i) * 7.3), nf = agN(rd * 11. + float(i) * 3.1), dp = max(d, 0.);
          float lm = smoothstep(.02, .14, -vAgP.y), ld = smoothstep(.25, 1.1, -vAgP.y); /* ld: only deeper down does the cut wood show clean; the top of the round keeps the rubbed tint, else the pale top veneer made a cream band (Mac on 2134) */ if (vAgP.y < -.01) { vec3 pc = textureLod(uAgPly, vec2(th / 6.2831853, 1. + vAgP.y / ${f(board.floorT)}), 1.).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, pc, lm); gAgR += .12; } /* where the edge has rounded over (view/lipView.js) the cut goes down through the plies: his plywood section, by depth */
          /* amber: the finish rubbed warm round the worn side */
          float hl = smoothstep(.04, .5, w), hw = sz * (1.2 + 1.8 * w) * (.8 + .4 * nz), halo = hl * exp(-2.2 * dp * dp / (hw * hw)) * (.7 + .3 * grain);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.82, .60, .37), halo * .75 * (1. - .6 * ld)); /* on the round itself the cut wood shows, hardly tinted */
          /* the grey the bronze leaves: a narrow smear with fine hairs, gone again once the wood there is cut away */
          float sm = smoothstep(.02, .18, w) * (1. - smoothstep(.5, .9, w)) * (1. - smoothstep(sz * .25, sz * (.7 + 1.1 * w), dp)) * (.6 + .4 * agN(vec2(th * 26., dp * 2.4 + float(i))));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))) * vec3(.42, .44, .48), sm * .85); gAgR -= .12 * sm;
          /* the sharp edge breaks: a thin pale chamfer */
          float cw = sz * (.3 + .4 * w), ch = smoothstep(0., .1, w) * (1. - smoothstep(cw * .55, cw, dp));
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.16, 1.12, 1.02), ch * (1. - smoothstep(.45, .85, w)));
          /* the scoop through the plies */
          float sc = smoothstep(.3, .9, w), s = sz * 2.3 * sc * (.9 + .2 * nz);
          if (s > .03 && dp < s) { float t = 1. - dp / s, dep = sz * 1.2 * sc * pow(t, 1.5), on = smoothstep(0., .3, t - .05 * nf);
            float v = dep / .3 + .1 * (agN(P * .7 + float(i)) - .5), fw = fwidth(v), bv = 1. - smoothstep(.3, .8, fw), b = fract(v);
            vec3 ply = mix(vec3(.93, .79, .58), vec3(.86, .67, .45), smoothstep(.1, 1., t)); /* never paler than the wood round it: a cream band between the stain and the rounded edge read as a halo (Mac on 2134; robert dislikes pale rings round holes) */ /* one smooth bowl: raw pale wood at its rim, deepening to a darker inner lip (the Mac on 1938: stepped bands read as a water ring) */
            ply *= 1. - .10 * (1. - smoothstep(0., .05 + fw, min(b, 1. - b))) * bv * smoothstep(.25, .6, t); /* the glue lines of the plies, hair thin and faint, only deep in the bowl */
            ply = mix(ply, vec3(.78, .52, .30), smoothstep(0., .1, t) * (1. - smoothstep(.1, .3, t)) * .06 * (.6 + .4 * nf)); /* its burnished outer lip */
            diffuseColor.rgb *= mix(vec3(1.), ply * (1. - .12 * t * sc), on * (1. - .7 * ld));
            gAgG += rd * on * (.12 * sz * 1.2 * sc * 1.5 * sqrt(t) / s ); gAgR += .1 * on; } } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gAgR, .06, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - mat3(viewMatrix) * vec3(gAgG.x, 0., gAgG.y)); /* the worn wood slopes down into the hole */'); };
  mat.customProgramCacheKey = () => key + '|age'; mat.needsUpdate = true;
  let seen = -1, of = null; const tmp = new Float32Array(AS);
  return {
    sync(A) { U.uAgK.value.set(AGE_LOOK.size, 1, AGE_LOOK.floor, 0); if (!A || (A === of && A.rev === seen)) return; of = A; seen = A.rev;
      // hole sectors: eased round the hole twice so a worn stretch tapers off at both ends
      const d = sec.image.data; for (let h = 0; h < A.NH; h++) { let a = A.lean.subarray(h * AS, h * AS + AS), b = tmp;
        for (let p = 0; p < 2; p++) { const src = p ? tmp : a, out = p ? null : tmp; for (let k = 0; k < AS; k++) { const v = (src[(k + AS - 1) % AS] + 2 * src[k] + src[(k + 1) % AS]) / 4; if (out) out[k] = v; else d[h * AS + k] = Math.round(255 * Math.min(1, v)); } } }
      sec.needsUpdate = true;
      // floor: the run counts, eased over their neighbours, then shown from about the 3rd run crossing a place, full near the 15th
      const { CW, CH, runs } = A, g = new Float32Array(CW * CH), g2 = new Float32Array(CW * CH), at = (s, i, j) => s[Math.max(0, Math.min(CH - 1, j)) * CW + Math.max(0, Math.min(CW - 1, i))];
      for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) g[j * CW + i] = (at(runs, i - 1, j) + 2 * at(runs, i, j) + at(runs, i + 1, j)) / 4;
      for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) g2[j * CW + i] = (at(g, i, j - 1) + 2 * at(g, i, j) + at(g, i, j + 1)) / 4;
      const o = flo.image.data; for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) { const x = (i + 0.5) / AW * CW - 0.5, y = (j + 0.5) / AH * CH - 0.5, i0 = Math.floor(x), j0 = Math.floor(y); let fx = x - i0, fy = y - j0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const c = (at(g2, i0, j0) * (1 - fx) + at(g2, i0 + 1, j0) * fx) * (1 - fy) + (at(g2, i0, j0 + 1) * (1 - fx) + at(g2, i0 + 1, j0 + 1) * fx) * fy, u = Math.max(0, Math.min(1, (c - 2.5) / 12)); o[j * AW + i] = Math.round(255 * u * u * (3 - 2 * u)); }
      flo.needsUpdate = true; { const q = pnt.image.data, P = A.paint; for (let k = 0; k < q.length; k++) q[k] = Math.round(255 * P[k]); pnt.needsUpdate = true; } },
    // for view/guideView.js: the painted line goes where the ball has rubbed it, in flakes (a fine noise against the rub), not by fading
    paintWear: { uniforms: { uAgP: { value: pnt } }, head: `uniform sampler2D uAgP; float gdWorn(vec2 p, float fine){ float r = texture2D(uAgP, (p + vec2(${f(W / 2)}, ${f(H / 2)})) / vec2(${f(W)}, ${f(H)})).r; return clamp(r * 1.2 * (.94 + .12 * fine), 0., 1.); } /* how far the paint has faded, smooth (the game: lighter first, then gone, view/guideView.js); fine is a broad soft variation only */` },
    clear() { sec.dispose(); flo.dispose(); pnt.dispose(); },
  };
}

// Bruised walls, redrawn small: the picture of matter/marks.js for the sandbox.
export function makeWallAgeView(mat) {
  const U = { uAgM: { value: Array.from({ length: NMK }, () => new THREE.Vector4(0, -999, 0, 0)) }, uAgWK: { value: 1 } }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAgW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAgW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAgW; uniform vec4 uAgM[${NMK}]; uniform float uAgWK; vec3 gAgWN = vec3(0.); float gAgWR = 0.; ${AGN}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 p = vAgW, fn = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz), /* the wall's own smooth normal: taken from the facets, a knock on a rounded wall end came out blocky (Mac on 1953) */ tg = normalize(vec3(-fn.z, 0., fn.x) + vec3(1e-5, 0., 0.)); float lum0 = dot(diffuseColor.rgb, vec3(.3, .55, .15));
        for (int i = 0; i < ${NMK}; i++) { vec4 m = uAgM[i]; if (m.w <= 0.) continue; vec3 q = p - m.xyz; if (dot(q, q) > 16.) continue;
          float rs = uAgWK * (.55 + 1.3 * m.w) * (.75 + .5 * agN(p.xz * 1.9 + p.y * 1.7 + float(i))), st = (1. - smoothstep(rs * .45, rs, length(q))) * min(1., .4 + m.w); diffuseColor.rgb *= mix(vec3(1.), vec3(.78, .62, .45), st * .85); /* the stain round a knock: the frozen game's bruise, ragged, the wall's own wood gone darker and warmer (robert Dec 29: 'the stains on the wall was a good trick before') */
          float rr = uAgWK * (.3 + .45 * m.w) * (.85 + .3 * agN(vec2(float(i) * 3.7, 1.))), dd = length(q * vec3(1., 1.45, 1.)) / (rr * 1.45); if (dd > 1.5) dd = 1.5; /* plain distance in the room, a little wider than tall: the same on every face, so a knock on a wall's rounded end wraps round it (measured per face it came out as a blocky square: Mac on 1953 and 2000) */
          float u = clamp(dd, 0., 1.), bowl = 1. - u * u * (3. - 2. * u), k = min(1., .45 + .8 * m.w);
          diffuseColor.rgb *= 1. - .28 * bowl * k; /* a soft dimple, not big (robert Dec 29) */ /* pressed fibres: darker and warmer, never orange */
          float chip = smoothstep(.72, .95, dd) * (1. - smoothstep(1., 1.3, dd)) * smoothstep(.4, .8, m.w) * smoothstep(.55, .75, agN(q.xz * 2.6 + q.y * 1.9 + float(i) * 5.));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum0) * vec3(1.4, 1.3, 1.1), chip * .0); /* the hardest knocks lift a pale splinter of raw wood on the lip */
          vec3 qt = q - fn * dot(q, fn); gAgWN += qt / max(rr * rr * max(dd, .05), 1e-3) * (-6. * u * (1. - u)) * .55 * k * rr; gAgWR -= .25 * bowl * k; /* the bowl's slope, and pressed wood shines a little */ } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gAgWR, .08, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * gAgWN);'); };
  mat.customProgramCacheKey = () => key + '|wallage'; mat.needsUpdate = true;
  let seen = -1, of = null;
  return { sync(M) { U.uAgWK.value = AGE_LOOK.size; if (!M || (M === of && M.rev === seen)) return; of = M; seen = M.rev; U.uAgM.value.forEach((u, i) => { const m = M.list[i]; if (m) u.set(m[0], m[1], m[2], m[3]); else u.set(0, -999, 0, 0); }); } };
}
