// The pit's picture: one ground mesh from world.js, one warm sun with soft shadow, sky fill and warm bounce,
// the track drawn into a map the ground reads, the bronze ball, and an eye that looks straight down and never rolls.
import * as THREE from 'three';
import { ground, GROUND, R0, R1, RT, YT, K, EDGE, BALL_R, SNOW, SAND, MUD, ROCK, SMOOTH, BRASS, LINES1, LINES2, LINE_W, LAYOUT } from './world.js';

const DEG = Math.PI / 180;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeView(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(el.clientWidth, el.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15100c);
  const camera = new THREE.PerspectiveCamera(40, el.clientWidth / el.clientHeight, 0.03, 60); camera.up.set(0, 0, -1);

  // ---- track map: the ball stamps soft discs into it, max blending, kept between tries
  const TR = 2048, trackRT = new THREE.WebGLRenderTarget(TR, TR, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const stampScene = new THREE.Scene(), stampCam = new THREE.OrthographicCamera(-EDGE, EDGE, EDGE, -EDGE, -1, 1);
  const MAXS = 96, stampMat = new THREE.ShaderMaterial({
    vertexShader: 'attribute float aAmt; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aAmt; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; varying float vA; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; float p = vA * (1.0 - d * d); gl_FragColor = vec4(p, p, p, 1.0); }',
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false,
  });
  const stamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), stampMat, MAXS); stamps.frustumCulled = false;
  const amt = new Float32Array(MAXS); stamps.geometry.setAttribute('aAmt', new THREE.InstancedBufferAttribute(amt, 1));
  stampScene.add(stamps);
  const clearTracks = () => { renderer.setRenderTarget(trackRT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setRenderTarget(null); };
  clearTracks();
  let last = null; const M4 = new THREE.Matrix4();
  // stamp the ground between the last drawn spot and this one; width from the contact patch
  function stampTo(x, z, onGround, dig) {
    if (!onGround) { last = null; return; }
    const w = (dig ? 0.95 : 0.7) * 2 * BALL_R, a = dig ? 1 : 0.6;
    if (!last) last = { x, z };
    const dx = x - last.x, dz = z - last.z, L = Math.hypot(dx, dz), n = Math.min(MAXS, Math.max(1, Math.ceil(L / (w * 0.25))));
    if (L > 0.5) { last = { x, z }; return; } // a jump in position (retry): no line
    for (let i = 0; i < n; i++) { const t = (i + 1) / n; M4.makeScale(w, w, 1).setPosition(last.x + dx * t, last.z + dz * t, 0); stamps.setMatrixAt(i, M4); amt[i] = a; }
    stamps.count = n; stamps.instanceMatrix.needsUpdate = true; stamps.geometry.attributes.aAmt.needsUpdate = true;
    const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(trackRT); renderer.render(stampScene, stampCam); renderer.setRenderTarget(null); renderer.autoClear = ac;
    last = { x, z };
  }

  // ---- ground mesh: polar rings, dense in the bowls, a doubled ring at the lip makes its drop
  const radii = [];
  { const add = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); for (let i = 0; i < n; i++) radii.push(a + (b - a) * i / n); };
    add(RT * 1.002, R1 - 0.0004, 0.010); radii.push(R1 - 0.0004); add(R1 + 0.0004, R0, 0.012); add(R0, R0 + 0.22, 0.008); add(R0 + 0.22, R0 + 1.6, 0.04); radii.push(R0 + 1.6); }
  const SEG = 640, NR = radii.length, nV = NR * (SEG + 1);
  const pos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), kind = new Float32Array(nV * 4), rough = new Float32Array(nV);
  const g = {}, C = new THREE.Color();
  const KIND = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 0]];
  for (let i = 0; i < NR; i++) for (let j = 0; j <= SEG; j++) {
    const a = (j / SEG) * Math.PI * 2, r = radii[i], x = Math.sin(a) * r, z = -Math.cos(a) * r, k = i * (SEG + 1) + j;
    ground(x, z, g); pos[k * 3] = x; pos[k * 3 + 1] = g.y; pos[k * 3 + 2] = z;
    const A = GROUND[g.mat].col, B = GROUND[g.mat2].col, m = g.mat === BRASS ? 0 : g.mix;
    let cr = A[0] * (1 - m) + B[0] * m, cg = A[1] * (1 - m) + B[1] * m, cb = A[2] * (1 - m) + B[2] * m;
    if (g.b === 0) { const st = 0.86 + 0.08 * Math.sin(x * 2.1 + Math.sin(z * 1.7) * 1.5) * Math.cos(z * 1.3); cr *= st; cg *= st * 0.97; cb *= st * 0.94; } // plateau: the same rock, a little darker, slow patches
    // depth by tone: cooler and darker toward the throat
    const d = sstep(0, -YT, -g.y); cr *= 1 - 0.30 * d; cg *= 1 - 0.26 * d; cb *= 1 - 0.18 * d;
    C.setRGB(cr, cg, cb, THREE.SRGBColorSpace); col[k * 3] = C.r; col[k * 3 + 1] = C.g; col[k * 3 + 2] = C.b;
    const kk = KIND[g.mat], kb = KIND[g.mat2]; for (let c = 0; c < 4; c++) kind[k * 4 + c] = kk[c] * (1 - m) + kb[c] * m;
    rough[k] = GROUND[g.mat].rough;
  }
  const idx = new Uint32Array((NR - 1) * SEG * 6); let q = 0;
  for (let i = 0; i < NR - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1; idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; /* counter-clockwise seen from above */ }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 4)); geo.setAttribute('aRough', new THREE.BufferAttribute(rough, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
  const U = { uTrack: { value: trackRT.texture }, uEdge: { value: EDGE }, uTexel: { value: 1 / TR },
    uL1: { value: LINES1.map(([a, c]) => new THREE.Vector2(a, c)) }, uL2: { value: LINES2.map(([a, c]) => new THREE.Vector2(a, c)) }, uLay: { value: new THREE.Vector4(LAYOUT.L0, LAYOUT.L1, LAYOUT.LT, K) }, uLineW: { value: LINE_W } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aKind; attribute float aRough; varying vec4 vKind; varying float vRough; varying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvKind = aKind; vRough = aRough; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uTrack; uniform float uEdge; uniform float uTexel; uniform vec2 uL1[2]; uniform vec2 uL2[2]; uniform vec4 uLay; uniform float uLineW; varying vec4 vKind; varying float vRough; varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
// the fine relief no mesh can carry, as a height: rock grain and cracks, snow crust, sand ripples, mud lumps
float relief(vec2 p){
  float rock = vn(p * 90.0) * 0.5 + vn(p * 260.0) * 0.25 + (1.0 - abs(vn(p * 30.0) * 2.0 - 1.0)) * -0.6;
  float snow = vn(p * 55.0) * 0.25 + vn(p * 160.0) * 0.12;
  float sand = sin(dot(p, vec2(0.6, 0.8)) * 260.0 + vn(p * 12.0) * 6.0) * 0.18 + vn(p * 300.0) * 0.1;
  float mud = vn(p * 70.0) * 0.4 + vn(p * 20.0) * 0.3;
  return dot(vKind, vec4(snow, sand, mud, rock));
}
// smooth lines hidden in rock, worked out per pixel (the same lines world.js gives the ball)
float wrapA(float a){ return a - 6.2831853 * floor((a + 3.1415927) / 6.2831853); }
float smoothLine(vec2 p){
  float rl = length(p) / uLay.w; if (rl > uLay.x) return 0.0; float phi = atan(p.x, -p.y); float rr = rl * uLay.w; float d = 1e9;
  if (rl >= uLay.y) { float s = (uLay.x - rl) / (uLay.x - uLay.y); for (int i = 0; i < 2; i++) d = min(d, abs(wrapA(phi - uL1[i].x - uL1[i].y * s)) * rr); }
  else { float s = (uLay.y - rl) / (uLay.y - uLay.z); for (int i = 0; i < 2; i++) d = min(d, abs(wrapA(phi - uL2[i].x - uL2[i].y * s)) * rr); }
  return 1.0 - smoothstep(uLineW * 0.6, uLineW, d);
}
float trackAt(vec2 p){ vec2 uv = (p + uEdge) / (2.0 * uEdge); return texture2D(uTrack, uv).r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float tk = trackAt(vW.xz);
float smL = smoothLine(vW.xz) * vKind.w;
diffuseColor.rgb += vec3(0.045, 0.040, 0.034) * smL; // a little paler, calmer rock: found by eye, never painted
// the track: snow packs blue-grey, sand darkens damp, mud goes dark and wet, rock only scuffs paler
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.77, 0.88), tk * vKind.x);
diffuseColor.rgb *= 1.0 - 0.22 * tk * vKind.y - 0.30 * tk * vKind.z;
diffuseColor.rgb *= 1.0 + 0.10 * tk * vKind.w;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vRough * (1.0 - 0.45 * tk * vKind.z - 0.2 * tk * vKind.x);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float e = 0.0015; vec2 p = vW.xz;
  float h0 = relief(p), hx = relief(p + vec2(e, 0.0)), hz = relief(p + vec2(0.0, e));
  float amp = 0.0016 * (1.0 - smoothstep(0.0, 1.0, tk)) * (1.0 - 0.85 * smL);
  vec2 gr = vec2(hx - h0, hz - h0) / e * amp;
  float te = 1.5 * uTexel * 2.0 * uEdge; float t0 = trackAt(p), tx = trackAt(p + vec2(te, 0.0)), tz = trackAt(p + vec2(0.0, te));
  float depth = dot(vKind, vec4(0.0045, 0.004, 0.006, 0.0006));
  gr -= vec2(tx - t0, tz - t0) / te * depth; // the groove: walls lean in
  vec3 nw = normalize(vec3(-gr.x, 1.0, -gr.y));
  vec3 dn = (viewMatrix * vec4(nw - vec3(0.0, 1.0, 0.0), 0.0)).xyz;
  normal = normalize(normal + dn);
}`);
  };
  const land = new THREE.Mesh(geo, mat); land.receiveShadow = true; land.castShadow = true; scene.add(land);
  // the void under the throat
  const hole = new THREE.Mesh(new THREE.CircleGeometry(RT * 1.2, 48), new THREE.MeshBasicMaterial({ color: 0x050302 })); hole.rotation.x = -Math.PI / 2; hole.position.y = YT - 0.25; scene.add(hole);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(RT, RT, 0.25, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.9, side: THREE.BackSide })); tube.position.y = YT - 0.125; scene.add(tube);

  // brass at the lip and the throat
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8893a, metalness: 1, roughness: 0.32 });
  const ringAt = (r, y, tube) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 256), brass); m.rotation.x = Math.PI / 2; m.position.y = y; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const g1 = {}; ground(0, -(R1 + 0.004), g1); ringAt(R1 + 0.003, g1.y - 0.001, 0.0035);
  ground(0, -(RT + 0.002), g1); ringAt(RT, g1.y, 0.005);

  // ---- light: one warm sun with soft shadow, a cool sky, a warm bounce from the lit far wall
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -R0 - 0.5; sc.right = R0 + 0.5; sc.top = R0 + 0.5; sc.bottom = -R0 - 0.5; sc.near = 0.1; sc.far = 30;
  sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01;
  scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight(0x9fb3cf, 0x8a6446, 0.7); scene.add(sky);
  const bounce = new THREE.DirectionalLight(0xe0a070, 0.4); scene.add(bounce, bounce.target);
  const SUN = { el: 40, az: 315 }; // degrees: height above the horizon, compass bearing it comes from (315 = north-west)
  function setSun(el, az) {
    SUN.el = el; SUN.az = az;
    const e = el * DEG, a = az * DEG, d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    sun.position.copy(d).multiplyScalar(12); sun.target.position.set(0, 0, 0);
    // low sun: warmer, a bit weaker; shadows of a raking sun keep some light in them so the shaded half still reads
    const low = 1 - sstep(4, 35, el);
    sun.color.setRGB(1.0, 0.93 - 0.17 * low, 0.82 - 0.32 * low, THREE.SRGBColorSpace);
    sun.intensity = 3.0 + 0.6 * (1 - low);
    sun.shadow.intensity = 0.93 - 0.30 * low;
    sun.shadow.radius = 3 + 4 * low;
    sky.intensity = 0.42 + 0.45 * low; sky.color.setRGB(0.62 - 0.06 * low, 0.70 - 0.03 * low, 0.82, THREE.SRGBColorSpace);
    // bounce: from the side opposite the sun, low, warm, as strong as the lit wall is bright
    bounce.position.set(-d.x, 0.35, -d.z).normalize().multiplyScalar(10); bounce.intensity = 0.35 + 0.55 * low;
    renderer.toneMappingExposure = 1.0 + 0.6 * low;
    renderer.shadowMap.needsUpdate = true;
  }
  setSun(SUN.el, SUN.az);

  // ---- ball: warm cast bronze, mirrors a simple sky
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  { const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 skyc = mix(vec3(0.9, 0.82, 0.7), vec3(0.45, 0.58, 0.8), smoothstep(0.0, 0.8, y)); vec3 gnd = vec3(0.42, 0.3, 0.2); gl_FragColor = vec4(y > 0.0 ? skyc * 1.4 : gnd, 1.0); }' }));
    envScene.add(s); }
  const env = pm.fromScene(envScene, 0.02).texture;
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xc89048, metalness: 1, roughness: 0.27, envMap: env, envMapIntensity: 1.0 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), ballMat); ball.receiveShadow = true; scene.add(ball);
  // a faint scratch band so the roll can be seen
  { const band = new THREE.Mesh(new THREE.TorusGeometry(BALL_R * 0.995, BALL_R * 0.06, 6, 48), new THREE.MeshStandardMaterial({ color: 0x8a5a26, metalness: 1, roughness: 0.5, envMap: env })); ball.add(band); }
  // two soft shadows: the plumb one straight under the ball (reads the landing in the air), and the sun's, stretched by a low sun
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const blobM = (o) => new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: o, color: 0x1a1008, polygonOffset: true, polygonOffsetFactor: -2 });
  const plumb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobM(0.6)); plumb.rotation.x = -Math.PI / 2; scene.add(plumb);
  const sunShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobM(0.5)); scene.add(sunShadow);
  // in the far eye the ball is a speck: a warm glint keeps it findable
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex, color: 0xffcf7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,220,150,0.6)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); glint.material.map = new THREE.CanvasTexture(c); }
  scene.add(glint);

  // ---- the eye: straight down, north up, never rolls. Modes: auto (out at each rim, in to ski), far, close.
  const eye = { mode: 'auto', x: 0, z: 0, h: 16, wide: 1, wideT: 0, lastBowl: 0 };
  const visW = (h) => 2 * h * Math.tan(camera.fov * DEG / 2) * camera.aspect;
  const hFor = (w) => w / (2 * Math.tan(camera.fov * DEG / 2) * camera.aspect);
  function updateEye(run, dt, force) {
    const p = run.p, v = run.v, r = Math.hypot(p.x, p.z), bowl = r > R1 ? 1 : 2;
    // auto: show the whole pit at the start, then come in; pull out again over bowl 2 when the ball goes off the lip
    if (run.t < 0.8 && run.state === "play") eye.wideT = 0.5;
    if (bowl !== eye.lastBowl && bowl === 2 && run.t > 0.5) eye.wideT = 1.0;
    eye.lastBowl = bowl; eye.wideT = Math.max(0, eye.wideT - dt);
    const sp = Math.hypot(v.x, v.z);
    const la = Math.min(0.09, sp * 0.06) / Math.max(sp, 1e-3); // look a little ahead, never more than 9 cm
    const close = { x: p.x + v.x * la, z: p.z + v.z * la, h: hFor(0.24 + 0.04 * Math.min(sp, 4)) + Math.max(p.y, YT) }; // never follow the ball down the throat: below it the height went negative and the log gave NaN (Mac, Dec 31) // ball about 6% of the screen width at rest
    const farW = bowl === 1 || run.t < 1.3 ? 2 * R0 + 0.35 : 2 * R1 + 0.3;
    const far = { x: 0, z: 0, h: hFor(farW) + (bowl === 1 || run.t < 1.3 ? 0 : run.p.y * 0.5) };
    let wTarget = eye.mode === 'far' ? 1 : eye.mode === 'close' ? 0 : (eye.wideT > 0 ? 1 : 0);
    if (run.state === 'done') wTarget = eye.mode === 'close' ? 0 : 1;
    const k = force ? 1 : 1 - Math.exp(-dt * (wTarget > eye.wide ? 3.0 : 1.6));
    eye.wide += (wTarget - eye.wide) * k;
    const w = eye.wide * eye.wide * (3 - 2 * eye.wide);
    // blend heights in log space so the zoom feels even
    const h = Math.exp(Math.log(Math.max(0.05, close.h - YT + 0.05)) * (1 - w) + Math.log(Math.max(0.05, far.h - YT + 0.05)) * w) + YT - 0.05; // heights measured from below the throat, so both stay positive
    const tx = close.x * (1 - w) + far.x * w, tz = close.z * (1 - w) + far.z * w;
    const kf = force ? 1 : 1 - Math.exp(-dt * 6);
    eye.x += (tx - eye.x) * kf; eye.z += (tz - eye.z) * kf; eye.h += (h - eye.h) * kf;
    if (!Number.isFinite(eye.x + eye.z + eye.h)) { eye.x = tx; eye.z = tz; eye.h = h; } // last guard: a bad number must never stick
    camera.position.set(eye.x, eye.h, eye.z); camera.lookAt(eye.x, eye.h - 1, eye.z);
    camera.near = Math.max(0.02, (eye.h - 0.3) * 0.2); camera.far = eye.h + 3; camera.updateProjectionMatrix();
  }

  const Qb = new THREE.Quaternion(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
  function frame(run, dt, force) {
    const p = run.p;
    ball.position.set(p.x, p.y, p.z);
    const w = Math.hypot(run.spin.x, run.spin.z); if (w > 1e-4) { ax.set(run.spin.x / w, 0, run.spin.z / w); Qb.setFromAxisAngle(ax, w * dt); ball.quaternion.premultiply(Qb); }
    ground(p.x, p.z, g1); const gy = g1.y, hgt = Math.max(0, p.y - BALL_R - gy);
    // plumb shadow: tight when touching, wide and faint high up
    const ps = BALL_R * (1.5 + hgt * 9); plumb.scale.set(ps, ps, 1); plumb.position.set(p.x, gy + 0.0008, p.z); plumb.material.opacity = 0.55 / (1 + hgt * 25);
    // sun shadow: along the sun's bearing, longer as the sun drops (capped so a raking sun does not throw it off screen)
    const e = Math.max(SUN.el, 4) * DEG, a = SUN.az * DEG, len = Math.min(8, 1 / Math.tan(e));
    const off = (BALL_R + hgt) * len; sunShadow.position.set(p.x - Math.sin(a) * off, gy + 0.001, p.z + Math.cos(a) * off);
    sunShadow.rotation.set(-Math.PI / 2, 0, -a); sunShadow.scale.set(BALL_R * 2.1, BALL_R * (2.1 + 1.6 * len), 1); sunShadow.material.opacity = 0.42 * sun.shadow.intensity / (1 + hgt * 20);
    stampTo(p.x, p.z, run.onGround && run.state === 'play', run.dig);
    updateEye(run, dt, force);
    const far = sstep(2.5, 9, eye.h); glint.material.opacity = far * 0.9; const gs = eye.h * 0.012; glint.scale.set(gs, gs, 1); glint.position.set(p.x, p.y + 0.02, p.z);
    renderer.render(scene, camera);
  }
  function resize() { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  function warm(run) { renderer.compile(scene, camera); updateEye(run, 0, true); renderer.render(scene, camera); }
  return { renderer, scene, camera, frame, setSun, SUN, eye, clearTracks, resetLast: () => { last = null; }, warm, land, verts: nV, tris: idx.length / 3 };
}
