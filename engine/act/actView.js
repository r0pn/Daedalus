// The picture of the act slot: plugged holes (a birch dowel glued flush), gates in their slots, size tokens, and the
// knock (the whole box gives a small jolt). It reads only the act state from act/acts.js; it decides nothing.
// The plug and the gate are made of the board's own materials, so they take the same light as the floor and the walls.
import * as THREE from 'three';
import { TELL } from './acts.js';

function woodBox(w, h, d, s = 1 / 60) { // a box with picture coordinates in mm, so the gate's grain has the walls' scale
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ay = Math.abs(n.getY(i)), ax = Math.abs(n.getX(i)), long = w >= d ? p.getX(i) : p.getZ(i), short = w >= d ? p.getZ(i) : p.getX(i);
    if (ay > 0.5) uv.setXY(i, short * s, long * s); else if ((ax > 0.5) === (w >= d)) uv.setXY(i, short * s, p.getY(i) * s); else uv.setXY(i, p.getY(i) * s + 0.37, long * s); }
  return g;
}

export function makeActView(view, run, acts) {
  const board = run.board, root = view.group, G = new THREE.Group(); root.add(G);
  const floor = root.getObjectByName('floor'), floorMat = floor.material, ray = !floor.receiveShadow;
  let wallMat = null; root.traverse((o) => { if (!wallMat && o.isMesh && o !== floor && o.material !== floorMat && o.material.side === THREE.FrontSide && !o.material.transparent && (o.geometry.type === 'BoxGeometry' || o.geometry.type === 'ExtrudeGeometry') && o.position.y > 0) wallMat = o.material; });
  const glue = new THREE.MeshBasicMaterial({ color: 0x2a190c, transparent: true, opacity: 0.42, depthWrite: false });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x150c06, transparent: true, opacity: 0.6, depthWrite: false });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8a04a, metalness: 1, roughness: 0.3 }), shim = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.25, depthWrite: false });
  const dull = new THREE.MeshStandardMaterial({ color: 0x6f8a6a, metalness: 0.5, roughness: 0.5, emissive: 0x1d2a1a }), bright = new THREE.MeshStandardMaterial({ color: 0xf0c070, metalness: 0.6, roughness: 0.25, emissive: 0x5a3810 }); /* green-tarnished and small = shrink, warm and big = grow; both glow a little so a token never reads as a hole */
  const { W, H } = board, made = [];

  for (const a of acts.list) {
    if (a.kind === 'open' && a.hole) { // the dowel: the floor's own wood, glued flush, a faint glue line round it
      const h = { x: a.hole.x, z: a.hole.z, r: a.r0 }, g = new THREE.Group(), top = new THREE.CircleGeometry(h.r + 0.05, 64); top.rotateX(-Math.PI / 2); top.translate(h.x, 0, h.z);
      { const p = top.attributes.position, uv = top.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, 0.5 - p.getZ(i) / H); } top.translate(-h.x, 0, -h.z);
      const disc = new THREE.Mesh(top, floorMat); disc.receiveShadow = !ray; disc.position.y = 0.015; g.add(disc);
      const side = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, board.floorT, 48, 1, true), wallMat || floorMat); side.position.y = -board.floorT / 2; g.add(side);
      const ring = new THREE.Mesh(new THREE.RingGeometry(h.r - 0.18, h.r + 0.12, 64).rotateX(-Math.PI / 2), glue); ring.position.y = 0.03; g.add(ring);
      g.position.set(h.x, 0, h.z); G.add(g); made.push({ a, g, draw(dt) { const ph = a.phase;
        if (ph === 'wait') { g.visible = true; g.position.set(h.x, 0, h.z); g.rotation.set(0, 0, 0); }
        else if (ph === 'tell') { const s = Math.sin(a.t * 70) * 0.22; g.position.set(h.x + s, 0.12 + 0.1 * Math.abs(Math.sin(a.t * 41)), h.z); } // the loose dowel knocks and rattles
        else { const t = a.t; g.position.set(h.x, -t * t * 4900, h.z); g.rotation.x = t * 3; g.visible = t < 0.15; } } }); // and drops into the dark (falling like anything falls)
    }
    const gate = (w, up0) => { // a gate is a wall in a slot cut across the floor: the slot shows where something can rise
      const hh = board.wallH - 1.5, g = new THREE.Mesh(woodBox(w.x1 - w.x0, hh, w.z1 - w.z0), wallMat || floorMat); g.castShadow = !ray; g.receiveShadow = !!ray; G.add(g);
      const sm = slotMat.clone(), slot = new THREE.Mesh(new THREE.PlaneGeometry(w.x1 - w.x0 + 0.4, w.z1 - w.z0 + 0.4).rotateX(-Math.PI / 2), sm); made.push({ draw() {}, mat: sm }); slot.position.set((w.x0 + w.x1) / 2, 0.025, (w.z0 + w.z1) / 2); G.add(slot);
      return (k, tell) => { g.position.set((w.x0 + w.x1) / 2, hh / 2 - (1 - k) * (hh + 0.3), (w.z0 + w.z1) / 2); g.visible = k > 0.001; sm.opacity = tell ? 0.6 + 0.35 * Math.abs(Math.sin(tell * 18)) : 0.6; sm.color.setHex(tell ? 0x000000 : 0x150c06); }; // while the knock runs the slot throbs darker: that is where it will come up
    };
    if (a.kind === 'gate') { const set = gate(a.wall); made.push({ a, draw() { set(a.k, a.phase === 'tell' ? a.t + 0.01 : 0); } }); }
    if (a.kind === 'learn') { const sets = a.walls.map((w) => gate(w)); made.push({ a, draw() { sets.forEach((set, j) => set(j === a.shut && a.phase !== 'wait' && a.phase !== 'tell' ? a.k : 0, j === a.shut && a.phase === 'tell' ? a.t + 0.01 : 0)); } }); }
    if (a.kind === 'size') { // a token stands in a brass ring: a little ball shows the size it gives (dull and small = shrink, bright and big = grow)
      const t = a.tok, g = new THREE.Group(), shrink = t.r < acts.R0, r = shrink ? 0.9 : 2.3;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 3.0, 48).rotateX(-Math.PI / 2), brass); ring.position.y = 0.05; g.add(ring);
      const glow = new THREE.Mesh(new THREE.RingGeometry(3.0, 4.6, 48).rotateX(-Math.PI / 2), shim); glow.position.y = 0.06; g.add(glow);
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), shrink ? dull : bright); b.castShadow = true; g.add(b);
      g.position.set(t.x, 0, t.z); G.add(g); let clock = 0; made.push({ a, draw(dt) { clock += dt; g.visible = a.phase === 'wait'; b.position.y = r + 0.6 + 0.35 * Math.sin(clock * 2 + t.x); b.rotation.y = clock * 0.8; shim.opacity = 0.16 + 0.12 * Math.sin(clock * 5); } });
    }
  }

  let jolt = 0; // the knock: the whole box gives a small jolt, strongest at the knock, gone by the act
  return {
    sync(dt, events) { for (const e of events) if (e.kind === 'knock') jolt = TELL; else if (e.kind === 'act') jolt = Math.max(jolt, 0.25);
      jolt = Math.max(0, jolt - dt); const j = jolt / TELL; root.position.x = Math.sin(jolt * 95) * 0.16 * j * j; root.position.z = Math.cos(jolt * 77) * 0.1 * j * j;
      for (const m of made) m.draw(dt); },
    clear() { root.remove(G); root.position.set(0, 0, 0); G.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const m of [glue, slotMat, brass, shim, dull, bright, ...made.filter((x) => x.mat).map((x) => x.mat)]) m.dispose(); },
  };
}
