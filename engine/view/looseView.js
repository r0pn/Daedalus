// Draws the loose layer (sand, snow, mud) as real geometry: a fine sheet whose every point is read from the layer through
// the same smooth sampler the ball uses, so the eye and the physics can never disagree, and the grid's cells never show.
// It is lit like any solid: it takes the sun, casts shadows into its own ruts, and uses robert's own pictures for colour.
// Where the layer is gone the sheet dips just under the wood, so the edge of the matter is a true thin edge.
import * as THREE from 'three';
import { CELL } from '../matter/loose.js';
import { LOOK } from './look.js';

const SUB = 2, UNDER = 0.05; // sheet points per cell side; how far under the floor an empty spot sits, mm

export function makeLooseView(group, board, loose, tex, shade) {
  const K = LOOK[loose.mat], { W, H } = board, VX = loose.NX * SUB + 1, VZ = loose.NZ * SUB + 1, d = CELL / SUB, n = VX * VZ;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2), Y = new Float32Array(n);
  for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a, x = -W / 2 + a * d, z = -H / 2 + b * d; pos[v * 3] = x; pos[v * 3 + 2] = z; nor[v * 3 + 1] = 1; uv[v * 2] = x / K.tile; uv[v * 2 + 1] = -z / K.tile; uv1[v * 2] = x / W + 0.5; uv1[v * 2 + 1] = 0.5 - z / H; }
  // no sheet over a hole: leave out every triangle that reaches into one
  const inHole = new Uint8Array(n); for (const o of board.holes) { const a0 = Math.max(0, Math.floor((o.x - o.r + W / 2) / d) - 1), a1 = Math.min(VX - 1, Math.ceil((o.x + o.r + W / 2) / d) + 1), b0 = Math.max(0, Math.floor((o.z - o.r + H / 2) / d) - 1), b1 = Math.min(VZ - 1, Math.ceil((o.z + o.r + H / 2) / d) + 1);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (Math.hypot(-W / 2 + a * d - o.x, -H / 2 + b * d - o.z) < o.r + 0.02) inHole[b * VX + a] = 1; }
  const idx = []; for (let b = 0; b < VZ - 1; b++) for (let a = 0; a < VX - 1; a++) { const p = b * VX + a, q = p + 1, r = p + VX, s = r + 1; if (inHole[p] + inHole[q] + inHole[r] + inHole[s]) continue; if ((a + b) & 1) idx.push(p, r, q, q, r, s); else idx.push(p, r, s, p, s, q); } // alternate the split so no diagonal grain shows
  const geo = new THREE.BufferGeometry(); const A = (arr, k) => { const at = new THREE.BufferAttribute(arr, k); at.setUsage(THREE.DynamicDrawUsage); return at; };
  geo.setAttribute('position', A(pos, 3)); geo.setAttribute('normal', A(nor, 3)); geo.setAttribute('color', A(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), Math.hypot(W, H)); 
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: K.bumpScale, roughness: K.rough, metalness: 0, vertexColors: true, aoMap: shade, aoMapIntensity: 1 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'loose'; group.add(mesh);
  const [pr, pg, pb] = K.packed; if (K.tone) mat.color.setScalar(K.tone);

  // redraw the tiles of the layer that changed, each a little wider so the smooth joins stay right
  const T = loose.tiles, todo = new Uint8Array(n);
  function redraw() { let lo = VZ, hi = -1; const list = [];
    for (let t = 0; t < T.changed.length; t++) { if (!T.changed[t]) continue; T.changed[t] = 0; const ti = t % T.TX, tj = t / T.TX | 0;
      const a0 = Math.max(0, (ti * T.TS - 2) * SUB), a1 = Math.min(VX - 1, ((ti + 1) * T.TS + 2) * SUB), b0 = Math.max(0, (tj * T.TS - 2) * SUB), b1 = Math.min(VZ - 1, ((tj + 1) * T.TS + 2) * SUB); lo = Math.min(lo, b0); hi = Math.max(hi, b1);
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const v = b * VX + a; if (todo[v]) continue; todo[v] = 1; list.push(v); const x = pos[v * 3], z = pos[v * 3 + 2], y = loose.topAt(x, z), p = Math.min(1, loose.packAt(x, z));
        Y[v] = y; pos[v * 3 + 1] = y - UNDER; col[v * 3] = 1 + (pr - 1) * p; col[v * 3 + 1] = 1 + (pg - 1) * p; col[v * 3 + 2] = 1 + (pb - 1) * p; } }
    for (const v of list) { todo[v] = 0; const a = v % VX, b = v / VX | 0, l = a > 0 ? Y[v - 1] : Y[v], r = a < VX - 1 ? Y[v + 1] : Y[v], u = b > 0 ? Y[v - VX] : Y[v], dn = b < VZ - 1 ? Y[v + VX] : Y[v];
      let nx = -(r - l) / ((a > 0 && a < VX - 1 ? 2 : 1) * d), nz = -(dn - u) / ((b > 0 && b < VZ - 1 ? 2 : 1) * d); const s = Math.max(1, Math.hypot(nx, nz) / 3); nx /= s; nz /= s; // a wall of matter is never lit as a cliff
      const m = 1 / Math.hypot(nx, 1, nz); nor[v * 3] = nx * m; nor[v * 3 + 1] = m; nor[v * 3 + 2] = nz * m; }
    T.any = false; if (hi < 0) return; const from = lo * VX, count = (hi - lo + 1) * VX; for (const k of ['position', 'normal', 'color']) { const at = geo.attributes[k]; at.addUpdateRange(from * 3, count * 3); at.needsUpdate = true; } }

  return { mesh,
    sync() { if (T.any) redraw(); },
    clear() { group.remove(mesh); geo.dispose(); mat.dispose(); } };
}
