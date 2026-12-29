// Things both pictures share: puffs (smoke at the start line, sparks in a drift: soft round sprites that rise and fade) and the ghost ball.
import * as THREE from 'three';
export function addFx(scene, v) {
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; { const g = pc.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const ptex = new THREE.CanvasTexture(pc), puffs = []; for (let i = 0; i < 72; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); sp.visible = false; scene.add(sp); puffs.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, grow: 0 }); } let pn = 0;
  const ghost = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false })); ghost.visible = false; scene.add(ghost);
  v.puff = (x, y, z, col, size, life, vx = 0, vy = 0, vz = 0, grow = 1) => { const p = puffs[pn++ % puffs.length]; p.sp.position.set(x, y, z); p.sp.material.color.setHex(col); p.life = p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.size = size; p.grow = grow; p.sp.visible = true; };
  v.ghost = (x, z, r) => { ghost.visible = x != null; if (x != null) { ghost.position.set(x, r, z); ghost.scale.setScalar(r); } };
  v.tick = (dt) => { for (const p of puffs) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.sp.visible = false; continue; } const k = p.life / p.max; p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt; p.sp.material.opacity = 0.4 * k; p.sp.scale.setScalar(p.size * (1 + p.grow * (1 - k))); } };
}
