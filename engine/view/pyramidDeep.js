// The part of the pyramid that is not built yet: layers 11 to 33 as blank blocks in the fog, under the ten that can be played (robert Jan 2:
// 'i want to see the full pyramid'). Counts from the 33-layer plan: layer n has n - 3 boards. Nothing here can be picked up. One draw for all
// the blocks; a wider gap after layers 12 and 24 marks the three chapters they would open in.
import * as THREE from 'three';
export function makeDeep(scene, slots, geo) {
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), slots.length), M = new THREE.Matrix4(), near = new THREE.Color('#4a3424'), far = new THREE.Color('#2a1d15'), c = new THREE.Color();
  slots.forEach((s, i) => { m.setMatrixAt(i, M.makeTranslation(s.x, s.y, s.z)); m.setColorAt(i, c.copy(near).lerp(far, (s.n - 10) / 23)); }); m.frustumCulled = false; scene.add(m); return m;
}
