// What stands on the mountain besides the ground (robert Jan 1: "we need smaller geometries and more dense so we have a sense of speed",
// "the upper landing is ugly, there could be a tiny wood house", "a map would be useful", "the ball feels too lost"):
//   the hut on the upper landing (lit window, smoke), the beacon at the lip (seen from everywhere: the way out), dowel stakes down the
//   edges of the three couloirs (red on the left, green on the right as you go down; the ball knocks them flat), pebbles and dry tufts
//   strewn round the ball (picture only: smaller than the ball, they pass under it), the snow the ball throws up, and the light of the
//   hole it fell through (what its mirror shows shrinking above it).
import * as THREE from 'three';
import { MT, BALL_R, HUT, EXIT, RL, COULOIRS, sampleAt, mountainSoft, exitPoint, islandR, ICE, ROCK } from './world.js';

const R = BALL_R, DEG = Math.PI / 180;
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export function makeExtras(scene, { birchTex, blobTex }) {
  const fixed = new THREE.Group(); scene.add(fixed); /* what stands on the mountain: drawn lower with it while the fall shows it from afar */
  const o = {}, gy = (dx, dz) => sampleAt(dx, dz, 2, o).y;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3();

  // ---- the hut: birch ply walls, a snow-laden pitched roof, a door, lit windows on every side, a chimney that smokes
  const hut = new THREE.Group(); let smoke = null;
  { const { w, l, h } = HUT, wood = new THREE.MeshStandardMaterial({ map: birchTex, color: 0xb98a5c, roughness: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.8 });
    const snowM = new THREE.MeshStandardMaterial({ color: 0xe9eef8, roughness: 0.85 }), glowM = new THREE.MeshBasicMaterial({ color: 0xffc46b, fog: false }); glowM.color.multiplyScalar(2.6);
    const box = (m, sx, sy, sz, x, y, z, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); b.rotation.z = rz; b.castShadow = true; b.receiveShadow = true; hut.add(b); return b; };
    const ww = w + 0.018, ll = l + 0.018, wh = h + 0.03; box(wood, ww, wh + 0.06, ll, 0, wh / 2 - 0.03, 0); /* the walls (sunk a little: the ground under them is not level) */
    const pitch = 34 * DEG, half = ww / 2 + 0.03, rl = half / Math.cos(pitch), rise = half * Math.tan(pitch);
    for (const sd of [-1, 1]) { box(dark, rl, 0.008, ll + 0.05, sd * half / 2, wh + rise / 2, 0, -sd * pitch); box(snowM, rl * 0.96, 0.022, ll + 0.04, sd * half / 2 + sd * 0.002, wh + rise / 2 + 0.014, 0, -sd * pitch); }
    for (const sd of [-1, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-ww / 2, wh, sd * ll / 2, ww / 2, wh, sd * ll / 2, 0, wh + rise * ww / (2 * half), sd * ll / 2]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.5, 1]), 2)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: birchTex, color: 0xb98a5c, roughness: 0.7, side: THREE.DoubleSide })); m.castShadow = true; hut.add(m); } /* the gables */
    const pane = (sx, sy, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), glowM); m.position.set(x, y, z); m.rotation.y = ry; hut.add(m); const fr = new THREE.Mesh(new THREE.PlaneGeometry(sx + 0.012, sy + 0.012), dark); fr.position.set(x * 0.999, y, z * 0.999); fr.rotation.y = ry; hut.add(fr); };
    pane(0.075, 0.065, -0.08, wh * 0.58, ll / 2 + 0.0015, 0); pane(0.075, 0.065, 0.08, wh * 0.58, -ll / 2 - 0.0015, Math.PI); pane(0.075, 0.065, ww / 2 + 0.0015, wh * 0.58, 0.04, Math.PI / 2); pane(0.075, 0.065, -ww / 2 - 0.0015, wh * 0.58, -0.04, -Math.PI / 2);
    { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.13), dark); d.position.set(0.075, 0.065, ll / 2 + 0.002); hut.add(d); } /* the door */
    box(dark, 0.03, 0.09, 0.03, -ww * 0.22, wh + rise * 0.75, ll * 0.18); /* the chimney */
    // the window light lying on the snow, on each lit side
    const gm = new THREE.MeshBasicMaterial({ map: blobTex, color: 0xff9a3c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const [x, z] of [[-0.08, ll / 2 + 0.2], [0.08, -ll / 2 - 0.2], [ww / 2 + 0.2, 0.04], [-ww / 2 - 0.2, -0.04]]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), gm); g.rotation.x = -Math.PI / 2; g.position.set(x, 0.012, z); hut.add(g); }
    const y = gy(HUT.dx, HUT.dz) - HUT.h; hut.position.set(MT.x + HUT.dx, y, MT.z + HUT.dz); hut.rotation.y = HUT.yaw; fixed.add(hut);
    // smoke: a few soft puffs that rise, drift down the wind and thin out
    const NS = 10, sp = new Float32Array(NS * 3), sa = new Float32Array(NS), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aA', new THREE.BufferAttribute(sa, 1));
    const sm = new THREE.Points(sg, puffMat(0.09, new THREE.Color(0.55, 0.58, 0.68), 0.28)); sm.frustumCulled = false; fixed.add(sm);
    const top = new THREE.Vector3(-ww * 0.22, wh + rise * 0.75 + 0.05, ll * 0.18).applyAxisAngle(Y, HUT.yaw).add(hut.position);
    smoke = { sp, sa, sg, NS, top, t: 0 }; }
  function puffMat(size, color, alpha) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uSize: { value: size }, uCol: { value: color }, uA: { value: alpha }, uPx: { value: 800 } },
    vertexShader: 'attribute float aA; varying float vA; uniform float uSize; uniform float uPx; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(uPx * 0.045, uSize * (0.6 + 0.8 * (1.0 - aA)) * uPx * projectionMatrix[1][1] / max(0.05, -mv.z) * 0.5); vA *= smoothstep(0.08, 0.3, -mv.z); }',
    fragmentShader: 'varying float vA; uniform vec3 uCol; uniform float uA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.2, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(uCol, a); }' }); }

  // ---- the beacon at the lip: a shaft of warm light standing up into the night, seen from the whole mountain (the way out)
  const beacon = new THREE.Group(); let beaconU = null;
  { const [ex, ez] = exitPoint(0.4), y = gy(ex - MT.x - Math.sin(EXIT.a) * 1.2, ez - MT.z + Math.cos(EXIT.a) * 1.2) - 1.5, H = 34;
    beaconU = { uT: { value: 0 } };
    const g = new THREE.CylinderGeometry(0.55, 0.16, H, 20, 1, true); g.translate(0, H / 2, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: beaconU,
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uT; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float a = rim * pow(1.0 - vY, 1.6) * (0.75 + 0.1 * sin(uT * 2.1 + vY * 9.0)); gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * a * 1.4, 1.0); }' }));
    m.frustumCulled = false; beacon.add(m);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: blobTex, color: 0xffa040, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 1.6; beacon.add(glow); /* the funnel's daylight welling up over the lip */
    beacon.position.set(ex, y, ez); fixed.add(beacon); }

  // ---- stakes: birch dowels down both edges of each couloir, every 70 cm; their tops painted (red on your left going down, green on
  // your right). They stand plumb, so they show which way is up on any slope; the ball knocks them flat and they come back up.
  const ST = []; let stakeWood = null, stakeTop = null;
  { for (let k = 0; k < 3; k++) for (let r = 3.6 + 0.23 * k; r < RL - 0.8; r += 0.7) for (const sd of [-1, 1]) { const a = EXIT.a + COULOIRS[k].da(r) + sd * 0.78 / r, dx = Math.sin(a) * r, dz = -Math.cos(a) * r; sampleAt(dx, dz, 2, o); if (o.edge) continue;
      ST.push({ x: MT.x + dx, z: MT.z + dz, y: o.y, side: sd, tilt: 0, tx: 1, tz: 0, hit: -9, h: R * (8.5 + 2 * hash(k * 31 + sd, Math.round(r * 10))) }); }
    const n = ST.length, gw = new THREE.CylinderGeometry(R * 0.3, R * 0.36, 1, 7); gw.translate(0, 0.5, 0); const gt = new THREE.CylinderGeometry(R * 0.34, R * 0.34, 0.22, 7); gt.translate(0, 0.89, 0);
    stakeWood = new THREE.InstancedMesh(gw, new THREE.MeshStandardMaterial({ color: 0xd9bd8f, roughness: 0.7 }), n); stakeTop = new THREE.InstancedMesh(gt, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.0 }), n);
    const cl = new THREE.Color(); ST.forEach((s, i) => { setStake(i); stakeTop.setColorAt(i, cl.setRGB(s.side < 0 ? 0.95 : 0.12, s.side < 0 ? 0.16 : 0.75, s.side < 0 ? 0.10 : 0.42, THREE.SRGBColorSpace)); });
    stakeWood.castShadow = true; stakeWood.frustumCulled = stakeTop.frustumCulled = false; stakeTop.instanceColor.needsUpdate = true; fixed.add(stakeWood, stakeTop); }
  function setStake(i) { const s = ST[i]; P.set(s.x, s.y - 0.03, s.z); AX.set(s.tz, 0, -s.tx); Q.setFromAxisAngle(AX, s.tilt * 1.42); S1.set(1, s.h + 0.03, 1); M4.compose(P, Q, S1); stakeWood.setMatrixAt(i, M4); stakeTop.setMatrixAt(i, M4); S1.set(1, 1, 1); }

  // ---- strewn round the ball: pebbles (12 cm cells) and dry tufts (30 cm cells), placed by the cell's own dice so they are the same
  // every ride. Made a few cells a frame into a spare set, swapped in when it is whole (the ball has moved on by then).
  const NPEB = 1400, NTUF = 520, RP = 2.4, RT = 6.0;
  const pebG = new THREE.IcosahedronGeometry(1, 0); pebG.scale(1, 0.55, 0.8);
  const tufG = (() => { const g = new THREE.BufferGeometry(), v = [], nB = 6; for (let b = 0; b < nB; b++) { const a = b / nB * Math.PI * 2 + 0.4 * Math.sin(b * 7.1), lean = 0.25 + 0.3 * ((b * 37) % 10) / 10, w = 0.045, cx = Math.cos(a), sz = Math.sin(a), hgt = 0.7 + 0.3 * ((b * 53) % 10) / 10;
      v.push(cx * 0.05 - sz * w, 0, sz * 0.05 + cx * w, cx * 0.05 + sz * w, 0, sz * 0.05 - cx * w, cx * (0.05 + lean), hgt, sz * (0.05 + lean)); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g; })();
  const pebM = new THREE.MeshStandardMaterial({ color: 0x4a443f, roughness: 0.9, flatShading: true }), tufM = new THREE.MeshStandardMaterial({ color: 0x8a6a36, roughness: 0.9, side: THREE.DoubleSide });
  const sets = [0, 1].map(() => { const p = new THREE.InstancedMesh(pebG, pebM, NPEB), t = new THREE.InstancedMesh(tufG, tufM, NTUF); p.count = t.count = 0; p.frustumCulled = t.frustumCulled = false; p.receiveShadow = true; p.visible = t.visible = false; scene.add(p, t); return { p, t, cx: 1e9, cz: 1e9 }; });
  let live = 0, job = null; const m0 = {};
  const ground = (x, z) => { mountainSoft(x, z, m0); return m0; }; /* the ground as the ball rides it, where its tile is made (never made here) */
  function startJob(cx, cz) { const s = sets[1 - live]; s.p.count = 0; s.t.count = 0; job = { s, cx, cz, kind: 0, j: Math.floor((cz - MT.z - RP) / 0.12), np: 0, nt: 0 }; }
  function stepJob(budget = 90) { const J = job, s = J.s; let n = 0;
    while (n < budget) {
      if (J.kind === 0) { const C = 0.12, j1 = Math.floor((J.cz - MT.z + RP) / C); if (J.j > j1) { J.kind = 1; J.j = Math.floor((J.cz - MT.z - RT) / 0.3); continue; }
        const i0 = Math.floor((J.cx - MT.x - RP) / C), i1 = Math.floor((J.cx - MT.x + RP) / C);
        for (let i = i0; i <= i1 && J.np < NPEB; i++) { const hsh = hash(i + 401, J.j - 977); if (hsh > 0.34) continue; const dx = (i + 0.15 + 0.7 * hash(i, J.j + 5)) * C, dz = (J.j + 0.15 + 0.7 * hash(i - 9, J.j)) * C, x = MT.x + dx, z = MT.z + dz;
          if (Math.hypot(x - J.cx, z - J.cz) > RP) continue; const q = Math.hypot(dx, dz); if (q < 1.4 || q > islandR(Math.atan2(dx, -dz)) - 0.1) continue; const g = ground(x, z); n++; if (g.soft || g.edge || g.mat === 4 || g.snow > 0.03) continue; /* no tile yet: no pebble (the next round has it) */ if (g.mat !== ROCK && hsh > 0.16) continue; /* thick on bare rock, a few on thin snow */
          const r = R * (0.16 + 0.42 * hash(i + 3, J.j + 3) ** 2); P.set(x, g.y + r * 0.12, z); Q.setFromAxisAngle(Y, hash(i, J.j) * 6.28); S1.set(r, r, r); M4.compose(P, Q, S1); s.p.setMatrixAt(J.np++, M4); }
        J.j++; }
      else { const C = 0.3, j1 = Math.floor((J.cz - MT.z + RT) / C); if (J.j > j1) { S1.set(1, 1, 1); s.p.count = J.np; s.t.count = J.nt; s.p.instanceMatrix.needsUpdate = true; s.t.instanceMatrix.needsUpdate = true; s.cx = J.cx; s.cz = J.cz; const old = sets[live]; old.p.visible = old.t.visible = false; s.p.visible = s.t.visible = true; live = 1 - live; job = null; return; }
        const i0 = Math.floor((J.cx - MT.x - RT) / C), i1 = Math.floor((J.cx - MT.x + RT) / C);
        for (let i = i0; i <= i1 && J.nt < NTUF; i++) { if (hash(i - 55, J.j + 83) > 0.3) continue; const dx = (i + 0.2 + 0.6 * hash(i + 7, J.j)) * C, dz = (J.j + 0.2 + 0.6 * hash(i, J.j - 7)) * C, x = MT.x + dx, z = MT.z + dz, far = Math.hypot(x - J.cx, z - J.cz);
          if (far > RT) continue; const q = Math.hypot(dx, dz); if (q < 1.6 || q > islandR(Math.atan2(dx, -dz)) - 0.15) continue; n++; let gyy, gm, gs; if (far < 1.1) { const g = ground(x, z); if (g.edge) continue; if (g.soft) g.y -= R * 0.5; gyy = g.y; gm = g.mat; gs = g.snow; } else { sampleAt(dx, dz, 2, o); if (o.edge) continue; gyy = o.y; gm = o.mat; gs = o.snow; } /* far ones from the coarse ground (no tile is made for a tuft) */
          if (gm === ICE || gm === 4 || gs > 0.045) continue; const hgt = R * (2.2 + 3.6 * hash(i + 11, J.j - 3)); P.set(x, gyy - R * 0.25, z); Q.setFromAxisAngle(Y, hash(i, J.j) * 6.28); S1.set(hgt, hgt, hgt); M4.compose(P, Q, S1); s.t.setMatrixAt(J.nt++, M4); }
        J.j++; } }
    S1.set(1, 1, 1); }

  // ---- the snow the ball throws up: a plume behind it that grows with speed, a burst when it digs or lands
  const NSP = 260, spP = new Float32Array(NSP * 3), spV = new Float32Array(NSP * 3), spA = new Float32Array(NSP), spL = new Float32Array(NSP), spG = new THREE.BufferGeometry(); let spI = 0, spAcc = 0;
  spG.setAttribute('position', new THREE.BufferAttribute(spP, 3)); spG.setAttribute('aA', new THREE.BufferAttribute(spA, 1));
  const spray = new THREE.Points(spG, puffMat(R * 1.15, new THREE.Color(0.80, 0.86, 1.0), 0.42)); spray.frustumCulled = false; scene.add(spray);
  function puff(p, vx, vy, vz, life) { const i = spI; spI = (spI + 1) % NSP; spP[i * 3] = p.x; spP[i * 3 + 1] = p.y; spP[i * 3 + 2] = p.z; spV[i * 3] = vx; spV[i * 3 + 1] = vy; spV[i * 3 + 2] = vz; spA[i] = 1; spL[i] = life; }
  let rs = 11; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);

  // ---- the hole's light, above the fall: the board's room seen up the shaft. Only the ball's mirror looks up at it: it shrinks to a star.
  const holeLight = new THREE.Group();
  { const core = new THREE.Mesh(new THREE.CircleGeometry(0.0189, 32), new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false, side: THREE.DoubleSide })); core.material.color.multiplyScalar(30); core.rotation.x = Math.PI / 2; holeLight.add(core);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: blobTex, color: 0xffc98a, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); halo.material.color.multiplyScalar(3); halo.rotation.x = Math.PI / 2; halo.position.y = -0.002; holeLight.add(halo);
    scene.add(holeLight); }

  let pxH = 800;
  function update(run, dt, t, opts) { // opts: { drop, onMountain, inFunnel, pixels }
    fixed.position.y = opts.drop; fixed.visible = !opts.inFunnel; pxH = opts.pixels; beaconU.uT.value = t;
    spray.material.uniforms.uPx.value = pxH; if (smoke) fixed.children.forEach((c) => { if (c.isPoints) c.material.uniforms.uPx.value = pxH; });
    const p = run.p, ride = opts.onMountain && run.landed;
    // smoke
    { const s = smoke; s.t += dt; for (let i = 0; i < s.NS; i++) { const ph = ((s.t * 0.22 + i / s.NS) % 1); s.sp[i * 3] = s.top.x + ph * ph * 0.22 + 0.012 * Math.sin(i * 9 + s.t); s.sp[i * 3 + 1] = s.top.y + ph * 0.34; s.sp[i * 3 + 2] = s.top.z + ph * ph * 0.1 + 0.012 * Math.cos(i * 5 + s.t * 0.7); s.sa[i] = Math.sin(Math.PI * Math.min(1, ph * 1.15)) * (1 - ph * 0.6); } s.sg.attributes.position.needsUpdate = true; s.sg.attributes.aA.needsUpdate = true; }
    // stakes: the ball knocks one flat the way it was going; it comes back up after two seconds
    if (ride) { let dirty = false; for (let i = 0; i < ST.length; i++) { const s = ST[i], dx = s.x - p.x, dz = s.z - p.z;
        if (s.tilt < 0.5 && Math.abs(dx) < R * 1.4 && Math.abs(dz) < R * 1.4 && dx * dx + dz * dz < R * R * 1.7 && p.y - s.y < s.h + R) { const sp = Math.hypot(run.v.x, run.v.z) || 1; s.tx = run.v.x / sp; s.tz = run.v.z / sp; s.hit = t; s.vt = 6 + 6 * Math.min(1, run.speed); evs.push({ kind: 'stake', x: s.x, z: s.z }); }
        if (s.hit > -5) { const age = t - s.hit; const want = age < 1.8 ? 1 : 0; const was = s.tilt; s.tilt += (want - s.tilt) * (1 - Math.exp(-dt * (want ? 18 : 3.5))); if (want === 0 && s.tilt < 0.003) { s.tilt = 0; s.hit = -9; } if (s.tilt !== was) { setStake(i); dirty = true; } } }
      if (dirty) { stakeWood.instanceMatrix.needsUpdate = true; stakeTop.instanceMatrix.needsUpdate = true; } }
    // pebbles and tufts follow the ball
    sets[0].p.visible = sets[0].t.visible = ride && live === 0 && sets[0].cx < 1e8; sets[1].p.visible = sets[1].t.visible = ride && live === 1 && sets[1].cx < 1e8;
    if (ride) { const s = sets[live], lead = 0.9, cx = p.x + run.v.x * lead, cz = p.z + run.v.z * lead; if (!job && Math.hypot(cx - s.cx, cz - s.cz) > 0.9) startJob(cx, cz); if (job) stepJob(opts.fast ? 400 : 90); }
    // spray
    const snowy = ride && run.onGround && (run.mat === 0 || run.mat === 3) && run.snow > 0.002;
    if (snowy && run.speed > 0.35) { spAcc += dt * (run.dig ? 160 : 28 + 40 * Math.min(1, run.speed / 1.5)) * Math.min(1, run.snow / 0.012 + 0.3); const sp = run.speed, ux = run.v.x / sp, uz = run.v.z / sp;
      while (spAcc >= 1) { spAcc -= 1; const side = (rnd() - 0.5) * 2, k = run.dig ? 0.55 : 0.28; P.set(p.x - ux * R * 0.7 - uz * side * R * 0.7, p.y - R * 0.75, p.z - uz * R * 0.7 + ux * side * R * 0.7);
        puff(P, run.v.x * (0.25 + 0.2 * rnd()) - uz * side * sp * k, sp * (0.22 + 0.45 * rnd()) * (run.dig ? 1.4 : 1), run.v.z * (0.25 + 0.2 * rnd()) + ux * side * sp * k, 0.45 + 0.35 * rnd()); } }
    for (let i = 0; i < NSP; i++) { if (spA[i] <= 0) continue; spA[i] -= dt / spL[i]; if (spA[i] <= 0) { spA[i] = 0; continue; } spV[i * 3 + 1] -= 2.2 * dt; const dr = Math.exp(-dt * 2.5); spV[i * 3] *= dr; spV[i * 3 + 2] *= dr; spP[i * 3] += spV[i * 3] * dt; spP[i * 3 + 1] += spV[i * 3 + 1] * dt; spP[i * 3 + 2] += spV[i * 3 + 2] * dt; }
    spG.attributes.position.needsUpdate = true; spG.attributes.aA.needsUpdate = true;
    const out = evs.slice(); evs.length = 0; return out;
  }
  const evs = [];
  function burst(p, n, speed) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, s = speed * (0.3 + 0.7 * rnd()); P.set(p.x + Math.cos(a) * R * 0.8, p.y - R * 0.6, p.z + Math.sin(a) * R * 0.8); puff(P, Math.cos(a) * s, s * (0.5 + rnd()), Math.sin(a) * s, 0.5 + 0.5 * rnd()); } }
  function enter(hole) { holeLight.position.set(hole.x, -0.004, hole.z); for (const s of sets) { s.cx = s.cz = 1e9; s.p.visible = s.t.visible = false; } job = null; for (let i = 0; i < ST.length; i++) { const s = ST[i]; if (s.tilt !== 0 || s.hit > -5) { s.tilt = 0; s.hit = -9; setStake(i); } } stakeWood.instanceMatrix.needsUpdate = true; stakeTop.instanceMatrix.needsUpdate = true; spA.fill(0); }
  return { update, burst, enter, fixed, hut, beacon, holeLight, stakes: ST, HUTPOS: hut.position };
}
