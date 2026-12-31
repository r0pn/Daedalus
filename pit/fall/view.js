// Leg 1's picture under the board: the dark, the floating night mountain in blue moonlight. The board itself is drawn by the engine
// (view/stage.js, boardView.js, its abyss shot); this scene is drawn with the engine stage's own renderer once the abyss shot has ended.
import * as THREE from 'three';
import { MT, EDGE, BALL_R, mountain, SNOW, ROCK, ICE, islandR, HY, SN, MG, IN, NG, CELL, nodeX, nodeZ, buildWorld } from './world.js';
import { LOOK } from '@engine/view/look.js';
import { PIC } from '@engine/view/assets.js';

const DEG = Math.PI / 180;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export function makeView(el, renderer) { // renderer: the engine stage's
  const scene = new THREE.Scene(); const bg = new THREE.Color(0x000000); scene.background = bg;
  const fog = new THREE.FogExp2(0x0a1426, 0.0); scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(36, el.clientWidth / el.clientHeight, 0.01, 80);
  const tl = new THREE.TextureLoader();
  let HOLE = { x: 0, z: 0 }; // the hole the ball came down (metres), set by enter()

  // ---- the massif, in two levels of detail (robert: "you will solve with LOD"): the whole island at 24 mm, always drawn (it is what the
  // fall shows), and round the ball a patch at the world's own 6 mm, rebuilt as the ball travels; the coarse level gives way under it.
  // Nodes outside the jagged outline are pulled onto it and hung down, so the island has a clean cut edge.
  buildWorld();
  const C = new THREE.Color(), Sy = (k) => HY[k] + SN[k];
  function fillNode(i, j, st, P, Nn, Cc, Sw, Ic, q) {
    i = Math.max(st, Math.min(NG - 1 - st, i)); j = Math.max(st, Math.min(NG - 1 - st, j)); const k = j * NG + i; let x = nodeX(i), z = nodeZ(j), y = Sy(k), out = !IN[k];
    if (out) { const dx = x - MT.x, dz = z - MT.z, a = Math.atan2(dx, -dz), Ri = islandR(a) - 0.0005; x = MT.x + Math.sin(a) * Ri; z = MT.z - Math.cos(a) * Ri; const g = {}; mountain(MT.x + Math.sin(a) * (Ri - CELL), MT.z - Math.cos(a) * (Ri - CELL), g); y = (g.edge ? MT.top - MT.H : g.y) - 0.35; }
    P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z;
    const gx = (Sy(k + st) - Sy(k - st)) / (2 * st * CELL), gz = (Sy(k + st * NG) - Sy(k - st * NG)) / (2 * st * CELL), il = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    if (out) { Nn[q * 3] = 0; Nn[q * 3 + 1] = 0.2; Nn[q * 3 + 2] = 0; } else { Nn[q * 3] = -gx * il; Nn[q * 3 + 1] = il; Nn[q * 3 + 2] = -gz * il; }
    const sn = SN[k], sw = out ? 0 : sstep(0.003, 0.014, sn), ice = MG[k] === ICE && !out ? 1 : 0; Sw[q] = sw; Ic[q] = ice;
    // rock: strata by height, colder and darker in the gullies, a little warmth of lichen here and there
    const yy = HY[k], st1 = 0.5 + 0.5 * Math.sin(yy * 45 + Math.sin(x * 3.1 + z * 2.3) * 2.0 + Math.sin(x * 11.3 - z * 9.1) * 1.5) * (1 - sw), li = Math.max(0, Math.sin(x * 23.1 + z * 17.7) * Math.sin(x * 5.3 - z * 7.9));
    const rr = 0.36 + 0.10 * st1 + 0.05 * li, rg = 0.355 + 0.09 * st1 + 0.03 * li, rb = 0.37 + 0.08 * st1 - 0.02 * li;
    const deep = sstep(0.02, 0.07, sn); // deep powder a touch bluer in its hollows
    C.setRGB(ice ? 0.62 : rr + (0.93 - deep * 0.04 - rr) * sw, ice ? 0.74 : rg + (0.95 - deep * 0.02 - rg) * sw, ice ? 0.82 : rb + (0.99 - rb) * sw, THREE.SRGBColorSpace);
    Cc[q * 3] = C.r; Cc[q * 3 + 1] = C.g; Cc[q * 3 + 2] = C.b;
    return out;
  }
  function makeLevel(nx, nz, maxV) {
    const g = new THREE.BufferGeometry(), V = maxV || nx * nz;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('aSnow', new THREE.BufferAttribute(new Float32Array(V), 1)); g.setAttribute('aIce', new THREE.BufferAttribute(new Float32Array(V), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array((nx - 1) * (nz - 1) * 6), 1)); return g;
  }
  function buildLevel(g, i0, j0, nx, nz, st) {
    const P = g.attributes.position.array, Nn = g.attributes.normal.array, Cc = g.attributes.color.array, Sw = g.attributes.aSnow.array, Ic = g.attributes.aIce.array, ix = g.index.array;
    const outA = new Uint8Array(nx * nz);
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const q = b * nx + a, i = i0 + a * st, j = j0 + b * st;
      if (i < 0 || j < 0 || i >= NG || j >= NG) { outA[q] = 2; P[q * 3 + 1] = -60; continue; } outA[q] = fillNode(i, j, st, P, Nn, Cc, Sw, Ic, q) ? 1 : 0; }
    let n = 0;
    for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const q = b * nx + a, q1 = q + 1, q2 = q + nx, q3 = q2 + 1;
      if (outA[q] && outA[q1] && outA[q2] && outA[q3]) continue; if ((outA[q] | outA[q1] | outA[q2] | outA[q3]) & 2) continue;
      if (Math.abs(P[q * 3 + 1] - P[q3 * 3 + 1]) < Math.abs(P[q1 * 3 + 1] - P[q2 * 3 + 1])) { ix[n++] = q; ix[n++] = q2; ix[n++] = q3; ix[n++] = q; ix[n++] = q3; ix[n++] = q1; } // split each cell along its flatter diagonal (a fixed split saws steep edges into teeth)
      else { ix[n++] = q; ix[n++] = q2; ix[n++] = q1; ix[n++] = q1; ix[n++] = q2; ix[n++] = q3; } }
    g.setDrawRange(0, n); for (const k of ['position', 'normal', 'color', 'aSnow', 'aIce']) g.attributes[k].needsUpdate = true; g.index.needsUpdate = true;
    g.computeBoundingSphere();
  }
  const CS = 4, NCx = Math.floor((NG - 1) / CS) + 1, geoC = makeLevel(NCx, NCx); buildLevel(geoC, 0, 0, NCx, NCx, CS);
  const PW = 1.5, PH = 2.1, PNx = Math.round(PW / CELL) + 1, PNz = Math.round(PH / CELL) + 1, geoF = makeLevel(PNx, PNz); geoF.setDrawRange(0, 0);
  const patch = { i0: -9999, j0: 0, cx: 1e9, cz: 1e9 };
  const uPatch = { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) };
  function placePatch(x, z, force) {
    if (!force && Math.abs(x - patch.cx) < PW * 0.22 && Math.abs(z - patch.cz) < PH * 0.22) return false;
    const i0 = Math.round((x - PW / 2 - nodeX(0)) / CELL), j0 = Math.round((z - PH / 2 - nodeZ(0)) / CELL); if (i0 === patch.i0 && j0 === patch.j0) return false;
    patch.i0 = i0; patch.j0 = j0; patch.cx = nodeX(i0) + PW / 2; patch.cz = nodeZ(j0) + PH / 2; buildLevel(geoF, i0, j0, PNx, PNz, 1);
    const m = CS * CELL * 1.5; uPatch.value.set(nodeX(i0) + m, nodeZ(j0) + m, nodeX(i0 + PNx - 1) - m, nodeZ(j0 + PNz - 1) - m);
    return true;
  }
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
  function makeMat(coarse) { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 }); mat.userData.coarse = coarse;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.uniforms.uPatch = mat.userData.coarse ? uPatch : { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSnow; attribute float aIce; varying float vSnow; varying float vIce; varying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSnow = aSnow; vIce = aIce; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uTrack; uniform vec3 uT0; uniform float uTex; uniform vec3 uMoon; uniform float uSpark; uniform vec4 uPatch; varying float vSnow; varying float vIce; varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float relief(vec2 p){ float snow = vn(p * 40.0) * 0.35 + vn(p * 130.0) * 0.15 + sin(dot(p, vec2(0.8, 0.6)) * 90.0 + vn(p * 6.0) * 5.0) * 0.08; float rock = vn(p * 60.0) * 0.5 + vn(p * 200.0) * 0.3 - abs(vn(p * 18.0) * 2.0 - 1.0) * 0.6; return mix(rock, snow, vSnow); }
float trackAt(vec2 p){ return texture2D(uTrack, (p - uT0.xy) / uT0.z).r; }`)
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (vW.x > uPatch.x && vW.x < uPatch.z && vW.z > uPatch.y && vW.z < uPatch.w) discard; // the fine patch is drawn here`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.22, vIce); // wind ice: glassy`)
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
  vec3 cell = floor(vec3(vW.xz * 2200.0, dot(floor(cameraPosition * 40.0), vec3(1.0, 57.0, 113.0)))); vec3 q3 = fract(cell * vec3(0.1031, 0.1030, 0.0973)); q3 += dot(q3, q3.yxz + 33.33); float hsh = fract((q3.x + q3.y) * q3.z);
  vec3 vdir = normalize(cameraPosition - vW); vec3 hv = normalize(vdir + uMoon); float facing = pow(max(dot(normal, (viewMatrix * vec4(hv, 0.0)).xyz), 0.0), 6.0);
  float spark = step(0.9985, hsh) * facing * vSnow * (1.0 - tk) * uSpark;
  outgoingLight += vec3(0.85, 0.92, 1.0) * spark * 2.5;
}
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => (coarse ? 'mtC' : 'mtF'); return mat; }

  const mtnC = new THREE.Mesh(geoC, makeMat(true)), mtnF = new THREE.Mesh(geoF, makeMat(false)); mtnC.receiveShadow = mtnC.castShadow = true; mtnF.receiveShadow = mtnF.castShadow = true; mtnC.frustumCulled = false; mtnF.frustumCulled = false; scene.add(mtnC, mtnF);
  { // the coarse level casts no shadow under the patch either (the patch casts its own, finer)
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (sh) => { sh.uniforms.uPatch = uPatch;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uPatch; varying vec3 vW;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vW.x > uPatch.x && vW.x < uPatch.z && vW.z > uPatch.y && vW.z < uPatch.w) discard;'); };
    mtnC.customDepthMaterial = dm; }
  // the floating mountain's underside: dark rock tapering to a point below
  let underside = null;
  { const g2 = new THREE.ConeGeometry(MT.R * 1.02, MT.under, 128, 16, true); const p2 = g2.attributes.position;
    for (let i = 0; i < p2.count; i++) { const x = p2.getX(i), y = p2.getY(i), z = p2.getZ(i), k = (y / MT.under + 0.5); const n = 1 + 0.12 * Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.7) * k; p2.setXYZ(i, x * n, y, z * n); }
    g2.computeVertexNormals(); const m = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: 0x232634, roughness: 0.95 })); m.rotation.x = Math.PI; m.position.set(MT.x, MT.top - MT.H - 0.3 - MT.under / 2, MT.z); scene.add(m); underside = m; }

  // ---- night sky and stars (only drawn once the board is behind)
  const skyU = { uTop: { value: new THREE.Color(0x02060f) }, uLow: { value: new THREE.Color(0x13264a) }, uDay: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uTop; uniform vec3 uLow; uniform float uDay; varying vec3 vD; void main(){ float y = vD.y; vec3 night = mix(uLow, uTop, smoothstep(-0.2, 0.7, y)); vec3 day = mix(vec3(0.93, 0.95, 0.98), vec3(0.55, 0.72, 0.92), smoothstep(-0.3, 0.8, y)); gl_FragColor = vec4(mix(night, day, uDay), 1.0); }' }));
  scene.add(sky);
  const stars = (() => { const n = 1600, p = new Float32Array(n * 3); let s = 7; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const u = rn() * 2 - 1, a = rn() * Math.PI * 2, r = Math.sqrt(1 - u * u); p[i * 3] = Math.cos(a) * r * 55; p[i * 3 + 1] = u * 55; p[i * 3 + 2] = Math.sin(a) * r * 55; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); return new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false })); })();
  scene.add(stars);
  // falling specks in the dark: what tells you that you are still falling
  const SP = 300, spP = new Float32Array(SP * 3); const specks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xbfc8d8, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  specks.geometry.setAttribute('position', new THREE.BufferAttribute(spP, 3)); specks.frustumCulled = false; scene.add(specks);
  { let s = 3; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < SP; i++) { spP[i * 3] = (rn() - 0.5) * 1.2; spP[i * 3 + 1] = rn() * 3; spP[i * 3 + 2] = (rn() - 0.5) * 1.2; } }

  // ---- light: the moon (its key casts the mountain's shadows) and a cold fill
  const key = new THREE.DirectionalLight(0xffffff, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.004; scene.add(key, key.target);
  const fill = new THREE.HemisphereLight(0xb8c8ff, 0x3a4458, 1.3); scene.add(fill); // night sky fill: the shaded rock stays readable, cold
  const MOON = { el: 18, az: 315 }; // low moon: long blue shadows across the spurs
  let lightStage = '', expo = 1; const moonDir = new THREE.Vector3(0, 1, 0), shadowC = { x: MT.x, z: MT.z, half: MT.R * 1.25 };
  // the moon's shadow picture covers the whole island while you fall onto it, then a 3 m square round the ball (finer), moved with the patch
  function shadowAt(x, z, half) { shadowC.x = x; shadowC.z = z; shadowC.half = half; const g = {}; mountain(x, z, g); const y = g.edge ? MT.top - MT.H : g.y;
    key.position.set(x, y, z).addScaledVector(moonDir, 12); key.target.position.set(x, y, z); key.target.updateMatrixWorld();
    const c = key.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.5; c.far = 30; c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; }
  function setLight(stage) {
    lightStage = stage;
    { // the moon: cold, from where you put it
      const e = MOON.el * DEG, a = MOON.az * DEG, d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
      moonDir.copy(d); shadowAt(shadowC.x, shadowC.z, shadowC.half);
      const low = 1 - sstep(5, 35, MOON.el);
      key.color.setRGB(0.72, 0.82, 1.0, THREE.SRGBColorSpace); key.intensity = 3.0 - 0.4 * low; key.shadow.radius = 10 + 6 * low; key.shadow.intensity = 0.72 - 0.2 * low; // never hard: wide soft edge, and the shade keeps sky light
      fill.color.setRGB(0.50, 0.56, 0.78, THREE.SRGBColorSpace); fill.groundColor.setRGB(0.10, 0.12, 0.18, THREE.SRGBColorSpace); fill.intensity = 1.0 + 0.4 * low; expo = 1.0 + 0.3 * low;
      U.uMoon.value.copy(d);
    }
    renderer.shadowMap.needsUpdate = true;
  }
  function setMoon(el, az) { MOON.el = el; MOON.az = az; if (lightStage === 'night') setLight('night'); }
  setLight('night');

  // ---- the ball: warm cast bronze; it mirrors a warm room on the board and the night sky below
  const pm = new THREE.PMREMGenerator(renderer);
  const envOf = (top, low, gnd) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: new THREE.Color(top) }, l: { value: new THREE.Color(low) }, g: { value: new THREE.Color(gnd) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 t; uniform vec3 l; uniform vec3 g; varying vec3 vP; void main(){ float y = normalize(vP).y; gl_FragColor = vec4(y > 0.0 ? mix(l, t, smoothstep(0.0, 0.8, y)) : g, 1.0); }' }))); return pm.fromScene(s, 0.02).texture; };
  const envNight = envOf(0x0b1630, 0x3b5684, 0xcfdcf0);
  // the engine's bronze (view/look.js LOOK.bronze: its colour, roughness and cast-skin bump), mirroring the night instead of the box
  const LB = LOOK.bronze, bb = tl.load(PIC[LB.bump]); bb.wrapS = bb.wrapT = THREE.RepeatWrapping;
  const ballMat = new THREE.MeshStandardMaterial({ color: LB.color, metalness: LB.metal, roughness: LB.rough, envMap: envNight, bumpMap: bb, bumpScale: LB.bumpScale });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), ballMat); ball.castShadow = false; ball.receiveShadow = true; /* its shadow is the soft moon blob: in the shadow map it came out crisp (Mac 1604) */ scene.add(ball);
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const moonBlob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: 0x040814, opacity: 0.45, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(moonBlob);
  const plumb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: 0x06080f, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); plumb.rotation.x = -Math.PI / 2; scene.add(plumb);

  // ---- the eye
  const eye = { pos: new THREE.Vector3(0, -0.006, 0.003), look: new THREE.Vector3(0, -1, 0), mode: 'close', pull: 0, f: new THREE.Vector3(0, 0, -1) }; // f: where the eye faces, flat; the page turns the tilt by it
  const tp = new THREE.Vector3(), tl2 = new THREE.Vector3();
  // The eye looks straight down, north up, as over the maze (robert Dec 31: 'only from top view'), at a fixed height over the ball, so the
  // ball keeps the size it has on the board. Falling, the island comes up out of the dark under you and grows; dropping off a ledge the eye
  // follows a little late, so the ball shrinks for a moment as it falls away (with its shadow, that is the height read from above).
  const EYE_H = { close: 0.55, far: 1.4 };
  function aim(run, dt, force) {
    const p = run.p, st = run.stage, ft = run.t - run.fallT; eye.pull += ((st === 'mountain' ? Math.min(2, run.speed) * 0.45 : 0) - eye.pull) * (1 - Math.exp(-dt * 1.5)); const h = (EYE_H[eye.mode] || EYE_H.close) + eye.pull + (st === 'fall' ? Math.min(7, Math.max(0, p.y - MT.top - 0.5) * 0.65) : 0); // falling, the eye stays high so the whole island grows under you, and comes down to the ball as you land // pulls out with speed, so you see what comes
    let kx = force ? 1 : 1 - Math.exp(-dt * 10), ky = force ? 1 : 1 - Math.exp(-dt * (st === 'fall' || st === 'sky' ? 20 : 4));
    if (st === 'fall' && ft < 1.0) { const e = sstep(0, 1.0, ft); tp.set(mix(HOLE.x, p.x, e), mix(-0.006, p.y + h, e), mix(HOLE.z, p.z, e)); kx = ky = 1; } // from the hole's mouth, where the engine's abyss shot left the eye
    else tp.set(p.x, p.y + h, p.z);
    eye.pos.x += (tp.x - eye.pos.x) * kx; eye.pos.z += (tp.z - eye.pos.z) * kx; eye.pos.y += (tp.y - eye.pos.y) * ky;
    if (eye.pos.y < p.y + 0.06) eye.pos.y = p.y + 0.06; // never down to the ball
    eye.f.set(0, 0, -1);
    camera.position.copy(eye.pos); camera.up.set(0, 0, -1); camera.lookAt(eye.pos.x, eye.pos.y - 1, eye.pos.z); camera.near = 0.01; camera.far = 80; camera.updateProjectionMatrix();
  }

  const Qb = new THREE.Quaternion(), ax = new THREE.Vector3(), gg = {};
  function frame(run, dt, force) {
    const p = run.p, st = run.stage, ft = run.t - run.fallT;
    // what is drawn and how it is lit, per stage; the light changes only deep in the dark
    const night = true;
    specks.material.opacity = st === 'fall' ? 0.55 * sstep(0.2, 1.0, ft) * (1 - sstep(MT.top + 3, MT.top + 1, p.y)) : 0;
    if (specks.material.opacity > 0) { for (let i = 0; i < SP; i++) { let y = spP[i * 3 + 1]; if (y + specks.position.y > p.y + 1.5) y -= 3; spP[i * 3 + 1] = y; } specks.position.set(p.x, Math.floor(p.y / 3) * 3, p.z); specks.geometry.attributes.position.needsUpdate = true; }
    // fog and sky: night haze round the mountain; off the edge, the haze brightens toward day (the clouds come next)
    const day = st === 'sky' ? sstep(0, 1.6, run.t - run.edgeT) : 0;
    const dark = st === 'fall' ? 1 - sstep(MT.top + 13, MT.top + 7, p.y) : 0; // the fall is black until the peak comes up out of it
    skyU.uDay.value = day; fog.density = night ? mix(mix(0.05, 1.6, dark), 0.6, day) : 0; fog.color.setRGB(mix(0.02, 0.9, day) * (1 - dark), mix(0.045, 0.93, day) * (1 - dark), mix(0.10, 0.97, day) * (1 - dark));
    bg.setRGB(night ? fog.color.r : 0, night ? fog.color.g : 0, night ? fog.color.b : 0);
    ball.position.set(p.x, p.y, p.z);
    if (underside) underside.visible = st !== 'sky'; // off the edge it drew as a fan of bright slivers in the day haze (Mac 1604)
    const w = Math.hypot(run.spin.x, run.spin.z); if (w > 1e-4) { ax.set(run.spin.x / w, 0, run.spin.z / w); Qb.setFromAxisAngle(ax, w * dt); ball.quaternion.premultiply(Qb); }
    // plumb shadow on the mountain: tight when touching, wide and faint high above (reads the landing while falling)
    if (night && st !== 'sky') { mountain(p.x, p.z, gg); if (!gg.edge) { const h = Math.max(0, p.y - BALL_R - gg.y); const s = BALL_R * (1.8 + h * 6); plumb.visible = true; plumb.scale.set(s, s, 1); plumb.position.set(p.x, gg.y + 0.002, p.z); plumb.material.opacity = 0.5 / (1 + h * 3);
      // the moon's shadow of the ball, stretched by a low moon (the shadow map is drawn once per moon, so the ball's own is a soft blob)
      const e = Math.max(MOON.el, 4) * DEG, a = MOON.az * DEG, len = Math.min(6, 1 / Math.tan(e)), off = (BALL_R + h) * len; moonBlob.visible = true;
      moonBlob.position.set(p.x - Math.sin(a) * off, gg.y + 0.0025, p.z + Math.cos(a) * off); moonBlob.rotation.set(-Math.PI / 2, 0, -a); moonBlob.scale.set(BALL_R * 2.2, BALL_R * (2.2 + 1.8 * len), 1); moonBlob.material.opacity = 0.42 / (1 + h * 8);
    } else { plumb.visible = false; moonBlob.visible = false; } } else { plumb.visible = false; moonBlob.visible = false; }
    if (st === 'mountain' && run.onGround) stampLine(p.x, p.z, (run.dig ? 1.0 : 0.8) * 2 * BALL_R * (1 + 1.2 * Math.min(1, run.snow / 0.05)), run.dig ? 1 : 0.7); else last = null;
    for (const e of run.events) if (e.kind === 'catch') { last = null; const w2 = BALL_R * 6; M4.makeScale(w2, w2, 1).setPosition(e.x, e.z, 0); stamps.setMatrixAt(0, M4); amt[0] = 1; stamps.count = 1; stamps.instanceMatrix.needsUpdate = true; stamps.geometry.attributes.aAmt.needsUpdate = true; renderer.autoClear = false; renderer.setRenderTarget(trackRT); renderer.render(stampScene, stampCam); renderer.setRenderTarget(null); renderer.autoClear = true; }
    if (st === 'mountain' || (st === 'fall' && p.y < MT.top + 4)) { if (placePatch(p.x, p.z)) shadowAt(patch.cx, patch.cz, 1.6); }
    else if (shadowC.half < 2) shadowAt(MT.x, MT.z, MT.R * 1.25);
    aim(run, dt, force);
    renderer.toneMappingExposure = expo; renderer.render(scene, camera);
  }
  // the engine stage keeps the canvas full screen; under the board we draw at no more than 2 pixels a point (the mountain is heavy)
  function enter(hole) { HOLE = hole; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(el.clientWidth || innerWidth, el.clientHeight || innerHeight, false); camera.aspect = (el.clientWidth || innerWidth) / (el.clientHeight || innerHeight); setLight('night'); eye.pos.set(hole.x, -0.006, hole.z + 0.003); eye.look.set(hole.x, -1, hole.z); eye.f.set(0, 0, -1); }
  addEventListener('resize', () => { camera.aspect = (el.clientWidth || innerWidth) / (el.clientHeight || innerHeight); camera.updateProjectionMatrix(); });
  function warm(run) { // compile the mountain before play so its first frame costs nothing
    const ex = renderer.toneMappingExposure; renderer.compile(scene, camera); renderer.toneMappingExposure = ex; }
  return { renderer, scene, camera, frame, setMoon, MOON, eye, clearTracks, resetLast: () => { last = null; }, warm, enter, tris: () => (geoC.drawRange.count + geoF.drawRange.count) / 3, placePatch, patch };
}
