// The picture: plain grey. A floor that shows where the road is, grey walls, a ball whose turning shows, one soft sun.
import * as THREE from 'three';
import { addFx } from './fx.js';
import { makeWoodView } from './woodView.js';


export function makeView(el, road) {
  if (road.smooth && !new URLSearchParams(location.search).has('grey')) return makeWoodView(el, road); // the rides and the rally stand in the game's own world; the corridor and hole roads stay the grey lab (?grey shows the old plain picture)
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); el.appendChild(renderer.domElement);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), SKY = 0xb9bdc3; scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, road.c > 2 ? 2500 : 900, road.c > 2 ? 9000 : 4200);
  const camera = new THREE.PerspectiveCamera(70, 0.46, 2, 12000);
  scene.add(new THREE.HemisphereLight(0xe8ecf2, 0x55585c, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.3; scene.add(sun, sun.target);
  // the floor: one sheet with the road painted on it at 4 mm (road light with a faint 25 mm check so speed shows; off the road dark)
  { const CELL = road.c, f = CELL > 2 ? 1 : 2, CH = CELL > 2 ? 120 : 24, tw = Math.ceil(road.nx / f), th = Math.ceil(road.nz / f), px = new Uint8Array(tw * th * 4);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const g = road.grid[Math.min(road.nz - 1, j * f) * road.nx + Math.min(road.nx - 1, i * f)], wx = road.x0 + i * f * CELL, wz = road.z0 + j * f * CELL;
      const chk = ((Math.floor(wx / CH) + Math.floor(wz / CH)) & 1) ? 8 : -8, v = g === 1 ? 150 + chk : g === 2 ? 120 : 62, q = (j * tw + i) * 4; px[q] = v; px[q + 1] = v + 1; px[q + 2] = v + 3; px[q + 3] = 255; }
    const tex = new THREE.DataTexture(px, tw, th, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
    const W = tw * f * CELL, H = th * f * CELL, geo = new THREE.PlaneGeometry(W, H, Math.ceil(W / 250), Math.ceil(H / 250)); /* in tiles: one sheet of two huge triangles lost its picture at some views (found on the software renderer, Dec 29) */ geo.rotateX(-Math.PI / 2); // after the turn, v = 1 lies at -z: flip so row 0 is the north edge
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); m.position.set(road.x0 + W / 2, 0, road.z0 + H / 2); m.receiveShadow = true; scene.add(m);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(W + 12000, H + 12000, 32, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3e3f42, roughness: 1 })); far.position.set(road.x0 + W / 2, -40, road.z0 + H / 2); scene.add(far); /* the ground beyond the road's sheet, well below it: at half a millimetre below, in two huge triangles, it was drawn over the floor at some views (Dec 29) */ }
  // walls: the corridor's are the very rectangles the ball meets; the track's bends are drawn as smooth bands along the line (the ball meets 2 mm steps there)
  { const iT = road.S.findIndex((s) => !s.sq), zT = iT < 0 ? -1e9 : road.S[iT].z + 4, list = road.c > 2 ? [] : road.walls.filter((w) => w.z1 > zT), mat = new THREE.MeshStandardMaterial({ color: 0xc4c7cb, roughness: 0.8 });
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, list.length)), M = new THREE.Matrix4();
    list.forEach((w, i) => { M.makeScale(w.x1 - w.x0, w.h, w.z1 - w.z0); M.setPosition((w.x0 + w.x1) / 2, w.h / 2, (w.z0 + w.z1) / 2); im.setMatrixAt(i, M); }); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; if (list.length) scene.add(im);
    if (iT >= 0) { const P = [], I = [], S = road.S, T = 10, Hh = 12, st = 6; let n = 0;
      for (const sd of [-1, 1]) { const base = n; let rows = 0;
        for (let i = iT; ; i = Math.min(S.length - 1, i + st)) { const s = S[i], rx = -s.hz * sd, rz = s.hx * sd, a = s.w / 2, b = a + T; P.push(s.x + rx * a, 0, s.z + rz * a, s.x + rx * a, Hh, s.z + rz * a, s.x + rx * b, Hh, s.z + rz * b, s.x + rx * b, 0, s.z + rz * b); rows++; n += 4; if (i === S.length - 1) break; }
        for (let r = 0; r < rows - 1; r++) for (let k = 0; k < 3; k++) { const a = base + r * 4 + k, b = a + 1, c = a + 4, d = a + 5; if (sd < 0) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const flat = g.toNonIndexed(); flat.computeVertexNormals(); const m2 = new THREE.MeshStandardMaterial({ color: 0xc4c7cb, roughness: 0.8, side: THREE.DoubleSide }); const band = new THREE.Mesh(flat, m2); band.castShadow = true; band.receiveShadow = true; band.frustumCulled = false; scene.add(band); } }
  // holes, checkpoints, the finish
  for (const h of road.holes) { const d = new THREE.Mesh(new THREE.CircleGeometry(h.r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x08090a })); d.position.set(h.x, 0.06, h.z); scene.add(d);
    const r = new THREE.Mesh(new THREE.RingGeometry(h.r, h.r + 0.9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2c2d30 })); r.position.set(h.x, 0.07, h.z); scene.add(r); }
  const bar = (i, col, t) => { const s = road.S[i], m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, t).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col })); m.position.set(s.x, 0.08, s.z); m.rotation.y = Math.atan2(-s.hx, -s.hz); scene.add(m); };
  road.cps.slice(1).forEach((i) => bar(i, 0x8a8d92, 3)); bar(road.S.length - 12, 0xf2f2f2, 14);
  // the ball: bronze with darker marks so its turning shows
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; { const g = cv.getContext('2d'); g.fillStyle = '#b98a45'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#7d5a28'; g.fillRect(0, 56, 256, 9); for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(14 + i * 29, i % 2 ? 30 : 98, 8, 0, 7); g.fill(); } }
  const btex = new THREE.CanvasTexture(cv); btex.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshStandardMaterial({ map: btex, metalness: 0.35, roughness: 0.42 })); ball.castShadow = true; scene.add(ball);
  const v = { renderer, scene, camera, ball, px: 1 };
  addFx(scene, v); v.line = () => {}; v.ready = Promise.resolve();
  v.resize = () => { const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; v.px = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(v.px); renderer.setSize(w, h, false); camera.aspect = w / h; };
  v.frame = (run, eye) => { const b = run.ball; ball.position.set(b.p.x, b.p.y, b.p.z); ball.scale.setScalar(b.r); ball.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    camera.fov = eye.fov; camera.near = eye.pos[1] > 80 ? 20 : 2; camera.updateProjectionMatrix(); camera.position.set(eye.pos[0], eye.pos[1], eye.pos[2]); camera.up.set(eye.up[0], eye.up[1], eye.up[2]).normalize(); camera.lookAt(eye.look[0], eye.look[1], eye.look[2]);
    const R = 140 + 700 * eye.h, s = sun.shadow.camera, cx = b.p.x + eye.hx * R * 0.5, cz = b.p.z + eye.hz * R * 0.5; if (Math.abs(s.right - R) > R * 0.08) { s.left = -R; s.right = R; s.top = R; s.bottom = -R; s.near = 10; s.far = 2600; s.updateProjectionMatrix(); }
    sun.target.position.set(cx, 0, cz); sun.position.set(cx - 420, 800, cz - 380); renderer.render(scene, camera); };
  // the whole road from straight above (for checks)
  v.map = () => { const CELL = road.c, W = road.nx * CELL, H = road.nz * CELL, o = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 5000); o.position.set(road.x0 + W / 2, 2000, road.z0 + H / 2); o.up.set(0, 0, -1); o.lookAt(road.x0 + W / 2, 0, road.z0 + H / 2); const f = scene.fog; scene.fog = null; renderer.render(scene, o); scene.fog = f; };
  v.resize(); return v;
}
