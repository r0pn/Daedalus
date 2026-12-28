# Moves the frozen game's water picture (groove/maze/src/main.js, read only) into engine/view/waterView.js:
# the surface sheet (flow ripples, rain rings, the lens lip at a hole, the meniscus at the shore), the drops a rim lets go,
# and the wet look of bare wood under water (dark and rich, damp shore, caustics).
import sys
src = open('/mnt/project-files/groove/maze/src/main.js').read().split('\n')
L = lambda a, b: '\n'.join(src[a - 1:b])
sheet = L(1420, 1445)
a = "const wsMat = new THREE.ShaderMaterial({ transparent: true,"; assert a in sheet
drops = L(1457, 1460)
a = "function wsdInit() { const g"; assert a in drops; drops = drops.replace(a, "{ const g")
a = "uniforms: { uPx: { value: PR } }"; assert a in drops; drops = drops.replace(a, "uniforms: { uPx: { value: Math.min(3, globalThis.devicePixelRatio || 1) } }")
a = "WSD.pts.frustumCulled = false; WSD.pts.renderOrder = 4; }"; assert a in drops; drops = drops.replace(a, "WSD.pts.frustumCulled = false; WSD.pts.renderOrder = 4; group.add(WSD.pts); }")
step = L(1462, 1467)
for a, b in (("const h = lvl.holes[sp[i + 3]];", "const h = board.holes[sp[i + 3]];"),):
    assert a in step; step = step.replace(a, b)
out = '''// The water's picture: the frozen game's, line for line. A sheet lying on the ground that follows the depth grid of
// matter/water.js: ripples carried along the flow, rings from raindrops and the ball's wake, a meniscus at the shore, a fat lens
// lip where a hole's edge holds it, and the drops that edge lets go. It mirrors the same live picture of the box and the sky
// that the ball mirrors (view/stage.js). wetFloor() gives bare wood its wet look under the water: dark and rich, a damp shore
// that dries, the sun's caustics.
import * as THREE from 'three';
import { NOISE } from './patch.js';

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 128, 128]), 1, 1); blank.needsUpdate = true;
export const WET = { uWat: { value: blank }, uWatOn: { value: 0 }, uWo: { value: new THREE.Vector2() }, uWetT: { value: 0 } }; /* one board is shown at a time: the floor reads these */

// Bare wood under water. Chained after whatever else extends the floor's material (the ray-traced light).
export function wetFloor(mat, W, H) { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, WET);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\\nvarying vec3 vWetP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\\nvWetP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\\nvarying vec3 vWetP; uniform sampler2D uWat; uniform float uWatOn, uWetT; uniform vec2 uWo; float wetA, wetG;\\n' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        wetA = 0.; wetG = 0.;
        if (uWatOn > 0.) { vec2 buv = (vWetP.xz + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)}); vec3 wc = diffuseColor.rgb;
          vec2 wq = texture2D(uWat, buv).rg; float dw = wq.r * 2.318, a = smoothstep(.1, .28, dw), dp = smoothstep(.3, 1.4, dw);
          float wk = 0.; { vec2 wo = vec2(0., ${(4 / 141.3).toFixed(4)}); wk = max(texture2D(uWat, buv + wo).g, texture2D(uWat, buv - wo).g) * smoothstep(.35, .75, n2(vec2(vWetP.x * 1.4, vWetP.z * .11))); } /* the damp wicks a few mm along the birch grain, in fingers */
          wc *= 1. - .3 * max(wq.g, wk * .85) * (1. - a); /* the damp shore it leaves, and the ball's wake: a darker, drier channel */
          float lw = dot(wc, vec3(.3, .55, .15)); vec3 ws = max(vec3(0.), mix(vec3(lw), wc, 1.3)) * vec3(1.03, .96, .88);
          float cq = 0.; { vec2 c1 = vWetP.xz * 1.1 + uWo * .3 + vec2(uWetT * .35, uWetT * .21), c2 = vWetP.xz * 1.37 - uWo * .2 + vec2(-uWetT * .27, uWetT * .31) + 5.; float k1 = 1. - abs(n2(c1) - n2(c2)) * 2.; cq = pow(max(k1, 0.), 6.); } /* the sun through the moving surface throws caustics on the wood */
          wc = mix(wc, ws * mix(.5, .36, dp), a) * (1. + .55 * cq * a * dp); /* under water the wood goes dark and rich, not grey */
          diffuseColor.rgb = wc; wetA = a; wetG = wq.g; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\\nif (uWatOn > 0.) roughnessFactor = mix(roughnessFactor - .2 * wetG, .38, wetA); /* a broad dim reflection: a glossy one lifted the dark pools to grey */'); };
  mat.customProgramCacheKey = () => key + '-wet' + W + 'x' + H; }

export function makeWaterView(group, board, WAT, feeds) { /* feeds: { cube: () => texture, sun: { value: Vector3 } } */
  const { W, H } = board, L = board.loose, U = { uWat: { value: null }, uRain: { value: new THREE.Vector2() }, uSunR: feeds.sun }, cubeRT = { texture: null };
  const tex = new THREE.DataTexture(WAT.tdata, WAT.NX, WAT.NZ, THREE.RGBAFormat, THREE.UnsignedByteType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; U.uWat.value = tex;
  const WS = { mesh: null, ND: 32, dr: Array.from({ length: 32 }, () => new THREE.Vector4(0, 0, -9, 0)), k: 0, wakeT: 0 }, WSD = { N: 90, a: [], pts: null };
  const wsU = { uWat: U.uWat, uT: U.uRain, uSun: U.uSunR, uCube: { value: null }, uDr: { value: WS.dr }, uWH: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) } };
''' + sheet + '''
  /* the bed under the sheet: flat wood, or the layer's own surface (3x3 smoothed) */
  const wsBed = (x, z) => { if (!L) return 0; const e = .4; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += L.top(x + a * e, z + b * e); return s / 9; };
  { const nx = Math.ceil(W) * 2, nz = Math.ceil(H) * 2, g = new THREE.PlaneGeometry(W, H, nx, nz); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, wsBed(P.getX(i), P.getZ(i))); g.computeBoundingSphere();
    wsU.uWH.value.forEach((v, i) => { const h = board.holes[i]; if (h) v.set(h.x, h.z, h.r, 0); else v.set(0, 0, 0, 0); }); WS.mesh = new THREE.Mesh(g, wsMat); WS.mesh.renderOrder = 3; WS.mesh.frustumCulled = false; group.add(WS.mesh); }
  const wsDrop = (x, z, amp) => { if (WAT.depth(x, z) < .08) return; const d = WS.dr[WS.k++ % WS.ND]; d.set(x, z, U.uRain.value.y % 200, amp); };
  /* what the rim lets go leaves the lip as a few fat drops that stretch as they fall down the shaft, slowly (a light fall, not a pour) */
  ''' + drops + '''
  function wsdStep(dt) { const sp = WAT.spills;
''' + step + '''
  let last = performance.now(), bedT = 0, rainT = 0; if (!L) { WET.uWat.value = tex; WET.uWatOn.value = 1; }
  return {
    sync(ball) { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; U.uRain.value.y += dt; if (WAT.tex.needsUpdate) { tex.needsUpdate = true; WAT.tex.needsUpdate = false; }
      wsU.uCube.value = feeds.cube(); wsMat.visible = !!wsU.uCube.value; WET.uWetT.value = U.uRain.value.y; WET.uWo.value.x += WAT.gx * dt * 130; WET.uWo.value.y += WAT.gz * dt * 130; /* caustics drift downhill while it runs */
      if (L) { bedT += dt; if (bedT > .4) { bedT = 0; const P = WS.mesh.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, wsBed(P.getX(i), P.getZ(i))); P.needsUpdate = true; } } /* the carvings change: the water follows them */
      wsdStep(dt); const sp = Math.hypot(ball.v.x, ball.v.z); WS.wakeT -= dt; if (ball.contact && sp > 15 && WS.wakeT <= 0 && WAT.depth(ball.p.x, ball.p.z) > .1) { WS.wakeT = .05; wsDrop(ball.p.x - ball.v.x * .01, ball.p.z - ball.v.z * .01, Math.min(1.6, .5 + sp / 120)); }
      if (WAT.rain > 0) { rainT += dt * 60 * WAT.rain; while (rainT > 1) { rainT -= 1; wsDrop((Math.random() - .5) * W, (Math.random() - .5) * H, .5 + .6 * Math.random()); } } /* rain rings on standing water */ },
    clear() { if (WET.uWat.value === tex) { WET.uWat.value = blank; WET.uWatOn.value = 0; } group.remove(WS.mesh); WS.mesh.geometry.dispose(); group.remove(WSD.pts); WSD.pts.geometry.dispose(); WSD.pts.material.dispose(); wsMat.dispose(); tex.dispose(); } };
}
'''
open(sys.argv[1], 'w').write(out)
