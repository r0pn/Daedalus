// Impact bags: the picture of a soft wall (core/ball.js, a wall with soft: true). A stuffed leather cushion standing against the
// wall it pads. Where the ball presses in, the leather wraps the ball (every point of the cushion that would be inside the ball
// is moved out to its skin), and when the ball leaves, the hollow swells back over about half a second.
// (robert Dec 27, the frozen game's mock: 'inflated leather, the ball sinks into the bag'; Dec 29: 'the impact bag avoids the dent'.)
import * as THREE from 'three';

export function makeBagView(group, board) {
  const bags = board.walls.filter((w) => w.soft); if (!bags.length) return null;
  const U = { uBagS: { value: [new THREE.Vector4(0, -99, 0, 0), new THREE.Vector4(0, -99, 0, 0)] } };
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.36, 0.17, 0.075, THREE.SRGBColorSpace), roughness: 0.48, metalness: 0 });
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uBagS[2]; varying vec3 vBagP; varying float vBagD;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        for (int i = 0; i < 2; i++) { vec3 dd = position - uBagS[i].xyz; float l = length(dd), rr = uBagS[i].w; if (rr > 0. && l < rr * 1.25) objectNormal = normalize(mix(objectNormal, -dd / max(l, 1e-4), .9 * smoothstep(rr * 1.25, rr * .98, l))); } /* inside the hollow the leather faces the ball */`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBagD = 0.; for (int i = 0; i < 2; i++) { vec3 dd = transformed - uBagS[i].xyz; float l = length(dd), rr = uBagS[i].w; if (rr > 0. && l < rr) { transformed = uBagS[i].xyz + dd / max(l, 1e-4) * rr; vBagD = max(vBagD, 1.); } else if (rr > 0.) vBagD = max(vBagD, smoothstep(rr * 1.7, rr, l) * .6); }
        vBagP = transformed;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vBagP; varying float vBagD; float bagH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float bagN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bagH(i), bagH(i + vec2(1., 0.)), f.x), mix(bagH(i + vec2(0., 1.)), bagH(i + 1.), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = vec2(vBagP.x + vBagP.z, vBagP.y + .37 * vBagP.z); float gr = bagN(q * 3.1) * .6 + bagN(q * 9.) * .4; /* leather grain, and wear on the rounds */
          diffuseColor.rgb *= .82 + .36 * gr; diffuseColor.rgb *= 1. - .5 * vBagD; /* the hollow is in its own shade; stretched leather round it a little darker */ }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + .25 * (bagN(vec2(vBagP.x + vBagP.z, vBagP.y) * 5.) - .5) - .12 * vBagD, .2, 1.);'); };
  const meshes = [];
  for (const w of bags) { const L = w.x1 - w.x0, T = w.z1 - w.z0, h = w.h, alongX = L >= T, r = Math.min(2.6, Math.min(L, T) / 2 - 0.2, h / 2 - 0.2);
    const g = new THREE.BoxGeometry(L, h, T, Math.max(8, Math.round(L / 0.45)), Math.round(h / 0.5), Math.max(8, Math.round(T / 0.45))), P = g.attributes.position, N = g.attributes.normal, hx = L / 2, hy = h / 2, hz = T / 2;
    for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); /* a box with every edge rounded, then a soft belly on its long faces: a cushion */
      const qx = Math.max(-hx + r, Math.min(hx - r, x)), qy = Math.max(-hy + r, Math.min(hy - r, y)), qz = Math.max(-hz + r, Math.min(hz - r, z)); let dx = x - qx, dy = y - qy, dz = z - qz; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      const u = alongX ? x / hx : z / hz, v = y / hy, belly = 0.55 * Math.cos(u * Math.PI / 2) * Math.cos(v * Math.PI / 2) * (1 + 0.25 * Math.sin(u * 9 + w.x0) * Math.sin(v * 4)); /* fuller in the middle, with slight unevenness along it */
      x = qx + dx * r; y = qy + dy * r; z = qz + dz * r; if (alongX) z += Math.sign(dz || z) * belly * Math.abs(dz); else x += Math.sign(dx || x) * belly * Math.abs(dx); y += belly * 0.5 * Math.max(0, dy);
      P.setXYZ(i, x + (w.x0 + w.x1) / 2, y + hy, z + (w.z0 + w.z1) / 2); N.setXYZ(i, dx, dy, dz); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = 'bag'; group.add(m); meshes.push(m); }
  let lastT = -1e9, held = false, deep = 0; const last = new THREE.Vector3(0, -99, 0), out = new THREE.Vector3();
  return {
    // the ball as it is now; while it leans on a bag the hollow is the ball itself. Afterwards the hollow stays where the ball was and
    // rises back out of the leather over half a second (Mac on 1812: a hollow that only shrank was gone in 0.13 s and read as instant)
    sync(ball) { const now = performance.now(), R = ball.r + 0.12, S = U.uBagS.value; S[0].set(ball.p.x, ball.p.y, ball.p.z, ball.hole ? 0 : R);
      const left = () => { const u = Math.min(1, (now - lastT) / 800); return held ? deep * (1 - u * u) : 0; }; /* holds, then lets go: 3/4 of the hollow is still there after 0.4 s (Mac on 1840: flat again in 8 frames) */ // how deep the remembered hollow still is
      if (ball.bag >= 0 && !ball.hole) { const w = board.walls[ball.bag], ox = ball.p.x - Math.max(w.x0, Math.min(w.x1, ball.p.x)), oz = ball.p.z - Math.max(w.z0, Math.min(w.z1, ball.p.z)), l = Math.hypot(ox, oz), pen = ball.r - l;
        // remember the DEEPEST point of the blow, not the last touch: the ball leaves a bag at its surface, where there is no hollow left to show (why 1823 looked no slower than 1812)
        if (l > 1e-3 && pen >= left()) { last.set(ball.p.x, ball.p.y, ball.p.z); out.set(ox / l, 0, oz / l); deep = pen; lastT = now; held = true; } }
      const d = left(); if (d <= 0.02) { held = false; S[1].set(0, -99, 0, 0); return; }
      const lift = deep - d; S[1].set(last.x + out.x * lift, last.y, last.z + out.z * lift, R); },
    clear() { for (const m of meshes) { group.remove(m); m.geometry.dispose(); } mat.dispose(); },
  };
}
