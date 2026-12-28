// Draws the water as a clear sheet lying on the floor: its surface is read from the same grid the rules step.
// Thin water is nearly invisible and only wets and mirrors; deeper water darkens and mirrors the sky more.
import * as THREE from 'three';
import { WCELL } from '../matter/water.js';

export function makeWaterView(group, board, water) {
  const { W, H } = board, VX = water.NX + 1, VZ = water.NZ + 1, n = VX * VZ, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), Y = new Float32Array(n);
  for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a; pos[v * 3] = -W / 2 + a * WCELL; pos[v * 3 + 2] = -H / 2 + b * WCELL; nor[v * 3 + 1] = 1; col[v * 4] = col[v * 4 + 1] = col[v * 4 + 2] = 1; }
  // points inside a hole are moved onto its rim, so the water ends on a true circle; triangles wholly inside are left out
  const inHole = new Uint8Array(n); for (const o of board.holes) for (let v = 0; v < n; v++) { const dx = pos[v * 3] - o.x, dz = pos[v * 3 + 2] - o.z, m = Math.hypot(dx, dz); if (m >= o.r) continue; inHole[v] = 1; const k = m > 1e-6 ? o.r / m : 0; pos[v * 3] = o.x + (k ? dx * k : o.r); pos[v * 3 + 2] = o.z + dz * k; }
  const idx = [], tri = (p, q, r) => { if (inHole[p] + inHole[q] + inHole[r] < 3) idx.push(p, q, r); }; for (let b = 0; b < VZ - 1; b++) for (let a = 0; a < VX - 1; a++) { const p = b * VX + a; tri(p, p + VX, p + 1); tri(p + 1, p + VX, p + VX + 1); }
  const geo = new THREE.BufferGeometry(), A = (arr, k) => { const at = new THREE.BufferAttribute(arr, k); at.setUsage(THREE.DynamicDrawUsage); return at; };
  geo.setAttribute('position', A(pos, 3)); geo.setAttribute('normal', A(nor, 3)); geo.setAttribute('color', A(col, 4)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(W, H));
  const mat = new THREE.MeshStandardMaterial({ color: 0x0c1619, roughness: 0.04, metalness: 0, envMapIntensity: 2.4, transparent: true, vertexColors: true, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.renderOrder = 2; mesh.name = 'water'; group.add(mesh);
  let quiet = false;
  return { mesh,
    sync() { if (water.still && quiet) return; quiet = water.still;
      for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a, d = water.depthAt(pos[v * 3], pos[v * 3 + 2]); Y[v] = d; pos[v * 3 + 1] = d > 0.02 ? d : -0.05; col[v * 4 + 3] = d > 0.02 ? Math.min(0.55, 0.12 + d * 0.16) : 0; } // no water: the sheet dips under the wood
      for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a, a0 = a > 1 ? v - 2 : v, a1 = a < VX - 2 ? v + 2 : v, b0 = b > 1 ? v - 2 * VX : v, b1 = b < VZ - 2 ? v + 2 * VX : v, nx = -(Y[a1] - Y[a0]) / (4 * WCELL), nz = -(Y[b1] - Y[b0]) / (4 * WCELL), /* slope over a wider span: a calm sheet, no chop from the grid */ m = 1 / Math.hypot(nx, 1, nz); nor[v * 3] = nx * m; nor[v * 3 + 1] = m; nor[v * 3 + 2] = nz * m; }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = geo.attributes.color.needsUpdate = true; },
    clear() { group.remove(mesh); geo.dispose(); mat.dispose(); } };
}
