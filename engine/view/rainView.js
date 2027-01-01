// Rain you can see: the frozen game's. Drops fall straight down through the box as thin streaks, so the window's perspective fans
// them toward the vanishing point the way real rain looks from above. Each drop lands somewhere real: a ring opens there (and on
// standing water a ripple, through onLand); a drop over a hole falls into it. It starts as a few slow drops about 3 s into the run
// and grows heavier over about 40 s (rules/run.js sets the same pace for the water it brings). Picture only: no rule reads it.
import * as THREE from 'three';
const RAIN = { N: 140, NR: 128, top: 105, v: 950, len: 13, rate: 400, wd: 0.21 }; /* Mac on the live rain run, Dec 31: 'no falling rain streaks in stills, even in a storm'. A streak was a tenth of a millimetre wide, about half a pixel on the phone, at a third strength: twice as wide and half again as strong now, and the streaks thicken three times sooner than the wet they bring */

export function makeRainView(group, board, onLand) {
  const { W, H } = board, N = RAIN.N, NR = RAIN.NR, g = new THREE.Group(), drops = []; g.name = 'rain';
  const ge = new THREE.BufferGeometry(), pos = new Float32Array(N * 4 * 3), al = new Float32Array(N * 4), ix = [];
  for (let k = 0; k < N; k++) ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3);
  ge.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); ge.setAttribute('aA', new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage)); ge.setIndex(ix);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(.86, .9, .96, vA); }' });
  const st = new THREE.Mesh(ge, sm); st.frustumCulled = false; st.renderOrder = 7; g.add(st);
  const rg = new THREE.BufferGeometry(), rp = new Float32Array(NR * 3), ra = new Float32Array(NR).fill(-1);
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); rg.setAttribute('aPh', new THREE.BufferAttribute(ra, 1).setUsage(THREE.DynamicDrawUsage));
  const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'attribute float aPh; varying float vA, vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; vP = aPh; gl_PointSize = (.4 + 1.6 * sqrt(max(aPh, 0.))) * projectionMatrix[1][1] * 400. / -mv.z; vA = aPh < 0. ? 0. : (1. - aPh) * (1. - aPh); }',
    fragmentShader: 'varying float vA, vP; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (vA < .01 || d > 1.) discard; float ring = smoothstep(.22, 0., abs(d - .78)); gl_FragColor = vec4(.9, .93, .97, vA * (ring * .5 + smoothstep(.45, 0., d) * .35 * (1. - vP))); }' });
  const ri = new THREE.Points(rg, rm); ri.frustumCulled = false; ri.renderOrder = 6; g.add(ri); st.layers.set(1); ri.layers.set(1); group.add(g);
  const P = st.geometry.attributes.position, A = st.geometry.attributes.aA, RP = ri.geometry.attributes.position, RA = ri.geometry.attributes.aPh;
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3(), bottom = -board.floorT - 22;
  let acc = 0, ring = 0, last = performance.now();
  return {
    sync(rk, eye) { /* rk = how hard it rains now, 0 to 1 */ const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; const vR = RAIN.v * (0.45 + 0.4 * rk), lay = board.loose ? 2.2 : 0.35;
      { const rs = Math.min(1, rk * 3); acc += dt * RAIN.rate * rs * Math.sqrt(rs); } while (acc >= 1 && drops.length < N) { acc--; const d = { x: (Math.random() - 0.5) * (W - 2), z: (Math.random() - 0.5) * (H - 2), y: RAIN.top * (0.75 + 0.25 * Math.random()), a: 0.45 + 0.3 * Math.random(), fl: 0.3, hole: false }; drops.push(d);
        for (const h of board.holes) if (Math.hypot(d.x - h.x, d.z - h.z) < h.r - 0.1) { d.fl = bottom; d.hole = true; break; } } /* a drop over a hole falls into it */ acc = Math.min(acc, 2);
      for (let k = 0; k < NR; k++) if (RA.array[k] >= 0) { RA.array[k] += dt / 0.32; if (RA.array[k] >= 1) RA.array[k] = -1; }
      let n = 0;
      for (let k = drops.length - 1; k >= 0; k--) { const d = drops[k]; d.y -= vR * dt;
        if (d.y <= d.fl) { drops.splice(k, 1); const q = ring++ % NR; RP.setXYZ(q, d.x, d.hole ? d.fl + 0.3 : lay, d.z); RA.array[q] = 0; if (!d.hole && onLand && Math.random() < .5) onLand(d.x, d.z, .55 + .4 * Math.random()); continue; }
        _a.set(d.x, d.y, d.z); _b.set(d.x, Math.min(RAIN.top, d.y + RAIN.len), d.z); _s.subVectors(_b, _a).cross(_c.copy(eye).sub(_a)).normalize().multiplyScalar(RAIN.wd);
        const o = n * 4; P.setXYZ(o, _a.x - _s.x, _a.y - _s.y, _a.z - _s.z); P.setXYZ(o + 1, _a.x + _s.x, _a.y + _s.y, _a.z + _s.z); P.setXYZ(o + 2, _b.x - _s.x, _b.y - _s.y, _b.z - _s.z); P.setXYZ(o + 3, _b.x + _s.x, _b.y + _s.y, _b.z + _s.z);
        const fa = d.a * Math.min(1, (RAIN.top - d.y) / 12); A.array[o] = A.array[o + 1] = fa; A.array[o + 2] = A.array[o + 3] = 0; n++; }
      st.geometry.setDrawRange(0, n * 6); P.needsUpdate = A.needsUpdate = RP.needsUpdate = RA.needsUpdate = true; },
    clear() { group.remove(g); ge.dispose(); rg.dispose(); sm.dispose(); rm.dispose(); } };
}
