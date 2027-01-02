// A hole's edge as a shape (robert Dec 29: "can the edges of the hole get rounder over time? they are 90 degree currently").
// The floor sheet is cut LIP mm wider than each hole; this ring fills the gap. Where the edge is new the ring is flat and meets
// the hole's wall at a sharp corner; where it is worn it rolls over in a quarter round whose radius grows with the wear of that
// side (matter/age.js lean, eased round the hole), and the top of the hole's inside wall is lowered to meet it.
// It wears the floor's own material, so light, shadows and the drawn wear run across it unbroken.
import * as THREE from 'three';
import { AS } from '../matter/age.js'; import { AGE_LOOK } from './ageView.js';
import { LIP, LIP_MIN, lipWidths } from './lipWidth.js'; export { LIP, lipWidths }; const NA = 128, NQ = 9;
 // ring: 96 steps round, 1 flat step + 9 steps down the round

export function makeLipView(group, board, floorMat, sleeves, ray, lw = lipWidths(board)) {
  const { W, H } = board, T = board.floorT, lips = board.holes.map((h) => { const n = NA * (NQ + 2), g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (let a = 0; a < NA; a++) for (let k = 0; k <= NQ; k++) { const p = a * (NQ + 2) + k, q = ((a + 1) % NA) * (NQ + 2) + k; idx.push(p, p + 1, q, q, p + 1, q + 1); } g.setIndex(idx);
    const m = new THREE.Mesh(g, floorMat); m.receiveShadow = !ray; m.castShadow = false; m.name = 'lip'; m.frustumCulled = false; group.add(m); return m; });
  const rho = new Float32Array(NA), sm = new Float32Array(AS), sm2 = new Float32Array(AS); let seen = -1, of = null, size = -1, wait = 0;
  function shape(i, A) { const h = board.holes[i], g = lips[i].geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, sz = AGE_LOOK.size * h.r / 6.3;
    for (let k = 0; k < AS; k++) sm[k] = A ? (A.lean[i * AS + (k + AS - 1) % AS] + 2 * A.lean[i * AS + k] + A.lean[i * AS + (k + 1) % AS]) / 4 : 0;
    for (let k = 0; k < AS; k++) sm2[k] = (sm[(k + AS - 1) % AS] + 2 * sm[k] + sm[(k + 1) % AS]) / 4;
    for (let a = 0; a < NA; a++) { const u = a / NA * AS - 0.5, k0 = Math.floor(u), t0 = u - k0, t = t0 * t0 * (3 - 2 * t0), w = Math.min(1, sm2[(k0 + AS) % AS] * (1 - t) + sm2[(k0 + 1 + AS) % AS] * t);
      const e0 = Math.min(1, w / 0.15), e1 = Math.max(0, Math.min(1, (w - 0.2) / 0.8)); rho[a] = lw[i] < LIP_MIN ? 0 : Math.min(lw[i] - 0.2, T * 0.6, sz * (0.18 * e0 * e0 * (3 - 2 * e0) + 1.5 * e1 * e1 * (3 - 2 * e1))); /* the sharp edge breaks first (0.2 mm), then rounds on to about 1.7 mm */
      const th = a / NA * 2 * Math.PI, cx = Math.cos(th), cz = Math.sin(th), r = rho[a];
      for (let k = 0; k <= NQ + 1; k++) { const o = (a * (NQ + 2) + k) * 3, o2 = (a * (NQ + 2) + k) * 2; let s, y, nr = 0, ny = 1;
        if (k === 0) { s = h.r + lw[i]; y = 0; } else { const ph = (k - 1) / NQ * Math.PI / 2; s = h.r + r - r * Math.sin(ph); y = -r * (1 - Math.cos(ph)); nr = -Math.sin(ph); ny = Math.cos(ph); if (r < 1e-3) { nr = 0; ny = 1; } }
        P[o] = h.x + cx * s; P[o + 1] = y; P[o + 2] = h.z + cz * s; N[o] = cx * nr; N[o + 1] = ny; N[o + 2] = cz * nr; U[o2] = P[o] / W + 0.5; U[o2 + 1] = 0.5 - P[o + 2] / H; } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true;
    // the hole's inside wall starts where the round ends
    const sl = sleeves[i]; if (sl) { const sc = sl.geometry.attributes.color; if (sc && sl.userData.dim) { const sq = sl.geometry.attributes.position; for (let v = 0; v < sc.count; v++) { let th = Math.atan2(sq.getZ(v), sq.getX(v)); if (th < 0) th += 2 * Math.PI; const k = Math.min(1, 1.6 * sm2[Math.floor(th / (2 * Math.PI) * AS) % AS]) * (sl.userData.top[v] ? 1 : .55), dm = sl.userData.dim[sl.userData.top[v] ? 0 : 1]; sc.setXYZ(v, dm * (1 - .5 * k), dm * (1 - .6 * k), dm * (1 - .7 * k)); } sc.needsUpdate = true; } /* the layers under a worn edge take the bronze and the grease of every ball that leaned there: darker and browner, most at the top (robert Jan 1: 'edges of plywood will age correct ?'). Look only */ const sp = sl.geometry.attributes.position, su = sl.geometry.attributes.uv; for (let v = 0; v < sp.count; v++) { if (!sl.userData.top[v]) continue; let th = Math.atan2(sp.getZ(v), sp.getX(v)); if (th < 0) th += 2 * Math.PI; const f = th / (2 * Math.PI) * NA, a0 = Math.floor(f) % NA, r = rho[a0] * (1 - (f - Math.floor(f))) + rho[(a0 + 1) % NA] * (f - Math.floor(f)); sp.setY(v, T / 2 - r); su.setY(v, 1 - r / T); } sp.needsUpdate = su.needsUpdate = true; } }
  for (let i = 0; i < lips.length; i++) shape(i, null);
  return { sync(A) { if (!A) return; if (A === of && A.rev === seen && size === AGE_LOOK.size) return; if (A === of && size === AGE_LOOK.size && wait-- > 0) return; wait = 5; of = A; seen = A.rev; size = AGE_LOOK.size; for (let i = 0; i < Math.min(lips.length, A.NH); i++) shape(i, A); }, /* reshaped at most every sixth frame */
    clear() { for (const m of lips) { group.remove(m); m.geometry.dispose(); } } };
}
