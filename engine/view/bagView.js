// Impact bags: the picture of a soft wall (core/ball.js, a wall with soft: true). This is the frozen game's bag, carried over as
// it was (groove/maze/src/main.js, robert Dec 27: "inflated leather: the ball sinks into the bag, the drawn dent follows the ball,
// the leather wrinkles round the dent, and on release it puffs back with a soft overshoot", a wave runs out over the leather from
// the blow). robert Dec 29: "the impact bag doesnt move, you programmed it perfectly before": the engine's first bag
// (view/bagViewSphere.js, kept for reference, unused) only wrapped the ball's sphere and swelled back; nothing wrinkled, waved or
// overshot. The rules (spring 1300, damp 36 in core/materials.js) are unchanged.
import * as THREE from 'three';

export function makeBagView(group, board) {
  const bags = board.walls.filter((w) => w.soft); if (!bags.length) return null;
  const dents = Array.from({ length: 6 }, () => ({ p: new THREE.Vector3(0, -99, 0), a: 0, t: 9, hold: false, w: 9, v: 0 })); let dk = 0, cur = null, lastT = performance.now();
  const bagU = { uDent: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uDT: { value: new Float32Array(6).fill(9) }, uDW: { value: new Float32Array(6).fill(9) }, uDV: { value: new Float32Array(6) } };
  const bagMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(.30, .15, .07), roughness: .5, metalness: 0 });
bagMat.onBeforeCompile = (sh) => { const OB0 = false; Object.assign(sh.uniforms, bagU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSg, aFr; attribute vec2 aUv2; uniform vec4 uDent[6]; uniform float uDT[6], uDW[6], uDV[6]; varying float vDz; varying vec2 vBu; varying vec3 vBw;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 wq = (modelMatrix * vec4(transformed, 1.)).xyz; float fr = aFr; float dz = 0., wr = 0.;
      for (int i = 0; i < 6; i++) { float A = uDent[i].w; if (A <= 0.) continue; float t = uDT[i]; vec3 dd = wq - uDent[i].xyz; float r = length(dd), rr = ${OB0 ? '5.2' : '6.8'};
        float D = ${OB0 ? 'A * exp(-6. * t) * cos(15. * t)' : 'A * 1.5 * (exp(-11. * t) * (1. + 11. * t) - .12 * exp(-7. * t) * sin(9. * t) * step(.0, t))'}; float g = exp(-r * r / (2. * rr * rr)), ring = exp(-pow(r - 2.1 * rr, 2.) / 6.);
        float al = abs(dd.x) > abs(dd.z) ? dd.x : dd.z; float an = atan(dd.y, al); float wk = A * exp(-2.5 * t) * smoothstep(.6 * rr, 1.3 * rr, r) * exp(-pow(max(0., r - 1.3 * rr), 2.) / 40.);
        wr += wk * (.5 + .5 * sin(an * 11. + r * .35 + float(i))) * (.7 + .3 * sin(an * 23.));
        dz += D * (g - ${OB0 ? '.2' : '.12'} * ring) ${OB0 ? '' : '- D * .08 * (1. - g) * exp(-r * r / 260.)'} + A * .02 * exp(-6. * t) * sin(r * .6 - 16. * t) * exp(-r * r / 500.) * smoothstep(0., 4., r); }
      for (int i = 0; i < 6; i++) { float tw = uDW[i], V = uDV[i]; if (V <= 0. || tw > 1.5) continue; float r = length(wq - uDent[i].xyz), rw = 1.5 + 32. * tw, e = exp(-${OB0 ? '4' : '7'}. * tw) * V * ${OB0 ? '.45' : '.16'} * inversesqrt(1. + .25 * r); float wv = e * sin((r - rw) * 2.4) * exp(-pow(r - rw, 2.) / 3.) * smoothstep(0., .015, tw); dz += wv; wr += abs(wv) * .9; } /* robert Dec 27 (round 3): wave far too big and only seen running sideways: now ~0.2 mm, short wavelength, slower start so the ring reads round on the 9.5 mm face, spreading loss, gone in ~0.5 s */ /* robert Dec 27: the hit sends a wave running out over the leather from the impact point */
      dz += wr * .22; transformed.z += aSg * dz * fr; vDz = (abs(dz) + wr) * fr; vBu = aUv2; vBw = wq; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDz; varying vec2 vBu; varying vec3 vBw;\nfloat bh(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5), b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5), c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), d = fract(sin(dot(i + 1., vec2(127.1, 311.7))) * 43758.5); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }')
    .replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 q = vec2(vBw.x + vBw.z, vBw.y); float pore = bh(q * 7.) * .6 + bh(q * 19.) * .4; float wear = bh(q * .5); float st = smoothstep(.022, .0, abs(abs(vBu.y - .5) - .42)) * smoothstep(.15, .35, fract(vBu.x * 34.)) * smoothstep(.85, .65, fract(vBu.x * 34.)); float edge = smoothstep(.36, .5, abs(vBu.y - .5)) + smoothstep(.44, .5, abs(vBu.x - .5));
      diffuseColor.rgb *= (.82 + .3 * pore) * mix(.85, 1.2, wear) * (1. - .25 * edge); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .3, .18), st * .6); }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor = clamp(.42 + .25 * bh(vec2(vBw.x + vBw.z, vBw.y) * 7.) + .15 * smoothstep(.3, .5, abs(vBu.y - .5)), .3, .9);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec3 dn = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition))); normal = normalize(mix(normal, dn, smoothstep(.02, .25, vDz))); }`); };
  function bagGeo(L, h, t, sg) { const g = new THREE.BoxGeometry(L, h, t, 80, 32, 8), P = g.attributes.position, uv2 = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const u = P.getX(i) / (L / 2), v = P.getY(i) / (h / 2), w = P.getZ(i) / (t / 2); uv2[i * 2] = u * .5 + .5; uv2[i * 2 + 1] = v * .5 + .5; const pu = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 8)), .35) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 8)), .35); P.setZ(i, w * t / 2 * (.22 + .78 * pu)); P.setY(i, P.getY(i) - h * .05 * (1 - v) * pu * Math.abs(w) - h * .04 * u * u * (1 + v)); P.setX(i, P.getX(i) * (1 - .03 * Math.abs(v))); }
  g.computeVertexNormals(); { const fr = new Float32Array(P.count); for (let i = 0; i < P.count; i++) fr[i] = Math.max(0, Math.min(1, -sg * P.getZ(i) / (t / 2) * .5 + .5)); g.setAttribute('aFr', new THREE.BufferAttribute(fr, 1)); } g.setAttribute('aSg', new THREE.BufferAttribute(new Float32Array(P.count).fill(sg), 1)); g.setAttribute('aUv2', new THREE.BufferAttribute(uv2, 2)); return g; }
  const meshes = [], Hh = bags[0].h;
  bags.forEach((w, n) => { const alongX = (w.x1 - w.x0) >= (w.z1 - w.z0), L = alongX ? w.x1 - w.x0 : w.z1 - w.z0, t = alongX ? w.z1 - w.z0 : w.x1 - w.x0, far = alongX ? w.z1 : w.x1, half = alongX ? board.H / 2 : board.W / 2;
    // which long side leans on wood: the box side, or an inner wall touching it. The other face is the one the ball meets
    const backed = Math.abs(far - half) < 0.3 || board.walls.some((q) => !q.soft && !q.outer && (alongX ? Math.abs(q.z0 - w.z1) < 0.3 && q.x1 > w.x0 && q.x0 < w.x1 : Math.abs(q.x0 - w.x1) < 0.3 && q.z1 > w.z0 && q.z0 < w.z1)), sg = backed ? 1 : -1;
    const m = new THREE.Mesh(bagGeo(L, w.h, t, sg), bagMat), sd = ((n * 7919) % 13) / 13; m.scale.y = .95 + .08 * sd; m.position.set((w.x0 + w.x1) / 2, w.h / 2 * m.scale.y, (w.z0 + w.z1) / 2); if (!alongX) m.rotation.y = Math.PI / 2; m.rotation.z = (sd - .5) * .03;
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = 'bag'; group.add(m); meshes.push(m); });
  return {
    // the ball as it is now: while it leans on a bag the dent sits under it and follows it; when it leaves, the dent is let go and puffs back
    sync(ball) { const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now; let touch = null;
      if (ball.bag >= 0 && !ball.hole && board.walls[ball.bag]) { const w = board.walls[ball.bag], cx = Math.max(w.x0, Math.min(w.x1, ball.p.x)), cz = Math.max(w.z0, Math.min(w.z1, ball.p.z)), dx = ball.p.x - cx, dz = ball.p.z - cz, l = Math.hypot(dx, dz); if (l > 1e-4 && l < ball.r) touch = { pen: ball.r - l, x: cx, z: cz, vn: (ball.v.x * dx + ball.v.z * dz) / l }; }
      if (touch) { let d = cur; if (!d) { d = cur = dents[dk++ % 6]; d.a = 0; d.w = 0; d.v = Math.min(1.6, Math.max(0, -touch.vn - 15) / 160); } d.hold = true; d.t = 0; d.p.set(touch.x, Math.min(ball.p.y, Hh * .6), touch.z); d.a = Math.max(d.a * .9, Math.min(2.4, touch.pen * .7 + .25)); /* Mac on 1951: a hard straight hit folded both ends of the bag up like a taco, far more than the old game's clip. The engine's ball sinks deeper into the bag than the old game's did (several mm at speed), and the old factor 1.15 x 1.5 drew a hollow deeper than the bag is thick, with its counter-swell lifting the ends. The hollow is now about as deep as the ball really sinks, capped under the bag's thickness */ }
      else if (cur) { cur.hold = false; cur = null; }
      dents.forEach((d, i) => { if (!d.hold) d.t += dt; d.w += dt; bagU.uDW.value[i] = d.w; bagU.uDV.value[i] = d.v; bagU.uDent.value[i].set(d.p.x, d.p.y, d.p.z, d.t < 2.5 ? d.a : 0); bagU.uDT.value[i] = d.t; }); },
    clear() { for (const m of meshes) { group.remove(m); m.geometry.dispose(); } bagMat.dispose(); },
  };
}
