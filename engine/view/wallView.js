// The walls' own wood (moved over from the frozen game's wall material, as robert left it on Dec 27: "pale walls everywhere"):
// strips of pale wood whose grain is his walnut picture read as light and dark only, one projection per face so no streaks,
// fine fibres along the grain that fade before they get finer than a pixel, and rain that soaks them: darker, richer,
// glossy, the faces darkening from the top down in runs that follow no grid.
// Chained after whatever else extends the wall material, and applied last so bruises and bounce light sit on top of it.
import * as THREE from 'three';
import { NOISE } from './patch.js';
export function makeWallView(wallMat, walnut, relief, wallH) { wallMat.bumpMap = null; /* the walnut's own relief replaces the plain wood bump */
  const U = { uWal: { value: walnut }, uWalB: { value: relief }, uWlRain: { value: new THREE.Vector2() }, uWlGrey: { value: 0 }, uWlWin: { value: 0 } }, before = wallMat.onBeforeCompile, key = wallMat.customProgramCacheKey ? wallMat.customProgramCacheKey() : '';
  wallMat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAx; varying float vAx; varying vec3 vWlP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWlP = (modelMatrix * vec4(transformed, 1.)).xyz; vAx = aAx;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAx; varying vec3 vWlP; uniform sampler2D uWal, uWalB; uniform vec2 uWlRain; uniform float uWlGrey, uWlWin; float gWlW = 0., gWlH = 0., gWlS = 0.;\n' + (sh.fragmentShader.includes('float n2(vec2') ? '' : NOISE))
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 p = vWlP; float along = vAx > .5 ? p.x : p.z; vec3 fn = normalize(cross(dFdx(vWlP), dFdy(vWlP))); float topf = smoothstep(.5, .85, abs(fn.y));
        vec2 wu = vec2(along, abs(fn.y) > .7 ? (vAx > .5 ? p.z : p.x) : p.y) / 48.; /* one projection per face (top, sides) */
        float wBl = 1. - smoothstep(.04, .5, length(fwidth(wu)) * 1024.); vec3 c = texture2D(uWal, wu, (abs(fn.y) > .7 ? 0. : 1.5) + 4.5 * wBl).rgb * .92; /* sides read one step softer: fine grain on sunlit faces crawled when tilting */
        float wAv = dot(texture2D(uWal, wu, 7.).rgb * .92, vec3(.3, .55, .15)); float hh = (texture2D(uWalB, wu).r - .5) * .8 * smoothstep(.2, .8, length(fwidth(wu)) * 1024.);
        if (wBl > .01) { float fa = 1. - smoothstep(.3, 1., fwidth(p.y) * 45.), fb2 = 1. - smoothstep(.3, 1., fwidth(p.y) * 120.); float fib = (n2(vec2(along * 1.3, p.y * 45.)) - .5) * fa + (n2(vec2(along * 3.1 + 5., p.y * 120.)) - .5) * .6 * fb2 + (n2(vec2(along * .35, p.y * 9.)) - .5) * .8; c *= 1. + wBl * fib * .32; hh += wBl * fib * .25; }
        c = pow(vec3(.84, .70, .50), vec3(2.2)) * clamp(1.02 + .3 * (dot(c, vec3(.3, .55, .15)) / max(wAv, .005) - 1.), .8, 1.18); /* pale strips: the walnut's grain as a soft ratio to its local average */
        if (uWlRain.x > 0.) { float soak = smoothstep(0., 12., uWlRain.y);
          float col = n2(vec2(along * .9, 3.7)) * .55 + n2(vec2(along * 2.7, 9.1)) * .45, run = smoothstep(.42, .62, col) * (.55 + .45 * smoothstep(.3, .7, n2(vec2(along * 2.7, p.y * .35 + uWlRain.y * .9)))), dn = mix(1., clamp(p.y / ${wallH.toFixed(1)}, 0., 1.), .45);
          float film = smoothstep(.3, .65, n2(p.xz * .3 + 4.) * .6 + n2(p.xz * .9) * .4), wet = soak * mix((.68 + .32 * run) * dn + .12, .75 + .25 * film, topf);
          float lum = dot(c, vec3(.3, .55, .15)); c = mix(c, max(vec3(0.), mix(vec3(lum), c, 1.12)) * vec3(.5, .5, .53), wet * .9); gWlW = soak * mix(.25 + .75 * run, .5 + .5 * film, topf); hh *= 1. - .8 * gWlW; /* the film fills the grain: no bump under it */ } /* wet wood: water fills the pores, less light scatters back */
        if (uWlGrey > 0.) { float gl = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(gl) * vec3(.82, .85, .88), uWlGrey * (.7 + .3 * n2(vec2(along * .4, p.y * .5 + 2.)))); } /* weathered wood: long rain has greyed it (a weather's greyWood; robert Dec 28: 'the wood in this level can look more greyish too, to add sadness') */
        if (uWlWin > 0.) { /* winter wood (an iced board; robert's targets Dec 29): old grey-brown boards, dark in the grain, with snow lying on their tops in patches and caught along their edges */
          float gr = n2(vec2(along * .5, (abs(fn.y) > .7 ? (vAx > .5 ? p.z : p.x) : p.y) * 5.)) * .6 + n2(vec2(along * 2.1, (abs(fn.y) > .7 ? (vAx > .5 ? p.z : p.x) : p.y) * 14.)) * .4;
          c = mix(c, vec3(.2, .175, .15) * (.55 + .9 * gr), uWlWin * .85); hh += (gr - .5) * .5 * uWlWin;
          float sn = smoothstep(.5, .68, n2(p.xz * .23 + 3.) * .55 + n2(p.xz * .8 + 9.) * .3 + n2(p.xz * 3.) * .15) * topf; sn = max(sn, (1. - topf) * smoothstep(.55, 1., p.y / ${wallH.toFixed(1)}) * smoothstep(.45, .7, n2(vec2(along * .6, 7.)) * .6 + n2(vec2(along * 2.4, p.y * 2.)) * .4) * .8); /* and caught on the upper edge of the faces, the frame's inner face too (its top is out of the picture) */ gWlS = sn * uWlWin; c = mix(c, vec3(.93, .95, .98) * (.9 + .1 * n2(p.xz * 4.)), gWlS); hh *= 1. - gWlS; }
        gWlH = hh; diffuseColor.rgb = c; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, -vViewPosition, gWlH, .05);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .2, gWlW * .9), .95, gWlS);'); };
  wallMat.customProgramCacheKey = () => key + '|wall'; wallMat.needsUpdate = true;
  return { rain(on, t) { U.uWlRain.value.set(on ? 1 : 0, t); }, grey(k) { U.uWlGrey.value = k; }, winter(k) { U.uWlWin.value = k; } };
}
