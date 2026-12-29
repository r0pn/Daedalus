// The picture of matter/splat.js: mud drops in the air and the stains they leave on wood. Two instanced meshes, so two
// draw calls whatever the count. They are on layer 1: the main camera sees them, the ball's mirror and the shadow map do not.
import * as THREE from 'three';
import { NDROP, NSTAIN } from '../matter/splat.js';

// one blot: an uneven disc with a few satellite drops round it, lying flat (normal +y); each stain turns and scales it
function blotGeo() { let sd = 97; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const P = [], I = [];
  const disc = (cx, cz, r, n, rough) => { const b = P.length / 3; P.push(cx, 0, cz); const ph = rnd() * 6.283; for (let k = 0; k < n; k++) { const a = k / n * 6.283, rr = r * (1 - rough + 2 * rough * (0.5 + 0.5 * Math.sin(a * 3 + ph) * Math.sin(a * 2 + ph * 2))); P.push(cx + Math.cos(a) * rr, 0, cz + Math.sin(a) * rr); } for (let k = 0; k < n; k++) I.push(b, b + 1 + (k + 1) % n, b + 1 + k); };
  disc(0, 0, 1, 18, 0.28); for (let k = 0; k < 6; k++) { const a = rnd() * 6.283, d = 1.25 + 1.1 * rnd(); disc(Math.cos(a) * d, Math.sin(a) * d, 0.1 + 0.2 * rnd(), 7, 0.15); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g; }

export function makeSplatView(group) {
  const mud = new THREE.Color(0.06, 0.042, 0.027), water = new THREE.Color(0.2, 0.175, 0.15);
  const dropMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0 }), drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), dropMat, NDROP);
  const stainMat = new THREE.MeshStandardMaterial({ color: mud, roughness: 0.3, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), stains = new THREE.InstancedMesh(blotGeo(), stainMat, NSTAIN);
  for (const m of [drops, stains]) { m.count = 0; m.frustumCulled = false; m.layers.set(1); m.castShadow = false; m.receiveShadow = false; group.add(m); } drops.name = 'mudDrops'; stains.name = 'mudStains';
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1); let rev = -1;
  return {
    sync(S) { if (!S) { drops.count = 0; stains.count = 0; return; }
      const D = S.drops; drops.count = D.length; for (let i = 0; i < D.length; i++) { const d = D[i], sp = Math.hypot(d.vx, d.vy, d.vz), st = 1 + Math.min(1.1, sp / 220) * (((i * 7) % 5) / 4); /* Mac 0246: evenly drawn-out drops read as rice; most are round gobs, some tails */ /* a flying drop is drawn out along its path */
        V.set(d.vx, d.vy, d.vz).multiplyScalar(1 / (sp || 1)); Q.setFromUnitVectors(Y, V); Sc.set(d.r * 0.85, d.r * st, d.r * 0.85); M.compose(V.set(d.x, d.y, d.z), Q, Sc); drops.setMatrixAt(i, M); drops.setColorAt(i, d.wet ? water : mud); }
      if (D.length) { drops.instanceMatrix.needsUpdate = true; if (drops.instanceColor) drops.instanceColor.needsUpdate = true; }
      if (S.rev !== rev) { rev = S.rev; const T = S.stains; stains.count = T.length; for (let i = 0; i < T.length; i++) { const [x, y, z, ax, r, rot, asp] = T[i]; Q.setFromAxisAngle(Y, rot);
          if (ax === 1 || ax === -1) { Q2.setFromAxisAngle(Z, ax > 0 ? -Math.PI / 2 : Math.PI / 2); Q.premultiply(Q2); } else if (ax === 2 || ax === -2) { Q2.setFromAxisAngle(X, ax > 0 ? Math.PI / 2 : -Math.PI / 2); Q.premultiply(Q2); }
          Sc.set(r * asp, 1, r / asp); M.compose(V.set(x + (ax === 1 ? 0.03 : ax === -1 ? -0.03 : 0), y + (ax === 0 ? 0.03 : 0), z + (ax === 2 ? 0.03 : ax === -2 ? -0.03 : 0)), Q, Sc); stains.setMatrixAt(i, M); }
        stains.instanceMatrix.needsUpdate = true; } },
    clear() { for (const m of [drops, stains]) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } } };
}
