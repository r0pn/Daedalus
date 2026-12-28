// Draws the loose layer (sand, snow, mud) as real geometry: a fine sheet whose every point is read from the layer through
// the same smooth sampler the ball uses, so the eye and the physics can never disagree, and the grid's cells never show.
// It is lit like any solid: it takes the sun, casts shadows into its own ruts, and uses robert's own pictures for colour.
// A pressed trail is the same matter made calm: its tint, smoother, and without the busy picture and grain (aPack).
// Where the layer is gone the sheet dips just under the wood, so the edge of the matter is a true thin edge.
import * as THREE from 'three';
import { CELL } from '../matter/loose.js';
import { LOOK } from './look.js';

const SUB = 2, UNDER = 0.02; // sheet points per cell side; how far under the floor an empty spot sits, mm

export function makeLooseView(group, board, loose, tex, shade) {
  const K = LOOK[loose.mat], { W, H } = board, VX = loose.NX * SUB + 1, VZ = loose.NZ * SUB + 1, d = CELL / SUB, n = VX * VZ;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), pk = new Float32Array(n), uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2), Y = new Float32Array(n);
  for (let b = 0; b < VZ; b++) for (let a = 0; a < VX; a++) { const v = b * VX + a; pos[v * 3] = -W / 2 + a * d; pos[v * 3 + 2] = -H / 2 + b * d; nor[v * 3 + 1] = 1; }
  // no sheet over a hole. Points inside a hole are moved onto its rim, so the sheet ends on a true circle and not on the
  // steps of its own grid; triangles wholly inside are left out.
  const inHole = new Uint8Array(n); for (const o of board.holes) { const a0 = Math.max(0, Math.floor((o.x - o.r + W / 2) / d) - 1), a1 = Math.min(VX - 1, Math.ceil((o.x + o.r + W / 2) / d) + 1), b0 = Math.max(0, Math.floor((o.z - o.r + H / 2) / d) - 1), b1 = Math.min(VZ - 1, Math.ceil((o.z + o.r + H / 2) / d) + 1);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const v = b * VX + a, dx = pos[v * 3] - o.x, dz = pos[v * 3 + 2] - o.z, m = Math.hypot(dx, dz); if (m >= o.r) continue; inHole[v] = 1; const k = m > 1e-6 ? o.r / m : 0; pos[v * 3] = o.x + (k ? dx * k : o.r); pos[v * 3 + 2] = o.z + dz * k; } }
  for (let v = 0; v < n; v++) { const x = pos[v * 3], z = pos[v * 3 + 2]; uv[v * 2] = x / K.tile; uv[v * 2 + 1] = -z / K.tile; uv1[v * 2] = x / W + 0.5; uv1[v * 2 + 1] = 0.5 - z / H; }
  const idx = [], tri = (p, q, r) => { if (inHole[p] + inHole[q] + inHole[r] < 3) idx.push(p, q, r); };
  for (let b = 0; b < VZ - 1; b++) for (let a = 0; a < VX - 1; a++) { const p = b * VX + a, q = p + 1, r = p + VX, s = r + 1; if ((a + b) & 1) { tri(p, r, q); tri(q, r, s); } else { tri(p, r, s); tri(p, s, q); } } // alternate the split so no diagonal grain shows
  const geo = new THREE.BufferGeometry(); const A = (arr, k) => { const at = new THREE.BufferAttribute(arr, k); at.setUsage(THREE.DynamicDrawUsage); return at; };
  geo.setAttribute('position', A(pos, 3)); geo.setAttribute('normal', A(nor, 3)); geo.setAttribute('aPack', A(pk, 1)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), Math.hypot(W, H));
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: K.bumpScale, roughness: K.rough, metalness: 0, aoMap: shade, aoMapIntensity: 1 }); if (K.tone) mat.color.setScalar(K.tone);
  // the picture's mean colour: what a pressed trail fades to
  const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d'); g.drawImage(tex.image, 0, 0, 8, 8); const px = g.getImageData(0, 0, 8, 8).data, mean = new THREE.Color(0, 0, 0), c = new THREE.Color();
  for (let i = 0; i < 64; i++) { c.setRGB(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255, THREE.SRGBColorSpace); mean.r += c.r / 64; mean.g += c.g / 64; mean.b += c.b / 64; }
  const U = { uFlat: { value: mean.multiplyScalar(K.tone || 1) }, uTint: { value: new THREE.Color(...K.packed) }, uCalm: { value: K.calm }, uPackRough: { value: K.packedRough } };
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute float aPack;\nvarying float vPack;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPack = aPack;');
    s.fragmentShader = 'varying float vPack;\nuniform vec3 uFlat, uTint;\nuniform float uCalm, uPackRough;\n' + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uFlat, vPack * uCalm) * mix(vec3(1.0), uTint, vPack);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uPackRough, vPack);')
      .replace('#include <normal_fragment_maps>', 'vec3 smoothN = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, smoothN, vPack * uCalm));'); };
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'loose'; group.add(mesh);

  // Redraw the tiles of the layer that changed, each a little wider so the smooth joins stay right, and send the phone
  // only the strips of rows that changed. Nothing is allocated here: it runs every frame.
  const T = loose.tiles, todo = new Uint8Array(n), list = new Int32Array(n), rows = new Uint8Array(VZ + 1), two = [0, 0];
  function redraw() { let cnt = 0;
    for (let t = 0; t < T.changed.length; t++) { if (!T.changed[t]) continue; T.changed[t] = 0; const ti = t % T.TX, tj = t / T.TX | 0;
      const a0 = Math.max(0, (ti * T.TS - 2) * SUB), a1 = Math.min(VX - 1, ((ti + 1) * T.TS + 2) * SUB), b0 = Math.max(0, (tj * T.TS - 2) * SUB), b1 = Math.min(VZ - 1, ((tj + 1) * T.TS + 2) * SUB);
      for (let b = b0; b <= b1; b++) { rows[b] = 1; for (let a = a0; a <= a1; a++) { const v = b * VX + a; if (todo[v]) continue; todo[v] = 1; list[cnt++] = v; loose.sample(pos[v * 3], pos[v * 3 + 2], two); const y = two[0];
        Y[v] = y; pos[v * 3 + 1] = y - UNDER; pk[v] = Math.min(1, two[1]); } } }
    for (let i = 0; i < cnt; i++) { const v = list[i]; todo[v] = 0; const a = v % VX, b = v / VX | 0, l = a > 0 ? Y[v - 1] : Y[v], r = a < VX - 1 ? Y[v + 1] : Y[v], u = b > 0 ? Y[v - VX] : Y[v], dn = b < VZ - 1 ? Y[v + VX] : Y[v];
      let nx = -(r - l) / ((a > 0 && a < VX - 1 ? 2 : 1) * d), nz = -(dn - u) / ((b > 0 && b < VZ - 1 ? 2 : 1) * d); const s = Math.max(1, Math.hypot(nx, nz) / 3); nx /= s; nz /= s; // a wall of matter is never lit as a cliff
      const m = 1 / Math.hypot(nx, 1, nz); nor[v * 3] = nx * m; nor[v * 3 + 1] = m; nor[v * 3 + 2] = nz * m; }
    T.any = false; const P = geo.attributes.position, N = geo.attributes.normal, Q = geo.attributes.aPack;
    for (let b = 0, from = -1; b <= VZ; b++) { if (rows[b]) { if (from < 0) from = b; rows[b] = 0; } else if (from >= 0) { const s = from * VX, k = (b - from) * VX; P.addUpdateRange(s * 3, k * 3); N.addUpdateRange(s * 3, k * 3); Q.addUpdateRange(s, k); from = -1; P.needsUpdate = N.needsUpdate = Q.needsUpdate = true; } } }

  return { mesh,
    sync() { if (T.any) redraw(); },
    clear() { group.remove(mesh); geo.dispose(); mat.dispose(); } };
}
