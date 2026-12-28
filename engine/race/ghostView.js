// The ghost ball in the picture: a pale see-through bronze ball that does not cast a shadow and is not mirrored by the real
// ball (it lives on layer 1, which the stage's main camera is told to see and the ball's mirror camera is not).
import * as THREE from 'three';
export function makeGhostView(stage, r = 5.6) {
  const m = new THREE.MeshStandardMaterial({ color: 0xf2d9a0, roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.38, depthWrite: false, emissive: 0x3a2a10 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), m); ball.scale.setScalar(r); ball.castShadow = false; ball.receiveShadow = false; ball.layers.set(1); ball.renderOrder = 5; ball.visible = false;
  stage.camera.layers.enable(1); stage.scene.add(ball);
  return { ball, show(v) { ball.visible = v; }, set(q) { ball.position.set(q[0], q[1], q[2]); ball.quaternion.set(q[3], q[4], q[5], q[6]); }, size(r) { ball.scale.setScalar(r); } };
}
