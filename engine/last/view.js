// The last level's picture. The board, the ball and the light are the engine's own (view/boardView.js, view/stage.js);
// this file adds only what the level adds: the sand pile, the streams falling from the ceiling, and the planks of failed walls.
import * as THREE from 'three';
import { makeBoardView } from '../view/boardView.js';
import { PIC, loadImage } from '../view/assets.js';
import { LOOK } from '../view/look.js';
import { FLOORS } from './maze.js';

export async function makeLastView(stage) {
  const scene = stage.scene, sandImg = await loadImage(PIC.sandCol), sandTex = new THREE.Texture(sandImg); sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping; sandTex.colorSpace = THREE.SRGBColorSpace; sandTex.anisotropy = 4; sandTex.needsUpdate = true;
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: LOOK.sand.rough, metalness: 0, side: THREE.DoubleSide });
  sandMat.onBeforeCompile = (sh) => {            // bare cells are cut away; the pile's own slope shades it a little (steep faces are darker, like raked light)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOn; varying float vOn; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = aOn; vY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn; varying float vY;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vOn < 0.5) discard; diffuseColor.rgb *= mix(0.96, 1.08, clamp(vY / 9., 0., 1.));'); };
  const streak = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 32, 128); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${220 + rnd() * 35 | 0},${190 + rnd() * 40 | 0},${130 + rnd() * 40 | 0},${0.25 + rnd() * 0.6})`; g.fillRect(rnd() * 32, rnd() * 128, 1 + rnd() * 2, 6 + rnd() * 22); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const woodTex = new THREE.Texture(await loadImage(PIC.birchCol)); woodTex.colorSpace = THREE.SRGBColorSpace; woodTex.needsUpdate = true;
  const plankMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xf3e3c8, roughness: 0.6 }), streamGeo = new THREE.CylinderGeometry(0.3, 0.75, 1, 10, 1, true); streamGeo.translate(0, 0.5, 0);
  let cur = null;                                // what is on screen now: { f, bv, sandMesh, ... }

  async function show(G) {
    if (cur) clear(); const F = G.floors[G.f], board = F.board, sand = F.sand, bv = await makeBoardView(scene, board);
    // which mesh is which wall (to take a failed one out of the picture); the painted ring only marks the real way out
    const wallMesh = new Map(); for (const w of board.walls) if (w.weak) { const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2; for (const m of bv.group.children) if (m.isMesh && Math.abs(m.position.x - cx) < 0.01 && Math.abs(m.position.z - cz) < 0.01 && m.position.y > 0) wallMesh.set(w, m); }
    for (const m of bv.group.children) if (m.isMesh && m.position.y > 0 && m.geometry.type !== 'SphereGeometry' && m.geometry.type !== 'RingGeometry') { m.castShadow = true; m.receiveShadow = false; }   // the walls shade the sand (they take no shadow themselves)
    if (G.f < FLOORS - 1) for (const m of bv.group.children) if (m.geometry && m.geometry.type === 'RingGeometry') m.visible = false;
    const { NX, NZ, h, W, H } = sand, geo = new THREE.BufferGeometry(), pos = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2), on = new Float32Array(NX * NZ), idx = new Uint32Array((NX - 1) * (NZ - 1) * 6);
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { pos[k * 3] = (i + 0.5) * h - W / 2; pos[k * 3 + 2] = (j + 0.5) * h - H / 2; uv[k * 2] = pos[k * 3] / LOOK.sand.tile; uv[k * 2 + 1] = pos[k * 3 + 2] / LOOK.sand.tile; nor[k * 3 + 1] = 1; }
    for (let j = 0, k = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; idx[k++] = a; idx[k++] = a + NX; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = a + NX; idx[k++] = a + NX + 1; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aOn', new THREE.BufferAttribute(on, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const sandMesh = new THREE.Mesh(geo, sandMat); sandMesh.frustumCulled = false; sandMesh.receiveShadow = true; sandMesh.layers.set(1); stage.camera.layers.enable(1);   // the pile takes shadows but casts none and stays out of the ball's mirror picture: both cost a full extra pass of it (Mac check of 0223)
    bv.group.add(sandMesh);
    cur = { f: G.f, bv, sand, sandMesh, pos, nor, on, top: new Float32Array(NX * NZ), has: new Uint8Array(NX * NZ), version: -1, streams: [], planks: new Map(), wallMesh, board };
  }
  function clear() { cur.bv.clear(); cur.sandMesh.geometry.dispose(); for (const s of cur.streams) s.material.dispose(); cur = null; }

  function sandSync() {
    const { sand, pos, nor, on, top, has } = cur, { NX, NZ, S, B, X, h } = sand; if (sand.version === cur.version || (cur.skip ^= 1)) return; cur.version = sand.version; const bx = sand.box, j0 = Math.max(0, bx[1] - 3), j1 = Math.min(NZ - 1, bx[3] + 3); if (bx[2] < 0) return;   // 30 times a second, and only the rows the sand has reached
    for (let q = j0 * NX; q < (j1 + 1) * NX; q++) { const s = S[q]; const wet = s > 0.02; on[q] = X[q] && !wet ? 0 : 1; top[q] = wet ? B[q] + s : X[q] ? -30 : B[q] > 0 ? -1 : -0.3; has[q] = wet ? 1 : 0; }   // bare floor cells lie just under the wood, so the pile's edge is where its slope meets the floor
    // a bare wall cell next to sand takes the sand's height, so the pile runs cleanly into the wood instead of climbing its face
    for (let j = Math.max(1, j0); j <= Math.min(NZ - 2, j1); j++) for (let i = 1; i < NX - 1; i++) { const q = j * NX + i; if (has[q] || B[q] <= 0) continue; let sum = 0, n = 0; for (const p of [q - 1, q + 1, q - NX, q + NX]) if (has[p] && B[p] <= 0) { sum += S[p]; n++; } if (n) top[q] = sum / n; }
    for (let j = j0, q = j0 * NX; j <= j1; j++) for (let i = 0; i < NX; i++, q++) { pos[q * 3 + 1] = top[q]; if (!has[q]) continue; const l = i > 0 && top[q - 1] > -2 ? top[q - 1] : top[q], r = i < NX - 1 && top[q + 1] > -2 ? top[q + 1] : top[q], u = j > 0 && top[q - NX] > -2 ? top[q - NX] : top[q], d = j < NZ - 1 && top[q + NX] > -2 ? top[q + NX] : top[q];
      const nx = (l - r) / (2 * h), nz = (u - d) / (2 * h), m = 1 / Math.hypot(nx, 1, nz); nor[q * 3] = nx * m; nor[q * 3 + 1] = m; nor[q * 3 + 2] = nz * m; }
    const g = cur.sandMesh.geometry; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.aOn.needsUpdate = true;
  }

  // dt for the moving pictures only; the rules own the time
  function sync(G, dt) {
    if (!cur) return; const F = G.floors[cur.f], run = F.run; cur.bv.sync(run); sandSync();
    // streams: one for each crack that is pouring, one under each hole of the floor above that is swallowing sand
    const want = []; for (const p of F.sand.pours) if (p.t < p.dur) want.push([p.x, p.z, Math.min(1, p.t / 0.5) * Math.min(1, (p.dur - p.t) / 0.4)]);
    if (cur.f > 0) for (const o of G.floors[cur.f - 1].board.holes) if (o.pour) want.push([o.x, o.z, 1.2]);
    while (cur.streams.length < want.length) { const t = streak.clone(); t.needsUpdate = true; const m = new THREE.Mesh(streamGeo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 4; cur.bv.group.add(m); cur.streams.push(m); }
    cur.streams.forEach((m, i) => { const w = want[i]; m.visible = !!w; if (!w) return; const y = F.sand.depthAt(w[0], w[1]); m.position.set(w[0], y, w[1]); m.scale.set(w[2], 18, w[2]); m.material.map.offset.y += dt * 2.4; m.material.map.repeat.set(1, 3); m.material.opacity = 0.6; });
    // failed walls: the standing wall goes, its planks tip over and slide
    for (const [w, m] of cur.wallMesh) if (w.gone && m.visible) { m.visible = false; const L = scene.userData.light; if (L && L.on !== false) L.level(cur.board, 12, 6.4); }
    for (const p of F.pieces) { let m = cur.planks.get(p); if (!m) { m = new THREE.Mesh(new THREE.BoxGeometry(p.hl * 2, p.th, p.hw * 2), plankMat); m.castShadow = true; m.receiveShadow = true; cur.bv.group.add(m); cur.planks.set(p, m); }
      const lift = F.sand.depthAt(p.x, p.z) * 0.6, k = 1 - p.tip, e = k * k;       // it starts on edge and falls flat
      m.position.set(p.x - (p.alongX ? 0 : p.dir * p.hw * e), p.th / 2 + lift + p.hw * e, p.z - (p.alongX ? p.dir * p.hw * e : 0)); m.rotation.set(0, -p.a, 0); m.rotateX(-p.dir * (Math.PI / 2) * e * (p.alongX ? 1 : 1)); }
  }
  return { show, sync, get floor() { return cur ? cur.f : -1; } };
}
