// Leg 1's picture: the birch board in warm light, the dark under it, the floating night mountain in blue moonlight.
// One key light that changes while the ball is in the dark (warm sun over the board, the moon over the mountain), so nothing is seen switching.
import * as THREE from 'three';
import { BOARD, WALLS, HOLE, MT, EDGE, BALL_R, mountain, SNOW, ROCK } from './world.js';
import birchCol from '../assets/birch-col.jpg';
import birchBump from '../assets/birch-bump.jpg';

const DEG = Math.PI / 180;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export function makeView(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(el.clientWidth, el.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); const bg = new THREE.Color(0x000000); scene.background = bg;
  const fog = new THREE.FogExp2(0x0a1426, 0.0); scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(36, el.clientWidth / el.clientHeight, 0.01, 80);
  const tl = new THREE.TextureLoader();

  // ---- the board: birch floor with the hole cut through, low birch walls
  const col = tl.load(birchCol), bump = tl.load(birchBump); col.colorSpace = THREE.SRGBColorSpace;
  for (const t of [col, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / BOARD.w, 1 / BOARD.h); t.offset.set(0.5, 0.5); t.anisotropy = 8; }
  const birch = new THREE.MeshStandardMaterial({ map: col, bumpMap: bump, bumpScale: 0.6, roughness: 0.62 });
  const boardG = new THREE.Group(); scene.add(boardG);
  { const sh = new THREE.Shape(); const hw = BOARD.w / 2, hh = BOARD.h / 2; sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh); sh.lineTo(-hw, hh); sh.lineTo(-hw, -hh);
    const hole = new THREE.Path(); hole.absarc(HOLE.x, -HOLE.z, HOLE.r, 0, Math.PI * 2, true); sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: BOARD.t, bevelEnabled: false, curveSegments: 48 });
    const m = new THREE.Mesh(g, birch); m.rotation.x = -Math.PI / 2; m.position.y = -BOARD.t; m.receiveShadow = m.castShadow = true; boardG.add(m);
    // walls: the frame and a few maze reminders; their tops pick up the same grain
    const wallM = birch.clone(); wallM.color = new THREE.Color(0xf3e2c8);
    const box = (x0, z0, x1, z1) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, BOARD.wall, z1 - z0), wallM); b.position.set((x0 + x1) / 2, BOARD.wall / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; boardG.add(b); };
    const w = BOARD.wall; box(-hw, -hh, hw, -hh + w); box(-hw, hh - w, hw, hh); box(-hw, -hh + w, -hw + w, hh - w); box(hw - w, -hh + w, hw, hh - w);
    for (const [x0, z0, x1, z1] of WALLS) box(x0, z0, x1, z1);
    // the hole's throat: dark wood going down
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(HOLE.r, HOLE.r, BOARD.t, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a2716, roughness: 0.9, side: THREE.BackSide })); tube.position.set(HOLE.x, -BOARD.t / 2, HOLE.z); boardG.add(tube); }

  // ---- the night mountain: polar mesh round its axis, dense near the top where the ball lands
  const radii = []; { let r = 0.004; while (r < MT.R) { radii.push(r); r += Math.min(0.05, 0.012 + r * 0.008); } radii.push(MT.R); }
  const SEG = 960, NR = radii.length, nV = NR * (SEG + 1);
  const pos = new Float32Array(nV * 3), colA = new Float32Array(nV * 3), snowA = new Float32Array(nV); const g = {}, C = new THREE.Color();
  for (let i = 0; i < NR; i++) for (let j = 0; j <= SEG; j++) {
    const a = (j / SEG) * Math.PI * 2, r = radii[i], x = MT.x + Math.sin(a) * r, z = MT.z - Math.cos(a) * r, k = i * (SEG + 1) + j;
    mountain(Math.min(r, MT.R - 1e-4) === r ? x : MT.x + Math.sin(a) * (MT.R - 1e-4), Math.min(r, MT.R - 1e-4) === r ? z : MT.z - Math.cos(a) * (MT.R - 1e-4), g);
    pos[k * 3] = x; pos[k * 3 + 1] = g.y; pos[k * 3 + 2] = z;
    const sw = sstep(0.004, 0.02, g.cover); snowA[k] = sw;
    const n1 = 0.94 + 0.06 * Math.sin(x * 9.1 + z * 7.3);
    C.setRGB(mix(0.16, 0.92, sw) * n1, mix(0.17, 0.94, sw) * n1, mix(0.21, 0.99, sw) * n1, THREE.SRGBColorSpace); // dark rock through bright snow
    colA[k * 3] = C.r; colA[k * 3 + 1] = C.g; colA[k * 3 + 2] = C.b;
  }
  const idx = new Uint32Array((NR - 1) * SEG * 6); { let q = 0; for (let i = 0; i < NR - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1; idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.setAttribute('aSnow', new THREE.BufferAttribute(snowA, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();

  // track map: soft discs, max-blended, kept between tries (red channel only)
  const TR = 4096, trackRT = new THREE.WebGLRenderTarget(TR, TR, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const stampScene = new THREE.Scene(), stampCam = new THREE.OrthographicCamera(MT.x - EDGE, MT.x + EDGE, MT.z + EDGE, MT.z - EDGE, -1, 1); // its y axis is world z, so map v grows with z
  const MAXS = 128, amt = new Float32Array(MAXS);
  const stamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    vertexShader: 'attribute float aAmt; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aAmt; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; varying float vA; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; float p = vA * (1.0 - d * d); gl_FragColor = vec4(p, p, p, 1.0); }',
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }), MAXS);
  stamps.frustumCulled = false; stamps.geometry.setAttribute('aAmt', new THREE.InstancedBufferAttribute(amt, 1)); stampScene.add(stamps);
  const clearTracks = () => { renderer.setRenderTarget(trackRT); renderer.setClearColor(0, 1); renderer.clear(); renderer.setRenderTarget(null); renderer.setClearColor(bg, 1); };
  clearTracks();
  let last = null; const M4 = new THREE.Matrix4();
  function stampLine(x, z, w, a) {
    if (!last) last = { x, z };
    const dx = x - last.x, dz = z - last.z, L = Math.hypot(dx, dz); if (L > 0.5) { last = { x, z }; return; }
    const n = Math.min(MAXS, Math.max(1, Math.ceil(L / (w * 0.25))));
    // stamp quads live in the x/y plane: x = world x, y = world z (the ortho camera looks down -z)
    for (let i = 0; i < n; i++) { const t = (i + 1) / n; M4.makeScale(w, w, 1).setPosition(last.x + dx * t, last.z + dz * t, 0); stamps.setMatrixAt(i, M4); amt[i] = a; }
    stamps.count = n; stamps.instanceMatrix.needsUpdate = true; stamps.geometry.attributes.aAmt.needsUpdate = true;
    const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(trackRT); renderer.render(stampScene, stampCam); renderer.setRenderTarget(null); renderer.autoClear = ac;
    last = { x, z };
  }

  const U = { uTrack: { value: trackRT.texture }, uT0: { value: new THREE.Vector3(MT.x - EDGE, MT.z - EDGE, 2 * EDGE) }, uTex: { value: 1 / TR }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uSpark: { value: 1 } };
  const snowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  snowMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSnow; varying float vSnow; varying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSnow = aSnow; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uTrack; uniform vec3 uT0; uniform float uTex; uniform vec3 uMoon; uniform float uSpark; varying float vSnow; varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float relief(vec2 p){ float snow = vn(p * 40.0) * 0.35 + vn(p * 130.0) * 0.15 + sin(dot(p, vec2(0.8, 0.6)) * 90.0 + vn(p * 6.0) * 5.0) * 0.08; float rock = vn(p * 60.0) * 0.5 + vn(p * 200.0) * 0.3 - abs(vn(p * 18.0) * 2.0 - 1.0) * 0.6; return mix(rock, snow, vSnow); }
float trackAt(vec2 p){ return texture2D(uTrack, (p - uT0.xy) / uT0.z).r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float tk = trackAt(vW.xz) * vSnow;
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.70, 0.86), tk); // the groove: packed snow in its own shade`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float e = 0.0012; vec2 p = vW.xz; float h0 = relief(p), hx = relief(p + vec2(e, 0.0)), hz = relief(p + vec2(0.0, e));
  vec2 gr = vec2(hx - h0, hz - h0) / e * 0.0012 * (1.0 - 0.7 * tk);
  float te = 1.5 * uTex * uT0.z; float t0 = trackAt(p), tx = trackAt(p + vec2(te, 0.0)), tz = trackAt(p + vec2(0.0, te));
  gr -= vec2(tx - t0, tz - t0) / te * 0.006 * vSnow;
  vec3 dn = (viewMatrix * vec4(-gr.x, 0.0, -gr.y, 0.0)).xyz; normal = normalize(normal + dn); }`)
      .replace('#include <opaque_fragment>', `
{ // snow shimmer: tiny crystals catch the moon toward the eye; they change as the eye moves, so the slope twinkles
  vec3 cell = floor(vec3(vW.xz * 700.0, dot(floor(cameraPosition * 40.0), vec3(1.0, 57.0, 113.0)))); vec3 q3 = fract(cell * vec3(0.1031, 0.1030, 0.0973)); q3 += dot(q3, q3.yxz + 33.33); float hsh = fract((q3.x + q3.y) * q3.z);
  vec3 vdir = normalize(cameraPosition - vW); vec3 hv = normalize(vdir + uMoon); float facing = pow(max(dot(normal, (viewMatrix * vec4(hv, 0.0)).xyz), 0.0), 6.0);
  float spark = step(0.9965, hsh) * facing * vSnow * (1.0 - tk) * uSpark;
  outgoingLight += vec3(0.85, 0.92, 1.0) * spark * 2.5;
}
#include <opaque_fragment>`);
  };
  const mtn = new THREE.Mesh(geo, snowMat); mtn.receiveShadow = mtn.castShadow = true; scene.add(mtn);
  // the floating mountain's underside: dark rock tapering to a point below
  { const g2 = new THREE.ConeGeometry(MT.R, MT.under, 96, 12, true); const p2 = g2.attributes.position;
    for (let i = 0; i < p2.count; i++) { const x = p2.getX(i), y = p2.getY(i), z = p2.getZ(i), k = (y / MT.under + 0.5); const n = 1 + 0.12 * Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.7) * k; p2.setXYZ(i, x * n, y, z * n); }
    g2.computeVertexNormals(); const m = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: 0x232634, roughness: 0.95 })); m.rotation.x = Math.PI; m.position.set(MT.x, MT.top - MT.H - MT.under / 2, MT.z); scene.add(m); }

  // ---- night sky and stars (only drawn once the board is behind)
  const skyU = { uTop: { value: new THREE.Color(0x02060f) }, uLow: { value: new THREE.Color(0x13264a) }, uDay: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uTop; uniform vec3 uLow; uniform float uDay; varying vec3 vD; void main(){ float y = vD.y; vec3 night = mix(uLow, uTop, smoothstep(-0.2, 0.7, y)); vec3 day = mix(vec3(0.93, 0.95, 0.98), vec3(0.55, 0.72, 0.92), smoothstep(-0.3, 0.8, y)); gl_FragColor = vec4(mix(night, day, uDay), 1.0); }' }));
  sky.visible = false; scene.add(sky);
  const stars = (() => { const n = 1600, p = new Float32Array(n * 3); let s = 7; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const u = rn() * 2 - 1, a = rn() * Math.PI * 2, r = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(a) * r * 55; p[i * 3 + 1] = u * 55; p[i * 3 + 2] = Math.sin(a) * r * 55; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); return new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false })); })();
  stars.visible = false; scene.add(stars);
  // falling specks in the dark: what tells you that you are still falling
  const SP = 300, spP = new Float32Array(SP * 3); const specks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xbfc8d8, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  specks.geometry.setAttribute('position', new THREE.BufferAttribute(spP, 3)); specks.frustumCulled = false; scene.add(specks);
  { let s = 3; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < SP; i++) { spP[i * 3] = (rn() - 0.5) * 1.2; spP[i * 3 + 1] = rn() * 3; spP[i * 3 + 2] = (rn() - 0.5) * 1.2; } }

  // ---- light: one key (warm sun over the board, the moon over the mountain), a fill, a lamp at the hole's mouth for the fall
  const key = new THREE.DirectionalLight(0xffffff, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.004; scene.add(key, key.target);
  const fill = new THREE.HemisphereLight(0xfff1dd, 0x6a5038, 0.8); scene.add(fill);
  const lamp = new THREE.PointLight(0xffd9a0, 0, 3, 1.2); lamp.position.set(HOLE.x, -0.03, HOLE.z); scene.add(lamp);
  const MOON = { el: 18, az: 315 }; // low moon: long blue shadows across the spurs
  let lightStage = '';
  function setLight(stage) {
    lightStage = stage;
    if (stage === 'board') { // early warm sun at 33 degrees from the north-west, as the maze
      const e = 33 * DEG, a = 315 * DEG; key.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(2); key.target.position.set(0, 0, 0);
      key.color.setRGB(1, 0.9, 0.76, THREE.SRGBColorSpace); key.intensity = 3.2; const c = key.shadow.camera; c.left = c.bottom = -0.3; c.right = c.top = 0.3; c.near = 0.5; c.far = 4; c.updateProjectionMatrix(); key.shadow.radius = 3;
      fill.color.setRGB(1, 0.95, 0.88, THREE.SRGBColorSpace); fill.groundColor.setRGB(0.42, 0.32, 0.22, THREE.SRGBColorSpace); fill.intensity = 0.8; renderer.toneMappingExposure = 1.0;
    } else { // the moon: cold, from where you put it
      const e = MOON.el * DEG, a = MOON.az * DEG, d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
      key.position.set(MT.x, MT.top, MT.z).addScaledVector(d, 14); key.target.position.set(MT.x, MT.top - MT.H * 0.5, MT.z);
      const low = 1 - sstep(5, 35, MOON.el);
      key.color.setRGB(0.72, 0.82, 1.0, THREE.SRGBColorSpace); key.intensity = 3.0 - 0.4 * low; const c = key.shadow.camera; c.left = c.bottom = -MT.R - 0.5; c.right = c.top = MT.R + 0.5; c.near = 1; c.far = 40; c.updateProjectionMatrix(); key.shadow.radius = 4 + 4 * low; key.shadow.intensity = 0.9 - 0.25 * low;
      fill.color.setRGB(0.20, 0.29, 0.52, THREE.SRGBColorSpace); fill.groundColor.setRGB(0.05, 0.06, 0.10, THREE.SRGBColorSpace); fill.intensity = 0.55 + 0.4 * low; renderer.toneMappingExposure = 1.0 + 0.3 * low;
      U.uMoon.value.copy(d);
    }
    renderer.shadowMap.needsUpdate = true;
  }
  function setMoon(el, az) { MOON.el = el; MOON.az = az; if (lightStage === 'night') setLight('night'); }
  setLight('board');

  // ---- the ball: warm cast bronze; it mirrors a warm room on the board and the night sky below
  const pm = new THREE.PMREMGenerator(renderer);
  const envOf = (top, low, gnd) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: new THREE.Color(top) }, l: { value: new THREE.Color(low) }, g: { value: new THREE.Color(gnd) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 t; uniform vec3 l; uniform vec3 g; varying vec3 vP; void main(){ float y = normalize(vP).y; gl_FragColor = vec4(y > 0.0 ? mix(l, t, smoothstep(0.0, 0.8, y)) : g, 1.0); }' }))); return pm.fromScene(s, 0.02).texture; };
  const envWarm = envOf(0xdfe7f0, 0xf4dcc0, 0x7a5a3c), envNight = envOf(0x0b1630, 0x3b5684, 0xcfdcf0);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xc89048, metalness: 1, roughness: 0.27, envMap: envWarm });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), ballMat); ball.castShadow = true; ball.receiveShadow = true; scene.add(ball);
  { const band = new THREE.Mesh(new THREE.TorusGeometry(BALL_R * 0.995, BALL_R * 0.06, 6, 48), new THREE.MeshStandardMaterial({ color: 0x8a5a26, metalness: 1, roughness: 0.5, envMap: envWarm })); ball.add(band); }
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const moonBlob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: 0x040814, opacity: 0.45, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(moonBlob);
  const plumb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: 0x06080f, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); plumb.rotation.x = -Math.PI / 2; scene.add(plumb);

  // ---- the eye
  const eye = { pos: new THREE.Vector3(0, 0.6, 0.05), look: new THREE.Vector3(0, 0, 0), mode: 'close', f: new THREE.Vector3(0, 0, -1) }; // f: where the eye faces, flat; the page turns the tilt by it
  const tp = new THREE.Vector3(), tl2 = new THREE.Vector3();
  const boardH = () => (BOARD.h + 0.06) / (2 * Math.tan(camera.fov * DEG / 2)); // the board fills the screen height, as the maze
  function aim(run, dt, force) {
    const p = run.p, v = run.v, st = run.stage, ft = run.t - run.holeT;
    let k = force ? 1 : 1 - Math.exp(-dt * 5);
    if (st === 'board') { const fitW = (BOARD.w + 0.04) / (2 * Math.tan(camera.fov * DEG / 2) * camera.aspect); tp.set(0, Math.max(boardH(), fitW), 0.04); tl2.set(0, 0, 0); }
    else if (st === 'fall' && ft < 1.3) { // the maze's fall camera: from over the board to the hole's mouth, looking down after the ball
      const e = sstep(0, 1.3, ft); tp.set(mix(0, HOLE.x + 0.01, e), mix(boardH(), 0.09, e), mix(0.04, HOLE.z + 0.03, e)); tl2.set(p.x, Math.min(p.y, -0.05), p.z); k = force ? 1 : 1 - Math.exp(-dt * 8);
    } else if (st === 'fall') { // then down with it: close above, a little off the vertical so the eye keeps its up
      const near = sstep(MT.top + 4, MT.top + 0.9, p.y); // the peak comes up out of the dark: pull out and lean to see it
      tp.set(p.x + 0.01, p.y + 0.22, p.z + 0.05); tl2.set(p.x, p.y - 1, p.z); tl2.lerp(new THREE.Vector3(p.x, p.y - 0.2, p.z), near); k = force ? 1 : 1 - Math.exp(-dt * 6);
    } else if (st === 'mountain') { // from uphill, looking down the mountain past the ball: the slope, the far edge and the sky in view.
      // The eye turns only as you go round the mountain (with your bearing from the summit), never with the ball's wobble.
      const sp = Math.hypot(v.x, v.z), back = 0.46 + 0.12 * Math.min(sp, 3), hgt = 0.29 + 0.08 * Math.min(sp, 3);
      tp.copy(p).addScaledVector(eye.f, -back); tp.y = p.y + hgt; tl2.copy(p).addScaledVector(eye.f, 0.30); tl2.y = p.y - 0.06;
      if (eye.mode === 'far') { tp.copy(p).addScaledVector(eye.f, -3.2); tp.y = p.y + 2.2; tl2.copy(p).addScaledVector(eye.f, 1.5); tl2.y = p.y - 0.4; }
    } else { // off the edge: the eye leans out over the rim and watches the ball fall away into the haze
      const ex = MT.x + eye.f.x * (MT.R + 0.25), ez = MT.z + eye.f.z * (MT.R + 0.25); tp.set(ex, MT.top - MT.H + 0.5, ez); tl2.set(p.x, p.y, p.z); k = force ? 1 : 1 - Math.exp(-dt * 2.5);
    }
    // which way the eye faces: north over the board and in the first part of the fall, then outward from the summit
    if (st === 'mountain' || (st === 'fall' && p.y < MT.top + 5) || st === 'sky') { const bx = p.x - MT.x, bz = p.z - MT.z, bl = Math.hypot(bx, bz); if (bl > 0.05) { const want = new THREE.Vector3(bx / bl, 0, bz / bl), kk = force ? 1 : 1 - Math.exp(-dt * 1.5 * Math.min(1, bl / 0.4)); eye.f.lerp(want, kk).normalize(); } }
    else eye.f.set(0, 0, -1);
    if (st === 'fall' && p.y < MT.top + 4) { const near = sstep(MT.top + 4, MT.top + 0.9, p.y); tp.copy(p).addScaledVector(eye.f, -0.62 * near); tp.x += 0.01; tp.y = p.y + mix(0.22, 0.45, near); }
    eye.pos.lerp(tp, k); eye.look.lerp(tl2, force ? 1 : 1 - Math.exp(-dt * 9));
    camera.position.copy(eye.pos); camera.up.set(0, 0, -1); if (st === 'mountain' || st === 'sky' || (st === 'fall' && p.y < MT.top + 4)) camera.up.set(0, 1, 0);
    camera.lookAt(eye.look); camera.near = st === 'board' ? 0.05 : 0.01; camera.far = 80; camera.updateProjectionMatrix();
  }

  const Qb = new THREE.Quaternion(), ax = new THREE.Vector3(), gg = {};
  let shown = '';
  function frame(run, dt, force) {
    const p = run.p, st = run.stage, ft = run.t - run.holeT;
    // what is drawn and how it is lit, per stage; the light changes only deep in the dark
    const night = st === 'mountain' || st === 'sky' || (st === 'fall' && p.y < -2.5);
    if ((night ? 'night' : 'board') !== shown) { shown = night ? 'night' : 'board'; setLight(shown); ballMat.envMap = night ? envNight : envWarm; ballMat.needsUpdate = true; sky.visible = stars.visible = night; mtn.visible = night; boardG.visible = !night || p.y > -6; }
    lamp.intensity = st === 'fall' ? 0.6 * Math.max(0, 1 - ft / 2.2) : 0;
    specks.material.opacity = st === 'fall' ? 0.55 * sstep(0.4, 1.2, ft) * (1 - sstep(MT.top + 3, MT.top + 1, p.y)) : 0;
    if (specks.material.opacity > 0) { for (let i = 0; i < SP; i++) { let y = spP[i * 3 + 1]; if (y + specks.position.y > p.y + 1.5) y -= 3; spP[i * 3 + 1] = y; } specks.position.set(p.x, Math.floor(p.y / 3) * 3, p.z); specks.geometry.attributes.position.needsUpdate = true; }
    // fog and sky: night haze round the mountain; off the edge, the haze brightens toward day (the clouds come next)
    const day = st === 'sky' ? sstep(0, 1.6, run.t - run.edgeT) : 0;
    const dark = st === 'fall' ? 1 - sstep(MT.top + 5, MT.top + 1.2, p.y) : 0; // the fall is black until the peak comes up out of it
    skyU.uDay.value = day; fog.density = night ? mix(mix(0.05, 1.6, dark), 0.6, day) : 0; fog.color.setRGB(mix(0.02, 0.9, day) * (1 - dark), mix(0.045, 0.93, day) * (1 - dark), mix(0.10, 0.97, day) * (1 - dark));
    bg.setRGB(night ? fog.color.r : 0, night ? fog.color.g : 0, night ? fog.color.b : 0);
    ball.position.set(p.x, p.y, p.z);
    const w = Math.hypot(run.spin.x, run.spin.z); if (w > 1e-4) { ax.set(run.spin.x / w, 0, run.spin.z / w); Qb.setFromAxisAngle(ax, w * dt); ball.quaternion.premultiply(Qb); }
    // plumb shadow on the mountain: tight when touching, wide and faint high above (reads the landing while falling)
    if (night && st !== 'sky') { mountain(p.x, p.z, gg); if (!gg.edge) { const h = Math.max(0, p.y - BALL_R - gg.y); const s = BALL_R * (1.8 + h * 6); plumb.visible = true; plumb.scale.set(s, s, 1); plumb.position.set(p.x, gg.y + 0.002, p.z); plumb.material.opacity = 0.5 / (1 + h * 3);
      // the moon's shadow of the ball, stretched by a low moon (the shadow map is drawn once per moon, so the ball's own is a soft blob)
      const e = Math.max(MOON.el, 4) * DEG, a = MOON.az * DEG, len = Math.min(6, 1 / Math.tan(e)), off = (BALL_R + h) * len; moonBlob.visible = true;
      moonBlob.position.set(p.x - Math.sin(a) * off, gg.y + 0.0025, p.z + Math.cos(a) * off); moonBlob.rotation.set(-Math.PI / 2, 0, -a); moonBlob.scale.set(BALL_R * 2.2, BALL_R * (2.2 + 1.8 * len), 1); moonBlob.material.opacity = 0.42 / (1 + h * 8);
    } else { plumb.visible = false; moonBlob.visible = false; } } else { plumb.visible = false; moonBlob.visible = false; }
    if (st === 'mountain' && run.onGround) stampLine(p.x, p.z, (run.dig ? 1.0 : 0.8) * 2 * BALL_R * (1 + 1.2 * Math.min(1, run.snow / 0.05)), run.dig ? 1 : 0.7); else last = null;
    for (const e of run.events) if (e.kind === 'catch') { last = null; const w2 = BALL_R * 6; M4.makeScale(w2, w2, 1).setPosition(e.x, e.z, 0); stamps.setMatrixAt(0, M4); amt[0] = 1; stamps.count = 1; stamps.instanceMatrix.needsUpdate = true; stamps.geometry.attributes.aAmt.needsUpdate = true; renderer.autoClear = false; renderer.setRenderTarget(trackRT); renderer.render(stampScene, stampCam); renderer.setRenderTarget(null); renderer.autoClear = true; }
    aim(run, dt, force);
    renderer.render(scene, camera);
  }
  function resize() { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  function warm(run) { // compile both looks before play so the light change in the dark costs nothing
    mtn.visible = sky.visible = stars.visible = true; setLight('night'); renderer.compile(scene, camera); renderer.render(scene, camera); setLight('board'); mtn.visible = sky.visible = stars.visible = false; shown = 'board'; aim(run, 0, true); renderer.render(scene, camera); }
  return { renderer, scene, camera, frame, setMoon, MOON, eye, clearTracks, resetLast: () => { last = null; }, warm, tris: idx.length / 3 };
}
