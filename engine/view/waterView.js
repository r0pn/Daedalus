// Draws the water as a clear sheet lying on the floor: its surface is read from the same grid the rules step.
// Thin water is nearly invisible and only wets and mirrors; deeper water darkens and mirrors the sky more.
import * as THREE from 'three';
import { WCELL } from '../matter/water.js';

export function makeWaterView(group, board, water) {
  const { W, H } = board, VX = water.NX + 1, VZ = water.NZ + 1, n = VX * VZ, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), Y = new Float32Array(n), S = new Float32Array(n), D = new Float32Array(n);
  for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a; pos[v * 3] = -W / 2 + a * WCELL; pos[v * 3 + 2] = -H / 2 + b * WCELL; nor[v * 3 + 1] = 1; col[v * 4] = col[v * 4 + 1] = col[v * 4 + 2] = 1; }
  // points inside a hole are moved onto its rim, so the water ends on a true circle; triangles wholly inside are left out
  const inHole = new Uint8Array(n); for (const o of board.holes) for (let v = 0; v < n; v++) { const dx = pos[v * 3] - o.x, dz = pos[v * 3 + 2] - o.z, m = Math.hypot(dx, dz); if (m >= o.r) continue; inHole[v] = 1; const k = m > 1e-6 ? o.r / m : 0; pos[v * 3] = o.x + (k ? dx * k : o.r); pos[v * 3 + 2] = o.z + dz * k; }
  const idx = [], tri = (p, q, r) => { if (inHole[p] + inHole[q] + inHole[r] < 3) idx.push(p, q, r); }; for (let b = 0; b < VZ - 1; b++) for (let a = 0; a < VX - 1; a++) { const p = b * VX + a; tri(p, p + VX, p + 1); tri(p + 1, p + VX, p + VX + 1); }
  const geo = new THREE.BufferGeometry(), A = (arr, k) => { const at = new THREE.BufferAttribute(arr, k); at.setUsage(THREE.DynamicDrawUsage); return at; };
  geo.setAttribute('position', A(pos, 3)); geo.setAttribute('normal', A(nor, 3)); geo.setAttribute('color', A(col, 4)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(W, H));
  // Two layers on the same sheet. The body wets: it darkens the wood under it, more where the water is deep (alpha per point).
  // The mirror adds what the surface reflects, sky and sun, whatever the depth: that is what makes it read as water.
  const body = new THREE.MeshStandardMaterial({ color: 0x120d08, roughness: 1, metalness: 0, envMapIntensity: 0, transparent: true, vertexColors: true, depthWrite: false });
  const mirror = new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.05, metalness: 1, envMapIntensity: 2.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, body); mesh.receiveShadow = true; mesh.renderOrder = 2; mesh.name = 'water'; group.add(mesh);
  const shine = new THREE.Mesh(geo, mirror); shine.renderOrder = 3; shine.receiveShadow = true; group.add(shine);
  let quiet = false;
  return { mesh,
    sync() { if (water.still && quiet) return; quiet = water.still;
      for (let v = 0; v < n; v++) { const d = water.depthAt(pos[v * 3], pos[v * 3 + 2]); D[v] = d; Y[v] = d > 0.02 ? d : -0.25; } // a dry point counts as lower than it is: the edge curves down like a real meniscus and catches the light
      // the sheet is drawn calmer than the grid steps it: surface tension irons out ripples of a cell or two
      for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a, l = a > 0 ? v - 1 : v, r = a < VX - 1 ? v + 1 : v; S[v] = (Y[l] + 2 * Y[v] + Y[r]) / 4; }
      for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a, u = b > 0 ? v - VX : v, dn = b < VZ - 1 ? v + VX : v; Y[v] = (S[u] + 2 * S[v] + S[dn]) / 4; }
      for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a, d = D[v]; pos[v * 3 + 1] = d > 0.02 ? Math.max(0.02, Y[v]) : -0.05; col[v * 4 + 3] = d > 0.02 ? Math.min(0.7, 0.2 + d * 0.13) : 0;
        const nx = -(Y[a < VX - 1 ? v + 1 : v] - Y[a > 0 ? v - 1 : v]) / (2 * WCELL), nz = -(Y[b < VZ - 1 ? v + VX : v] - Y[b > 0 ? v - VX : v]) / (2 * WCELL), m = 1 / Math.hypot(nx, 1, nz); nor[v * 3] = nx * m; nor[v * 3 + 1] = m; nor[v * 3 + 2] = nz * m; }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = geo.attributes.color.needsUpdate = true; },
    clear() { group.remove(mesh); group.remove(shine); geo.dispose(); body.dispose(); mirror.dispose(); } };
}
