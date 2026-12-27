// Draws a board and its ball from the same data the rules use. Geometry only: holes are real holes cut in the floor,
// so any number of holes, walls and sizes goes through the same light path with no special shader per board.
import * as THREE from 'three';
import { BOX } from '../core/board.js';
import { LOOK } from './look.js';
import { PIC, loadImage } from './assets.js';

const texCache = new Map();
async function tex(name, color) {
  if (!name) return null; const key = name + (color ? 'c' : ''); if (texCache.has(key)) return texCache.get(key);
  const t = new THREE.Texture(await loadImage(PIC[name])); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; texCache.set(key, t); return t;
}
async function material(name) {
  const L = LOOK[name] || LOOK.birch;
  return new THREE.MeshStandardMaterial({ color: L.color, roughness: L.rough, metalness: L.metal || 0, map: await tex(L.map, true), bumpMap: await tex(L.bump), bumpScale: L.bumpScale || 0, roughnessMap: await tex(L.roughMap) });
}
// box with picture coordinates in mm, so wood grain keeps one scale on every wall
function boxGeo(w, h, d, s = 1 / 60) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const long = w >= d ? p.getX(i) : p.getZ(i), short = w >= d ? p.getZ(i) : p.getX(i);
    if (ay > 0.5) uv.setXY(i, short * s, long * s); else if ((ax > 0.5) === (w >= d)) uv.setXY(i, short * s, p.getY(i) * s); else uv.setXY(i, p.getY(i) * s + 0.37, long * s); }
  return g;
}

export async function makeBoardView(scene, board) {
  const group = new THREE.Group(); scene.add(group);
  const { W, H } = board, T = BOX.wallT, floorMat = await material(board.floorName), wallMat = await material(board.walls[0].mat), ballMat = await material(board.ball.mat);
  ballMat.envMapIntensity = 1.6;
  // floor: a sheet with the holes cut out
  const shape = new THREE.Shape(); shape.moveTo(-W / 2 - T, -H / 2 - T); shape.lineTo(W / 2 + T, -H / 2 - T); shape.lineTo(W / 2 + T, H / 2 + T); shape.lineTo(-W / 2 - T, H / 2 + T); shape.closePath();
  for (const h of board.holes) { const p = new THREE.Path(), n = 64; for (let i = 0; i < n; i++) { const a = -i / n * Math.PI * 2, x = h.x + h.r * Math.cos(a), y = -h.z + h.r * Math.sin(a); if (i) p.lineTo(x, y); else p.moveTo(x, y); } p.closePath(); shape.holes.push(p); }
  const fg = new THREE.ShapeGeometry(shape, 48); fg.rotateX(-Math.PI / 2);
  { const p = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, 0.5 - p.getZ(i) / H); }
  const floor = new THREE.Mesh(fg, floorMat); floor.receiveShadow = true; floor.castShadow = true; floor.name = 'floor'; group.add(floor);
  // each hole: the plywood edge you see into, and a brass ring round the finish
  const ply = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8, side: THREE.BackSide }), dark = new THREE.MeshBasicMaterial({ color: 0x050302 });
  for (const h of board.holes) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, board.floorT, 64, 1, true), ply); sl.position.set(h.x, -board.floorT / 2, h.z); sl.receiveShadow = true; group.add(sl);
    if (h.end) { const ring = new THREE.Mesh(new THREE.RingGeometry(h.r, h.r + 1.1, 48), new THREE.MeshStandardMaterial({ color: 0xe0a83c, metalness: 1, roughness: 0.3, envMapIntensity: 2.2 })); ring.rotation.x = -Math.PI / 2; ring.position.set(h.x, 0.04, h.z); ring.receiveShadow = true; group.add(ring); }
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * T, H + 2 * T), dark); under.rotation.x = -Math.PI / 2; under.position.y = -board.depth; group.add(under);
  // walls: inner walls and the four box sides are the same thing
  for (const w of board.walls) { const m = new THREE.Mesh(boxGeo(w.x1 - w.x0, w.h, w.z1 - w.z0), wallMat); m.position.set((w.x0 + w.x1) / 2, w.h / 2, (w.z0 + w.z1) / 2); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  // ball
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), ballMat); ball.castShadow = true; ball.receiveShadow = true; group.add(ball);
  return { group,
    sync(run) { const b = run.ball; ball.scale.setScalar(b.r); ball.position.set(b.p.x, b.p.y, b.p.z); ball.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]); },
    clear() { scene.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const m of [floorMat, wallMat, ballMat, ply, dark]) m.dispose(); } };
}
