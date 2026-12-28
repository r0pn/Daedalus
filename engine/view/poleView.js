// The finish on snow: a few ski poles planted round the hole (robert Dec 28: 'instead of the orange rim in snow, we could
// have a few ski batons planted in snow around the final hole'). Picture only: the ball is not slowed by them. A pole the
// ball rolls into is pushed over away from the ball and stays lying in the snow until the next try.
import * as THREE from 'three';

const LEN = 18, LEAN = 0.6, COUNT = 5; /* mm; planted leaning out, so they read as poles from straight above */

export function makePoleView(group, board, hole, top) {
  const alu = new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.9, roughness: 0.35 }), red = new THREE.MeshStandardMaterial({ color: 0xb8231c, roughness: 0.55 }), black = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.7 });
  const geo = [new THREE.CylinderGeometry(0.3, 0.2, LEN, 10), new THREE.CylinderGeometry(0.46, 0.4, 3, 10), new THREE.CylinderGeometry(0.85, 0.85, 0.16, 20), new THREE.CylinderGeometry(0.34, 0.3, 6, 10)];
  const inWall = (x, z) => Math.abs(x) > board.W / 2 - 1.5 || Math.abs(z) > board.H / 2 - 1.5 || board.walls.some((w) => x > w.x0 - 1.5 && x < w.x1 + 1.5 && z > w.z0 - 1.5 && z < w.z1 + 1.5);
  const poles = [], root = new THREE.Group(); group.add(root);
  for (let k = 0; k < COUNT; k++) { const an = (k + 0.37) / COUNT * Math.PI * 2, x = hole.x + Math.cos(an) * (hole.r + 4.2), z = hole.z + Math.sin(an) * (hole.r + 4.2); if (inWall(x, z) || board.holes.some((h) => h !== hole && Math.hypot(x - h.x, z - h.z) < h.r + 1.5)) continue;
    const g = new THREE.Group(), part = (i, mat, y) => { const m = new THREE.Mesh(geo[i], mat); m.position.y = y; m.castShadow = true; g.add(m); };
    part(0, alu, LEN / 2 - 2); part(1, black, LEN - 3); part(2, black, 0.9); part(3, red, LEN - 8); /* shaft with its tip 2 mm down in the snow, grip, basket, a red band under the grip */
    g.position.set(x, top(x, z), z); g.rotation.order = 'YXZ'; root.add(g);
    poles.push({ g, x, z, out: an, dir: an + (k % 2 ? 0.5 : -0.4), lean: LEAN * (0.8 + 0.1 * k % 0.4), to: 0, v: 0 }); }
  const pose = (p) => { p.g.rotation.y = Math.PI / 2 - p.dir; p.g.rotation.x = p.lean; }; /* leaning toward dir (an angle in the x,z plane) */
  for (const p of poles) { p.to = p.lean; pose(p); }
  const touch = (p, ball) => { const sl = Math.sin(p.lean), ax = sl * Math.cos(p.dir), ay = Math.cos(p.lean), az = sl * Math.sin(p.dir), dx = ball.p.x - p.x, dy = ball.p.y - p.g.position.y, dz = ball.p.z - p.z, t = Math.max(0, Math.min(LEN - 2, dx * ax + dy * ay + dz * az)); return Math.hypot(dx - ax * t, dy - ay * t, dz - az * t) < ball.r + 0.3; }; /* the ball meets the leaning shaft anywhere along it, not only its foot */
  return {
    count: poles.length,
    sync(ball, dt) { for (const p of poles) {
      if (p.to < 1.3 && ball && !ball.hole && touch(p, ball)) { p.to = 1.45; p.dir = Math.atan2(p.z - ball.p.z, p.x - ball.p.x) + 0.3 * Math.sin(p.x * 7.1); p.v = 6; } /* pushed over, away from the ball */
      if (Math.abs(p.to - p.lean) > 1e-3 || Math.abs(p.v) > 1e-3) { p.v += ((p.to - p.lean) * 260 - p.v * 22) * dt; p.lean = Math.min(1.5, p.lean + p.v * dt); p.g.position.y = top(p.x, p.z) + 0.3 * Math.max(0, p.lean - 0.9); pose(p); } } },
    clear() { group.remove(root); geo.forEach((g) => g.dispose()); alu.dispose(); red.dispose(); black.dispose(); } };
}
