// The picture for the rides and the rally: the game's own world (the studio panel's night review, Dec 29: 'put it in the world').
// A birch track cut from one sheet, standing on a dark walnut table under the maze's dawn light (matter/weather.js), steam-bent
// birch rails with ruler marks, brass rings at the checkpoints, the bronze ball. Things that tell speed sit close to the eye:
// ticks every 10 mm on the rails, a seam across the floor every 250 mm, a burnt number every metre.
import * as THREE from 'three';
import { WEATHER, GROUND_LIGHT } from '../matter/weather.js';
import skyPic from '../assets/sky-dawn.jpg'; import birchCol from '../assets/birch-col.jpg'; import walnutCol from '../assets/walnut-col.jpg'; import bronzeCol from '../assets/bronze-col.jpg'; // the game's own pictures, only the four this road uses (view/assets.js would bring them all into the file)
const PIC = { birchCol, walnutCol, bronzeCol }, loadImage = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
import { addFx } from './fx.js';

const LOOK = { weather: 'dawn', el: 30, az: 50, rail: 13, railH: 12, drop: 46, seam: 250, haze: 0xd8c9bd };

export function makeWoodView(el, road) {
  const W = WEATHER[LOOK.weather], big = road.c > 2, S = road.S, N = S.length, st = big ? 8 : 4;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); el.appendChild(renderer.domElement);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = W.expo; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(LOOK.haze); scene.fog = new THREE.Fog(LOOK.haze, big ? 2600 : 1200, big ? 10000 : 5000);
  const camera = new THREE.PerspectiveCamera(70, 0.46, 2, 14000);
  const sky = new THREE.HemisphereLight(0xffffff, 0x000000, W.skyPower * 1.25); sky.color.setRGB(...W.skyCol); sky.groundColor.setRGB(...GROUND_LIGHT); scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, W.sunPower); sun.color.setRGB(...W.sun); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = W.soft; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.3; sun.shadow.intensity = 0.85; scene.add(sun, sun.target);
  const e = LOOK.el * Math.PI / 180, a = LOOK.az * Math.PI / 180, SUN = [-Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)];
  const wood = (url, rx, ry) => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rx) t.repeat.set(rx, ry); return t; };
  const rows = []; for (let i = 0; ; i = Math.min(N - 1, i + st)) { rows.push(i); if (i === N - 1) break; }
  const mesh = (P, U, I, mat, cast, recv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = !!cast; m.receiveShadow = !!recv; m.frustumCulled = false; scene.add(m); return m; };
  const T = LOOK.rail, Hh = LOOK.railH;
  // the floor: one birch sheet, the grain running one way across the whole track (the picture is laid by place, not by the road's line)
  { const P = [], U = [], I = []; rows.forEach((i, r) => { const s = S[i], rx = -s.hz, rz = s.hx, b = s.w / 2 + T; for (const sd of [-1, 1]) { const x = s.x + rx * b * sd, z = s.z + rz * b * sd; P.push(x, 0, z); U.push(x / 380, z / 760); } if (r) { const k = r * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    mesh(P, U, I, new THREE.MeshStandardMaterial({ map: wood(PIC.birchCol), roughness: 0.62, side: THREE.DoubleSide }), false, true); }
  // the rails: steam-bent birch, so the grain follows the bend. Each side is one strip: inner face, top, and the outer face down to the table (the sheet's edge)
  { const P = [], U = [], I = []; let n = 0;
    for (const sd of [-1, 1]) { const base = n; rows.forEach((i) => { const s = S[i], rx = -s.hz * sd, rz = s.hx * sd, ia = s.w / 2, ib = ia + T, u = i / 420;
        P.push(s.x + rx * ia, 0, s.z + rz * ia, s.x + rx * ia, Hh, s.z + rz * ia, s.x + rx * ia, Hh, s.z + rz * ia, s.x + rx * ib, Hh, s.z + rz * ib, s.x + rx * ib, Hh, s.z + rz * ib, s.x + rx * ib, -LOOK.drop, s.z + rz * ib); U.push(u, 0, u, 0.06, u, 0.06, u, 0.13, u, 0.13, u, 0.42); n += 6; });
      for (let r = 0; r < rows.length - 1; r++) for (const k of [0, 2, 4]) { const p = base + r * 6 + k, q = p + 1, c = p + 6, d = p + 7; if (sd < 0) I.push(p, q, c, q, d, c); else I.push(p, c, q, q, c, d); } }
    const t = wood(PIC.birchCol); t.rotation = Math.PI / 2; mesh(P, U, I, new THREE.MeshStandardMaterial({ map: t, color: 0xe2c193, roughness: 0.55, side: THREE.DoubleSide }), true, true);
    // end grain where the rails are sawn off, at both ends of the track
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const g = cv.getContext('2d'); g.fillStyle = '#b98f5c'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(90,58,28,.55)'; g.lineWidth = 1.5; for (let r = 5; r < 90; r += 5) { g.beginPath(); g.arc(20, 78, r, 0, 7); g.stroke(); } }
    const eg = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.7, side: THREE.DoubleSide }); eg.map.colorSpace = THREE.SRGBColorSpace;
    for (const i of [0, N - 1]) for (const sd of [-1, 1]) { const s = S[i], rx = -s.hz * sd, rz = s.hx * sd, ia = s.w / 2, ib = ia + T; mesh([s.x + rx * ia, 0, s.z + rz * ia, s.x + rx * ib, 0, s.z + rz * ib, s.x + rx * ib, Hh, s.z + rz * ib, s.x + rx * ia, Hh, s.z + rz * ia], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3], eg, false, true); } }
  // ruler marks on the rails (inner face and top): a tick every 10 mm, longer at 50, full at 100. The speed gauge beside the eye
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 32; const g = cv.getContext('2d'); g.fillStyle = 'rgba(52,30,12,.82)'; for (let k = 0; k < 10; k++) { const x = k * 51.2, full = k === 0, mid = k === 5; g.fillRect(x, 0, full ? 7 : 4, full ? 32 : mid ? 22 : 13); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; const P = [], U = [], I = []; let n = 0;
    for (const sd of [-1, 1]) for (const face of [0, 1]) { const base = n; rows.forEach((i) => { const s = S[i], rx = -s.hz * sd, rz = s.hx * sd, ia = s.w / 2, u = i / 100;
        if (face) { P.push(s.x + rx * (ia - 0.06), Hh - 0.3, s.z + rz * (ia - 0.06), s.x + rx * (ia - 0.06), Hh - 7, s.z + rz * (ia - 0.06)); } else { P.push(s.x + rx * (ia + 0.3), Hh + 0.06, s.z + rz * (ia + 0.3), s.x + rx * (ia + 7), Hh + 0.06, s.z + rz * (ia + 7)); } U.push(u, 1, u, 0); n += 2; });
      for (let r = 0; r < rows.length - 1; r++) { const p = base + r * 2; I.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } }
    mesh(P, U, I, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
  // on the floor: a seam every 250 mm, a burnt number every metre, the start line and the chequered finish
  { const P = [], U = [], I = [], quad = (i, half, len, u0, v0, u1, v1, y) => { const s = S[Math.max(0, Math.min(N - 1, i))], rx = -s.hz, rz = s.hx, k = P.length / 3; for (const [a, b, u, v] of [[-half, -len / 2, u0, v0], [half, -len / 2, u1, v0], [half, len / 2, u1, v1], [-half, len / 2, u0, v1]]) { P.push(s.x + rx * a + s.hx * b, y, s.z + rz * a + s.hz * b); U.push(u, v); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d'); g.fillStyle = 'rgba(60,34,14,.5)'; g.fillRect(0, 960, 64, 64); /* the seam's colour */ g.fillStyle = 'rgba(48,26,10,.9)'; g.fillRect(64, 960, 64, 64); /* the start line's */
    for (let k = 0; k < 8; k++) for (let j = 0; j < 2; j++) if ((k + j) & 1) { g.fillStyle = 'rgba(40,22,9,.92)'; g.fillRect(256 + k * 32, 960 + j * 32, 32, 32); } // the finish: burnt squares
    g.font = 'italic 900 92px "Avenir Next Condensed","Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(70,40,16,.6)'; const metres = Math.floor((road.length - 200) / 1000);
    for (let m = 1; m <= metres; m++) { const c = (m - 1) % 8, r = Math.floor((m - 1) / 8); g.fillText(String(m), c * 128 + 64, r * 128 + 68); }
    const uv = (x, y) => [x / 1024, 1 - y / 1024];
    for (let d = LOOK.seam; d < road.length - 60; d += LOOK.seam) if (d % 1000) quad(d, S[d].w / 2, 1.2, ...uv(8, 1016), ...uv(56, 968), 0.05);
    for (let m = 1; m <= metres; m++) { const c = (m - 1) % 8, r = Math.floor((m - 1) / 8), w = S[m * 1000].w; quad(m * 1000, w / 2, 1.8, ...uv(8, 1016), ...uv(56, 968), 0.05); quad(m * 1000 + Math.min(34, w * 0.25), Math.min(30, w * 0.2), Math.min(60, w * 0.4), ...uv(c * 128, r * 128 + 128), ...uv(c * 128 + 128, r * 128), 0.06); }
    quad(14, S[0].w / 2, 2.5, ...uv(72, 1016), ...uv(120, 968), 0.05); quad(N - 12, S[N - 12].w / 2, S[N - 12].w / 4, ...uv(256, 1024), ...uv(512, 960), 0.06);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; mesh(P, U, I, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
  // the table the track stands on: dark walnut, well below the road and in tiles (a sheet of two huge triangles just under the floor was drawn over it at some views, Dec 29)
  { const Wd = road.nx * road.c, Hd = road.nz * road.c, t = wood(PIC.walnutCol, (Wd + 14000) / 700, (Hd + 14000) / 700), far = new THREE.Mesh(new THREE.PlaneGeometry(Wd + 14000, Hd + 14000, 40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); far.material.color.setRGB(1.25, 1.22, 1.25); /* the walnut picture is near black under this light: lifted so the table reads as wood in shade, not a void */ far.position.set(road.x0 + Wd / 2, -LOOK.drop, road.z0 + Hd / 2); far.receiveShadow = true; scene.add(far); }
  // enamel paint that tells the line (the consultants' rank 9): an orange and cream kerb on the inside of each tight bend, green chevrons on the outer rail before and into it. No signs
  { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#e2571c'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#f1e4c6'; g.fillRect(128, 0, 128, 64); g.fillStyle = '#1f5a3c'; g.fillRect(0, 64, 256, 64); g.strokeStyle = '#f1e4c6'; g.lineWidth = 15; g.lineJoin = 'miter'; for (const x of [22, 150]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 30, 96); g.lineTo(x, 122); g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; const P = [], U = [], I = [];
    const strip = (i0, i1, f, per, v0, v1) => { const base = P.length / 3; let n = 0; for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i += st) { const [p, q] = f(S[i]); P.push(...p, ...q); U.push(i / per, v0, i / per, v1); n++; } for (let r = 0; r < n - 1; r++) { const p = base + r * 2; I.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } };
    for (let i = 1; i < N; ) { if (!(S[i].k > 0)) { i++; continue; } let j = i; while (j < N && S[j].k === S[i].k) j++; const r = 1 / S[i].k, q = S[Math.min(N - 1, i + 5)], sd = Math.sign(S[i].hx * q.hz - S[i].hz * q.hx) || 1;
      if (j - i > 40 && r <= 520) { const len = j - i;
        strip(i + Math.round(len * 0.12), j - Math.round(len * 0.12), (s) => { const rx = -s.hz * sd, rz = s.hx * sd, ia = s.w / 2; return [[s.x + rx * (ia - 0.4), 0.07, s.z + rz * (ia - 0.4)], [s.x + rx * (ia - 11), 0.07, s.z + rz * (ia - 11)]]; }, 56, 0.98, 0.52);
        strip(i - 380, i + Math.round(len * 0.45), (s) => { const rx = s.hz * sd, rz = -s.hx * sd, ia = s.w / 2 - 0.12; return [[s.x + rx * ia, Hh - 0.8, s.z + rz * ia], [s.x + rx * ia, 0.8, s.z + rz * ia]]; }, 48 * sd, 0.48, 0.02); }
      i = j; }
    if (I.length) mesh(P, U, I, new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), false, true); }
  // brass: a ring over the road at every checkpoint, two at the finish
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a04e, metalness: 1, roughness: 0.3 });
  { const ring = (i, tube) => { const s = S[i], R = s.w / 2 + T / 2, m = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 10, 40, Math.PI), brass); m.position.set(s.x, Hh - 1, s.z); m.rotation.y = Math.atan2(s.hx, s.hz); m.castShadow = true; scene.add(m);
      for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(tube * 1.7, tube * 1.9, 3, 16), brass); f.position.set(s.x - s.hz * R * sd, Hh + 1, s.z + s.hx * R * sd); f.castShadow = true; scene.add(f); } };
    road.cps.slice(1).forEach((i) => ring(i, big ? 3.2 : 2)); ring(N - 12, big ? 4.2 : 2.6); ring(N - 30, big ? 4.2 : 2.6); }
  // the ball: the game's cast bronze, with a darker band and patches of patina so its turning shows
  const bcv = document.createElement('canvas'); bcv.width = 512; bcv.height = 256; const btex = new THREE.CanvasTexture(bcv); btex.colorSpace = THREE.SRGBColorSpace; { const g = bcv.getContext('2d'); g.fillStyle = '#b98a45'; g.fillRect(0, 0, 512, 256); }
  const ballMat = new THREE.MeshStandardMaterial({ map: btex, metalness: 1, roughness: 0.34, envMapIntensity: 1.15 }), ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), ballMat); ball.castShadow = true; scene.add(ball);
  const v = { renderer, scene, camera, ball, px: 1 }; let glow = 0;
  v.ready = Promise.all([loadImage(PIC.bronzeCol), loadImage(skyPic)]).then(([bz, sk]) => {
    const g = bcv.getContext('2d'); g.drawImage(bz, 0, 0, 512, 256); g.fillStyle = 'rgba(58,36,14,.5)'; g.fillRect(0, 118, 512, 20); for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(28 + i * 57, i % 2 ? 62 : 196, 22, 15, i, 0, 7); g.fill(); } btex.needsUpdate = true;
    // the sky all round: the photo above the horizon, the haze the table fades into below it. The eye sees it; the bronze and the brass mirror it
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const q = c.getContext('2d'); q.drawImage(sk, 0, 0, 1024, 256); q.fillStyle = '#' + LOOK.haze.toString(16); q.fillRect(0, 250, 1024, 262); { const gr = q.createLinearGradient(0, 200, 0, 256); gr.addColorStop(0, 'rgba(216,201,189,0)'); gr.addColorStop(1, 'rgba(216,201,189,1)'); q.fillStyle = gr; q.fillRect(0, 200, 1024, 56); }
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; scene.background = tex;
    const m = c.cloneNode(); { const q2 = m.getContext('2d'); q2.drawImage(c, 0, 0); q2.fillStyle = '#6b4a2c'; q2.fillRect(0, 262, 1024, 250); } /* what the metal mirrors below the horizon: warm wood, not haze */ const mt = new THREE.CanvasTexture(m); mt.mapping = THREE.EquirectangularReflectionMapping; mt.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(mt).texture; pm.dispose(); mt.dispose(); ballMat.envMap = env; brass.envMap = env; ballMat.needsUpdate = brass.needsUpdate = true; });
  addFx(scene, v);
  // the best run's line, left faint on the road (the panel's 'ghost leaves its line'): where to be, without a word
  let trail = null; v.line = (pts) => { if (trail) { scene.remove(trail); trail.geometry.dispose(); trail = null; } if (!pts || pts.length < 8) return; const P = [], I = []; let n = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) { const x = pts[i], z = pts[i + 1], dx = pts[i + 2] - x, dz = pts[i + 3] - z, l = Math.hypot(dx, dz) || 1, rx = -dz / l * 0.9, rz = dx / l * 0.9; P.push(x + rx, 0.045, z + rz, x - rx, 0.045, z - rz); if (n) { const p = n * 2; I.push(p - 2, p - 1, p, p - 1, p + 1, p); } n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3a2412, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); trail.frustumCulled = false; scene.add(trail); };
  v.resize = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; v.px = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(v.px); renderer.setSize(w, h, false); camera.aspect = w / h; };
  v.frame = (run, eye) => { const b = run.ball; ball.position.set(b.p.x, b.p.y, b.p.z); ball.scale.setScalar(b.r); ball.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    { const hot = run.boostT > 0 ? Math.min(1, run.boostT * 3) : 0; glow += (hot - glow) * 0.2; ballMat.emissive.setRGB(0.9 * glow, 0.42 * glow, 0.08 * glow); } // under a dash the bronze heats toward gold
    camera.fov = eye.fov; camera.near = eye.pos[1] > 80 ? 12 : 2; camera.updateProjectionMatrix(); camera.position.set(eye.pos[0], eye.pos[1], eye.pos[2]); camera.up.set(eye.up[0], eye.up[1], eye.up[2]).normalize(); camera.lookAt(eye.look[0], eye.look[1], eye.look[2]);
    const R = big ? 420 : 240, s = sun.shadow.camera, cx = b.p.x + eye.hx * R * 0.6, cz = b.p.z + eye.hz * R * 0.6; if (s.right !== R) { s.left = -R; s.right = R; s.top = R; s.bottom = -R; s.near = 10; s.far = 2600; s.updateProjectionMatrix(); }
    sun.target.position.set(cx, 0, cz); sun.position.set(cx + SUN[0] * 1200, SUN[1] * 1200, cz + SUN[2] * 1200); renderer.render(scene, camera); };
  v.map = () => { const CELL = road.c, Wd = road.nx * CELL, Hd = road.nz * CELL, o = new THREE.OrthographicCamera(-Wd / 2, Wd / 2, Hd / 2, -Hd / 2, 1, 5000); o.position.set(road.x0 + Wd / 2, 2000, road.z0 + Hd / 2); o.up.set(0, 0, -1); o.lookAt(road.x0 + Wd / 2, 0, road.z0 + Hd / 2); const f = scene.fog; scene.fog = null; renderer.render(scene, o); scene.fog = f; };
  v.resize(); return v;
}
