// The picture of the gravity run, in the maze's own wood (robert on the grey test, Dec 29: 'it's cool, ugly, the shadows don't
// compute to the end. do it in birch'). A birch track on birch dowels over the walnut table far below, the dawn light and sky of
// the game, the cast bronze ball. A side is drawn as the rules have it: a curl up to its angle, then a straight board if it has one.
import * as THREE from 'three';
import { GR } from './rules.js';
import { WEATHER, GROUND_LIGHT } from '../../matter/weather.js';
import skyPic from '../../assets/sky-dawn.jpg'; import birchCol from '../../assets/birch-col.jpg'; import walnutCol from '../../assets/walnut-col.jpg'; import bronzeCol from '../../assets/bronze-col.jpg'; // only the four pictures this page uses
import { addFx } from '../fx.js';
const LOOK = { weather: 'dawn', el: 46, az: 40, haze: 0xd8c9bd, plank: 250, grain: 320, shadow: 1700 };
const loadImage = (url) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; });

export function makeGView(el, track) { const S = track.S, N = S.length, G = GR, W = WEATHER[LOOK.weather];
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); el.appendChild(renderer.domElement); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = W.expo; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(LOOK.haze); scene.fog = new THREE.Fog(LOOK.haze, 3200, 12000);
  const camera = new THREE.PerspectiveCamera(80, 0.46, 3, 18000);
  const sky = new THREE.HemisphereLight(0xffffff, 0x000000, W.skyPower * 1.25); sky.color.setRGB(...W.skyCol); sky.groundColor.setRGB(...GROUND_LIGHT); scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, W.sunPower); sun.color.setRGB(...W.sun); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 2.5; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.6; sun.shadow.intensity = 0.9; scene.add(sun, sun.target);
  const e = LOOK.el * Math.PI / 180, a = LOOK.az * Math.PI / 180, SUN = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
  const wood = (url, rx, ry) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rx) t.repeat.set(rx, ry); return t; };
  /* a row of the track every 20 mm: the longest generated track (98 m) stays near 600 thousand triangles */ const st = 10, rows = []; for (let i = 0; ; i = Math.min(N - 1, i + st)) { rows.push(i); if (i === N - 1) break; }
  // the track: floor, a side at each edge (curl, then board), the rim on top, the outside skin. Planks 250 mm long show as a faint change of tone.
  { const P = [], C = [], U = [], I = [], A = 12, F = 6, TH = 7; let M = 0;
    rows.forEach((i, r) => { const s = S[i], tone = (Math.floor(i * G.ds / LOOK.plank) & 1) ? 0.93 : 1, prof = [];
      // one side, from its top down to the floor edge (rev: from the floor edge up): [u, v, kind, arclength from the floor edge]
      const side = (sg, lip, R, b, off, kind, rev) => { const pts = [], sl = Math.sin(lip), cl = Math.cos(lip), Ro = R + off; pts.push([sg * (G.W + Ro * sl + b * cl), R - Ro * cl + b * sl, kind, R * lip + b]); for (let j = 0; j <= A; j++) { const q = lip * (A - j) / A; pts.push([sg * (G.W + Math.sin(q) * Ro), R - Math.cos(q) * Ro, kind, R * q]); } if (rev) pts.reverse(); for (const p of pts) prof.push(p); };
      side(-1, s.wl, s.rl, s.bl, 0, 0, false); for (let j = 1; j < F; j++) prof.push([-G.W + 2 * G.W * j / F, 0, 0, -1]); side(1, s.wr, s.rr, s.br, 0, 0, true);
      side(1, s.wr, s.rr, s.br, TH, 2, false); side(-1, s.wl, s.rl, s.bl, TH, 2, true); prof.push(prof[0].slice()); M = prof.length;
      for (const [u, v, kind, arc] of prof) { P.push(s.x + s.N[0] * u + s.B[0] * v, s.y + s.N[1] * u + s.B[1] * v, s.z + s.N[2] * u + s.B[2] * v); const c = kind === 0 ? tone * (arc > 0 ? 0.94 : 1) : 0.62; C.push(c, c * 0.98, c * 0.95); U.push((arc < 0 ? u : Math.sign(u) * (G.W + arc)) / LOOK.grain + (kind ? 0.37 : 0), i * G.ds / LOOK.grain / 3); }
      if (r) for (let j = 0; j < M - 1; j++) { const p = (r - 1) * M + j, q = p + 1, c = p + M, d = c + 1; I.push(p, c, q, q, c, d); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wood(birchCol), vertexColors: true, roughness: 0.62, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
    // burnt into the floor: a dashed line down the middle and a thin line at each floor edge (what the lean moves the ball against)
    const LP = [], LI = []; let n = 0; const strip = (u, w, dash) => { let open = false; rows.forEach((i) => { const s = S[i], on = !dash || (Math.floor(i * G.ds / 60) & 1) === 0; if (!on) { open = false; return; } for (const du of [-w, w]) LP.push(s.x + s.N[0] * (u + du) + s.B[0] * 0.5, s.y + s.N[1] * (u + du) + s.B[1] * 0.5, s.z + s.N[2] * (u + du) + s.B[2] * 0.5); if (open) LI.push(n - 2, n, n - 1, n - 1, n, n + 1); n += 2; open = true; }); }; strip(0, 2.2, true); strip(-G.W, 1.1, false); strip(G.W, 1.1, false);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); lg.setIndex(LI); const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0x4a2f18, transparent: true, opacity: 0.78, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); lm.frustumCulled = false; scene.add(lm); }
  const floorY = track.low - 260;
  // birch dowels down to the table every 350 mm (none where a lower part of the track passes underneath), and the walnut table
  { const cell = 300, grid = new Map(); for (let i = 0; i < N; i += 40) { const k = Math.floor(S[i].x / cell) + ',' + Math.floor(S[i].z / cell); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    const over = (i) => { const s = S[i], cx = Math.floor(s.x / cell), cz = Math.floor(s.z / cell); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const j of grid.get((cx + p) + ',' + (cz + q)) || []) if (Math.abs(j - i) > 400 && S[j].y < s.y - 60 && Math.hypot(S[j].x - s.x, S[j].z - s.z) < G.W + G.Rw + 60) return true; return false; };
    const list = []; for (let i = 0; i < N; i += Math.round(350 / G.ds)) if (!over(i)) list.push(S[i]);
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), new THREE.MeshStandardMaterial({ map: wood(birchCol, 1, 6), roughness: 0.7, color: 0xd9c3a3 }), list.length), Mx = new THREE.Matrix4(); list.forEach((s, k) => { const top = s.y - 6, h = top - floorY; Mx.makeScale(12, h, 12); Mx.setPosition(s.x, floorY + h / 2, s.z); im.setMatrixAt(k, Mx); }); im.castShadow = true; im.frustumCulled = false; scene.add(im);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); } const Wd = x1 - x0 + 18000, Hd = z1 - z0 + 18000;
    const far = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd, 40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wood(walnutCol, Wd / 900, Hd / 900), roughness: 0.8 })); far.material.color.setRGB(1.25, 1.22, 1.25); far.position.set((x0 + x1) / 2, floorY, (z0 + z1) / 2); far.receiveShadow = true; scene.add(far); }
  // gates: a brass ring over the track; the finish: two
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 1 });
  { const ring = (i) => { const s = S[i], m = new THREE.Mesh(new THREE.TorusGeometry(G.W + G.Rw + 40, 4, 10, 64), brass), X = new THREE.Vector3(...s.N), Y = new THREE.Vector3(...s.B), Z = new THREE.Vector3(...s.T); m.matrixAutoUpdate = false; m.matrix.makeBasis(X, Y, Z).setPosition(s.x + s.B[0] * 130, s.y + s.B[1] * 130, s.z + s.B[2] * 130); m.castShadow = true; scene.add(m); }; track.gates.slice(1).forEach(ring); ring(track.end); ring(track.end - 30); }
  const bcv = document.createElement('canvas'); bcv.width = 512; bcv.height = 256; const btex = new THREE.CanvasTexture(bcv); btex.colorSpace = THREE.SRGBColorSpace; { const g = bcv.getContext('2d'); g.fillStyle = '#b98a45'; g.fillRect(0, 0, 512, 256); }
  const ballMat = new THREE.MeshStandardMaterial({ map: btex, metalness: 1, roughness: 0.36, envMapIntensity: 1.15 }), ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), ballMat); ball.castShadow = true; scene.add(ball);
  const v = { renderer, scene, camera, ball, px: 1 }; addFx(scene, v);
  v.ready = Promise.all([loadImage(bronzeCol), loadImage(skyPic)]).then(([bz, sk]) => {
    const g = bcv.getContext('2d'); g.drawImage(bz, 0, 0, 512, 256); g.globalAlpha = 0.3; g.fillStyle = '#3d2a12'; for (const [x, y, r] of [[70, 80, 26], [200, 190, 20], [330, 70, 30], [450, 170, 22], [260, 120, 12]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; btex.needsUpdate = true; // the cast bronze, with a few dark patches of age so its rolling shows
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const q = c.getContext('2d'); q.drawImage(sk, 0, 0, 1024, 256); q.fillStyle = '#' + LOOK.haze.toString(16); q.fillRect(0, 250, 1024, 262); { const gr = q.createLinearGradient(0, 200, 0, 256); gr.addColorStop(0, 'rgba(216,201,189,0)'); gr.addColorStop(1, 'rgba(216,201,189,1)'); q.fillStyle = gr; q.fillRect(0, 200, 1024, 56); }
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
    const m = c.cloneNode(); { const q2 = m.getContext('2d'); q2.drawImage(c, 0, 0); q2.fillStyle = '#8a6a44'; q2.fillRect(0, 262, 1024, 250); } const mt = new THREE.CanvasTexture(m); mt.mapping = THREE.EquirectangularReflectionMapping; mt.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(mt).texture; pm.dispose(); mt.dispose(); ballMat.envMap = env; brass.envMap = env; ballMat.needsUpdate = brass.needsUpdate = true; }).catch(() => {});
  v.resize = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; v.px = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(v.px); renderer.setSize(w, h, false); camera.aspect = w / h; v.aspect = w / h; };
  v.frame = (run, eye) => { const b = run.ball; ball.position.set(b.p.x, b.p.y, b.p.z); ball.scale.setScalar(b.r); ball.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    camera.fov = eye.fov; camera.updateProjectionMatrix(); camera.position.set(eye.pos[0], eye.pos[1], eye.pos[2]); camera.up.set(eye.up[0], eye.up[1], eye.up[2]).normalize(); camera.lookAt(eye.look[0], eye.look[1], eye.look[2]);
    // the shadows: one sheet that reaches from behind the eye to where the haze takes the track (robert: 'the shadows don't compute to the end'), moved in whole texels so it does not shimmer
    const R = LOOK.shadow, s = sun.shadow.camera; if (s.right !== R) { s.left = -R; s.right = R; s.top = R; s.bottom = -R; s.near = 10; s.far = 9000; s.updateProjectionMatrix(); } const q = R * 2 / 4096 * 8, cx = Math.round((b.p.x + eye.hx * R * 0.62) / q) * q, cy = Math.round(b.p.y / q) * q, cz = Math.round((b.p.z + eye.hz * R * 0.62) / q) * q;
    sun.target.position.set(cx, cy, cz); sun.position.set(cx + SUN[0] * 4000, cy + SUN[1] * 4000, cz + SUN[2] * 4000); renderer.render(scene, camera); };
  // leaving this track for another: give the pictures, the meshes and the drawing surface back
  v.dispose = () => { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of ['map', 'envMap']) if (m[k] && m[k].dispose) m[k].dispose(); m.dispose(); } }); if (scene.background && scene.background.dispose) scene.background.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} renderer.domElement.remove(); };
  v.resize(); return v; }
