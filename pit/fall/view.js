// Leg 1's picture under the board: the dark, the floating night mountain in blue moonlight. The board itself is drawn by the engine
// (view/stage.js, boardView.js, its abyss shot); this scene is drawn with the engine stage's own renderer once the abyss shot has ended.
import * as THREE from 'three';
import { MT, EDGE, BALL_R, BOX, BOXES, mountain, sampleAt, getTile, hasTile, mountainSoft, madeHere, warmTiles, requestTile, tileWorkers, TS, CELL, CAP, EXIT, islandR } from './world.js';
import { makeExtras } from './extras.js';
import { LOOK } from '@engine/view/look.js';
import { FN, funnelAt } from './funnel.js';
import { PIC } from '@engine/view/assets.js';

const DEG = Math.PI / 180;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export function makeView(el, renderer) { // renderer: the engine stage's
  const scene = new THREE.Scene(); const bg = new THREE.Color(0x000000); scene.background = bg;
  const fog = new THREE.FogExp2(0x0a1426, 0.0); scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(36, el.clientWidth / el.clientHeight, 0.01, 400); camera.rotation.order = 'YXZ';
  const tl = new THREE.TextureLoader();
  let HOLE = { x: 0, z: 0 }; // the hole the ball came down (metres), set by enter()
  let ballRef = null, boxMeshes = []; // the ball's material, once made (its sky in the mirror changes with the light)
  const U = { uMoon: { value: new THREE.Vector3(0, 1, 0) }, uSpark: { value: 1 }, uDrop: { value: 0 } };

  // ---- the massif (robert: "you will solve with LOD"): five nested square levels round the ball, 6 mm, 24 mm, 96 mm, 38 cm cells (193
  // nodes a side each) and the whole island at 1.5 m. Each level keeps its heights in a picture addressed round and round (a toroid): when
  // the ball moves on, only the strip of nodes it moved into is worked out (the 6 mm level reads the world's tiles, the others the same
  // noise, coarser), and the level moves once its strip is done. The shader lifts a flat grid by the picture and lights it. A level is not
  // drawn where the next finer one is (with a little overlap, so no cracks).
  const NL = 193, LEV = [];
  const LS = [CELL, CELL * 4, CELL * 16, CELL * 64];
  const smp = {};
  function nodeData(L, I, J, D, k) { // level L's node (I, J) (from the summit, in its own cells) into D at k: surface y, snow, ground
    const s = L < 4 ? LS[L] : CELL * 256, x = MT.x + I * s, z = MT.z + J * s;
    if (L === 0) { const gi = I + Math.round(EDGE / CELL), gj = J + Math.round(EDGE / CELL), ti = Math.floor(gi / TS), tj = Math.floor(gj / TS);
      if (gi < 0 || gj < 0 || gi >= 2 * EDGE / CELL || gj >= 2 * EDGE / CELL) { D[k] = MT.top - MT.H - 3; D[k + 1] = 0; D[k + 2] = 1; D[k + 3] = 1; return; }
      if (tileWorkers() && !requestTile(ti, tj)) return false; /* not made yet: this level waits for it (the coarser level shows meanwhile) */
      const t = getTile(ti, tj), q = (gj - tj * TS) * (TS + 1) + (gi - ti * TS); D[k] = t.IN[q] ? t.HY[q] + t.SN[q] : MT.top - MT.H - 3; D[k + 1] = t.SN[q]; D[k + 2] = t.MG[q]; D[k + 3] = t.IN[q] ? 0 : 1; return; }
    if (L === 1) { const gi = I * 4 + Math.round(EDGE / CELL), gj = J * 4 + Math.round(EDGE / CELL), ti = Math.floor(gi / TS), tj = Math.floor(gj / TS);
      if (gi >= 0 && gj >= 0 && hasTile(ti, tj)) { const t = getTile(ti, tj), q = (gj - tj * TS) * (TS + 1) + (gi - ti * TS); D[k] = t.IN[q] ? t.HY[q] + t.SN[q] : MT.top - MT.H - 3; D[k + 1] = t.SN[q]; D[k + 2] = t.MG[q]; D[k + 3] = t.IN[q] ? 0 : 1; return; } }
    sampleAt(x - MT.x, z - MT.z, L === 1 ? 2 : L === 2 ? 2 : L === 3 ? 1 : 0, smp);
    if (smp.edge) { const dx = x - MT.x, dz = z - MT.z, rr = Math.hypot(dx, dz) || 1, Ri = islandR(Math.atan2(dx, -dz)) - 0.05; sampleAt(dx / rr * Ri, dz / rr * Ri, L === 3 ? 1 : 0, smp); D[k] = smp.y; D[k + 1] = smp.snow; D[k + 2] = smp.mat; D[k + 3] = 1; return; } // off the island: the rim's own height (dropping 3 m drew the outline as a row of teeth on the coarse levels, studio Jan 1)
    D[k] = smp.y; D[k + 1] = smp.snow; D[k + 2] = smp.mat; D[k + 3] = smp.edge ? 1 : 0;
  }
  const VS_HEAD = `uniform sampler2D uH; uniform ivec2 uO; uniform float uS; uniform vec2 uC; uniform int uN; uniform float uDrop;
ivec2 twr(ivec2 g){ return ivec2(((g.x % uN) + uN) % uN, ((g.y % uN) + uN) % uN); }
vec4 HH(ivec2 a){ a = clamp(a, ivec2(0), ivec2(uN - 1)); return texelFetch(uH, twr(uO + a), 0); }`;
  const VS_BEGIN = `ivec2 la = ivec2(position.xz + 0.5); vec4 h0 = HH(la);
vec3 transformed = vec3(uC.x + float(uO.x + la.x) * uS, h0.r + uDrop, uC.y + float(uO.y + la.y) * uS);`;
  const VS_NORMAL = `ivec2 la_ = ivec2(position.xz + 0.5);
float hxa = HH(la_ + ivec2(1, 0)).r, hxb = HH(la_ - ivec2(1, 0)).r, hza = HH(la_ + ivec2(0, 1)).r, hzb = HH(la_ - ivec2(0, 1)).r;
vec3 objectNormal = normalize(vec3(-(hxa - hxb) / (2.0 * uS), 1.0, -(hza - hzb) / (2.0 * uS)));`;
  function makeMat(lev) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, color: 0xffffff });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, lev.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS_HEAD + '\nvarying float vSnow; varying float vIce; varying float vRock; varying float vOut; varying float vDeep; varying float vPack; varying vec3 vW;')
        .replace('#include <beginnormal_vertex>', VS_NORMAL)
        .replace('#include <begin_vertex>', VS_BEGIN + '\nvSnow = smoothstep(0.003, 0.014, h0.g) * (1.0 - h0.a); if (h0.b > 0.5 && h0.b < 1.5) vSnow *= ' + (lev.L < 2 ? '0.18' : '0.6') + '; /* studio Jan 1: rock read exactly as snow (fully only on the fine levels: on 38 cm cells a per-node switch drew checkerboards) (it is slow: it must show) */ vDeep = smoothstep(0.02, 0.055, h0.g); vPack = h0.b > 2.5 && h0.b < 3.5 ? ' + (lev.L >= 2 ? '0.3' : '1.0') + ' : 0.0; /* on the 96 mm levels and coarser the packed drifts are barely tinted: a per-node switch drew them as stepped patches in the last second of the fall (Mac, 1312 and 1444) */ vIce = h0.b > 1.5 && h0.b < 2.5 ? 1.0 : 0.0; vRock = h0.r - h0.g; vOut = h0.a;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uMoon; uniform float uSpark; uniform vec4 uHole; uniform float uDrop; varying float vSnow; varying float vIce; varying float vRock; varying float vOut; varying float vDeep; varying float vPack; varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float relief(vec2 p){ float snow = vn(p * 3.0) * 1.2 + vn(p * 9.0) * 0.9 + vn(p * 40.0) * 0.35 + vn(p * 130.0) * 0.15 + sin(dot(p, vec2(0.8, 0.6)) * 90.0 + vn(p * 6.0) * 5.0) * 0.08; float rock = vn(p * 60.0) * 0.9 + vn(p * 200.0) * 0.5 - abs(vn(p * 18.0) * 2.0 - 1.0) * 1.2; snow *= 1.0 + 0.8 * vDeep - 0.6 * vPack; return mix(rock, snow, vSnow); }`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (vW.x > uHole.x && vW.x < uHole.z && vW.z > uHole.y && vW.z < uHole.w) discard; // the finer level is drawn here
if (vOut > 0.5) discard; // off the island`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.22, vIce); // wind ice: glassy`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ // rock: strata by height (big bands and fine ones), colder in the gullies, a little lichen; snow over it; wind ice; the cut edge dark
  float yy = vRock - uDrop; vec2 p = vW.xz;
  float st1 = 0.5 + 0.5 * sin(yy * 4.5 + sin(p.x * 0.31 + p.y * 0.23) * 2.0 + sin(p.x * 1.13 - p.y * 0.91) * 1.5) * 0.7 + 0.15 * sin(yy * 45.0 + sin(p.x * 3.1 + p.y * 2.3) * 2.0);
  float li = max(0.0, sin(p.x * 2.31 + p.y * 1.77) * sin(p.x * 0.53 - p.y * 0.79));
  vec3 rock = vec3(0.25 + 0.10 * st1 + 0.05 * li, 0.225 + 0.08 * st1 + 0.03 * li, 0.215 + 0.06 * st1 - 0.02 * li); // warm dark stone, banded
  float fr = vn(p * 7.0) * 0.6 + vn(p * 31.0) * 0.4; rock = mix(rock, vec3(0.70, 0.74, 0.80), smoothstep(0.55, 0.85, fr) * 0.35); // frost caught in its cracks
  // snow: wind-packed lanes grey-blue with streaks down the wind; powder bright, deep powder brighter still and softly dimpled
  float streak = vn(vec2(dot(p, vec2(0.8, 0.6)) * 3.0, dot(p, vec2(-0.6, 0.8)) * 40.0));
  vec3 snow = mix(vec3(0.86, 0.90, 0.96), vec3(0.97, 0.98, 1.0), vDeep);
  snow = mix(snow, vec3(0.70, 0.76, 0.86) + 0.05 * streak, vPack);
  vec3 c = mix(rock, snow, vSnow);
  { /* grit on the snow: needles, grains and chips a third of the ball across, fixed to the ground, so the ground is seen to pass under the ball (the racing studio: at speed the screen was one flat field with nothing to pass) */
    float nearK = 1.0 - smoothstep(1.2, 4.5, length(cameraPosition - vW)); vec2 gp = p * 95.0 + vec2(vn(p * 9.0), vn(p * 9.0 + 5.0)) * 2.0, ci = floor(gp); float id = h21(ci); vec2 cf = fract(gp) - 0.5 - (vec2(h21(ci + 7.3), h21(ci - 3.1)) - 0.5) * 0.7;
    float grit = smoothstep(0.22, 0.08, length(cf * vec2(0.6 + id, 1.4 - id))) * step(0.78, id) * (0.4 + 0.6 * h21(ci + 1.7)); c = mix(c, c * 0.5, grit * nearK * vSnow * 0.8); }
  c = mix(c, vec3(0.62, 0.74, 0.82), vIce); c = mix(c, vec3(0.16, 0.17, 0.22), vOut);
  diffuseColor.rgb = pow(c, vec3(2.2)); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float e = 0.0012; vec2 p = vW.xz; float fade = 1.0 - smoothstep(1.0, 6.0, length(cameraPosition - vW)); float h0 = relief(p), hx = relief(p + vec2(e, 0.0)), hz = relief(p + vec2(0.0, e));
  vec2 gr = vec2(hx - h0, hz - h0) / e * 0.0022 * fade; /* snow's wind-worked mid relief too (a snowfield packed smooth read as a flat sheet) */
  vec3 dn = (viewMatrix * vec4(-gr.x, 0.0, -gr.y, 0.0)).xyz; normal = normalize(normal + dn); }`)
        .replace('#include <opaque_fragment>', `
{ // snow shimmer: tiny crystals catch the moon toward the eye; they change as the eye moves, so the slope twinkles
  vec3 cell = floor(vec3(vW.xz * 2200.0, dot(floor(cameraPosition * 40.0), vec3(1.0, 57.0, 113.0)))); vec3 q3 = fract(cell * vec3(0.1031, 0.1030, 0.0973)); q3 += dot(q3, q3.yxz + 33.33); float hsh = fract((q3.x + q3.y) * q3.z);
  vec3 vdir = normalize(cameraPosition - vW); vec3 hv = normalize(vdir + uMoon); float facing = pow(max(dot(normal, (viewMatrix * vec4(hv, 0.0)).xyz), 0.0), 6.0);
  float spark = step(0.9985, hsh) * facing * vSnow * uSpark * (1.0 - smoothstep(0.5, 2.0, length(cameraPosition - vW)));
  outgoingLight += vec3(0.85, 0.92, 1.0) * spark * 2.5;
}
#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'mtL' + lev.L; return mat;
  }
  function makeDepth(lev) {
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, lev.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS_HEAD + '\nvarying vec3 vW;').replace('#include <begin_vertex>', VS_BEGIN).replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHole; varying vec3 vW;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vW.x > uHole.x && vW.x < uHole.z && vW.z > uHole.y && vW.z < uHole.w) discard;'); };
    dm.customProgramCacheKey = () => 'mtD' + lev.L; return dm;
  }
  function gridGeo(n) { const g = new THREE.BufferGeometry(), P = new Float32Array(n * n * 3), ix = new Uint32Array((n - 1) * (n - 1) * 6); let m = 0;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const q = b * n + a; P[q * 3] = a; P[q * 3 + 2] = b; }
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const q = b * n + a, q1 = q + 1, q2 = q + n, q3 = q2 + 1; if ((a + b) & 1) { ix[m++] = q; ix[m++] = q2; ix[m++] = q1; ix[m++] = q1; ix[m++] = q2; ix[m++] = q3; } else { ix[m++] = q; ix[m++] = q2; ix[m++] = q3; ix[m++] = q; ix[m++] = q3; ix[m++] = q1; } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; }
  // the whole island at 1.5 m: made at once (it is what the fall shows first)
  const N4 = Math.ceil(2 * EDGE / (CELL * 256)) + 1;
  for (let L = 0; L < 5; L++) {
    const n = L < 4 ? NL : N4, D = new Float32Array(n * n * 4), tex = new THREE.DataTexture(D, n, n, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    const lev = { L, n, s: L < 4 ? LS[L] : CELL * 256, D, tex, O: [0, 0], pend: null, work: [], ready: false,
      U: { uH: { value: tex }, uO: { value: new THREE.Vector2(0, 0) }, uS: { value: L < 4 ? LS[L] : CELL * 256 }, uC: { value: new THREE.Vector2(MT.x, MT.z) }, uN: { value: n }, uHole: { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) } } };
    const mesh = new THREE.Mesh(gridGeo(n), makeMat(lev)); mesh.customDepthMaterial = makeDepth(lev); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false;
    lev.mesh = mesh; scene.add(mesh); LEV.push(lev);
  }
  const setO = (lev, O) => { lev.O = O; lev.U.uO.value = new THREE.Vector2(O[0], O[1]); };
  { const l4 = LEV[4], h = Math.floor(N4 / 2); setO(l4, [-h, -h]); for (let b = 0; b < N4; b++) for (let a = 0; a < N4; a++) { const I = -h + a, J = -h + b, k = ((((J % N4) + N4) % N4) * N4 + (((I % N4) + N4) % N4)) * 4; nodeData(4, I, J, l4.D, k); } l4.tex.needsUpdate = true; l4.ready = true; l4.mesh.visible = true; }
  // a level wants to sit centred on (cx, cz): if it has drifted an eighth off, it queues the strip of new nodes and moves when they are done
  function want(lev, cx, cz, force, again) { /* again: every node worked out afresh (the 24 mm level, once the tiles under it are made) */
    if (lev.L === 4) return;
    const s = lev.s, n = lev.n, step = 2, O = [Math.round(((cx - MT.x) / s - (n - 1) / 2) / step) * step, Math.round(((cz - MT.z) / s - (n - 1) / 2) / step) * step];
    if (lev.pend) return; // one move at a time
    if (lev.ready && Math.abs(O[0] - lev.O[0]) < n / 8 && Math.abs(O[1] - lev.O[1]) < n / 8 && !force) return;
    if (lev.ready && O[0] === lev.O[0] && O[1] === lev.O[1] && !again) return;
    // the nodes of the new window that the old one lacks, row by row
    const full = again || !lev.ready || Math.abs(O[0] - lev.O[0]) >= n || Math.abs(O[1] - lev.O[1]) >= n, rows = [];
    for (let b = 0; b < n; b++) { const J = O[1] + b; if (full || J < lev.O[1] || J >= lev.O[1] + n) rows.push([J, O[0], O[0] + n]); else {
      if (O[0] < lev.O[0]) rows.push([J, O[0], Math.min(lev.O[0], O[0] + n)]); if (O[0] + n > lev.O[0] + n) rows.push([J, Math.max(lev.O[0] + n, O[0]), O[0] + n]); } }
    lev.pend = O; lev.work = rows; lev.wi = 0; lev.wa = rows.length ? rows[0][1] : 0;
  }
  function work(budget) { // fill queued strips, finest first, for up to budget ms; a level whose strip is done moves
    const t0 = performance.now();
    for (const lev of LEV) { if (!lev.pend) continue; const n = lev.n, D = lev.D;
      while (lev.wi < lev.work.length) { const [J, a0, a1] = lev.work[lev.wi]; const jj = (((J % n) + n) % n) * n;
        let wait = false; for (let I = Math.max(lev.wa, a0); I < a1; I++) { if (nodeData(lev.L, I, J, D, (jj + (((I % n) + n) % n)) * 4) === false) { wait = true; break; } lev.wa = I + 1; if ((I & 15) === 0 && performance.now() - t0 > budget) return false; }
        if (wait) break; lev.wi++; lev.wa = lev.wi < lev.work.length ? lev.work[lev.wi][1] : 0; }
      if (lev.wi < lev.work.length) continue; setO(lev, lev.pend); lev.pend = null; lev.tex.needsUpdate = true; lev.ready = true; lev.mesh.visible = true; }
    return true;
  }
  function holes() { // each level gives way where the next finer one is ready
    for (let L = 1; L < 5; L++) { const lev = LEV[L], f = LEV[L - 1], h = lev.U.uHole.value;
      if (!f.ready) { h.set(1e9, 1e9, -1e9, -1e9); continue; } const m = lev.s * 1.5, x0 = MT.x + f.O[0] * f.s, z0 = MT.z + f.O[1] * f.s, x1 = x0 + (f.n - 1) * f.s, z1 = z0 + (f.n - 1) * f.s;
      h.set(x0 + m, z0 + m, x1 - m, z1 - m); } }
  const levelsReady = () => LEV.every((l) => l.ready && !l.pend);
  // the floating mountain's underside: dark rock tapering to a point below
  let underside = null;
  { const g2 = new THREE.ConeGeometry(MT.R * 1.05, MT.under, 128, 16, true); const p2 = g2.attributes.position;
    for (let i = 0; i < p2.count; i++) { const x = p2.getX(i), y = p2.getY(i), z = p2.getZ(i), k = (y / MT.under + 0.5); const n = 1 + 0.12 * Math.sin(x * 0.31 + y * 0.23) * Math.cos(z * 0.27) * k; p2.setXYZ(i, x * n, y, z * n); }
    g2.computeVertexNormals(); const m = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: 0x232634, roughness: 0.95 })); m.rotation.x = Math.PI; m.position.set(MT.x, MT.top - MT.H - 6.5 - MT.under / 2, MT.z); m.frustumCulled = false; scene.add(m); underside = m; }

  // ---- the funnel (funnel.js), in daylight below the lip: one polar mesh, its rings closer toward the hole; the swells and ridges are in
  // the mesh (the same formula the ball rolls on), the wood's grain and growth rings are drawn
  let fmesh = null;
  const shaft = new THREE.Group(); { const tube = new THREE.Mesh(new THREE.CylinderGeometry(FN.rh * 1.02, FN.rh * 0.9, 4, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x0b0806, side: THREE.DoubleSide, fog: false }));
    tube.position.y = -2; const cap = new THREE.Mesh(new THREE.CircleGeometry(FN.rh, 48), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })); cap.rotation.x = -Math.PI / 2; cap.position.y = -4; shaft.add(tube, cap); shaft.visible = false; scene.add(shaft); }
  function buildFunnel() {
    if (fmesh && fmesh.userData.at === FN.x + ',' + FN.z) return; if (fmesh) { scene.remove(fmesh); fmesh.geometry.dispose(); fmesh = null; } const NRr = 220, NS = 512, nv = (NRr + 1) * NS, RH = new Float32Array(nv), P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), o = {}, e = 0.03;
    for (let i = 0; i <= NRr; i++) { const t = i / NRr, r = FN.rh + (FN.R + 1.45 - FN.rh) * t * t;
      for (let j = 0; j < NS; j++) { const a = (j / NS) * 2 * Math.PI, x = FN.x + Math.sin(a) * r, z = FN.z - Math.cos(a) * r, k = (i * NS + j) * 3;
        funnelAt(x, z, o, false); const y = o.y; RH[k / 3] = o.rh; P[k] = x; P[k + 1] = y; P[k + 2] = z;
        const hx = (funnelAt(x + e, z, o, false).y - funnelAt(x - e, z, o, false).y) / (2 * e), hz = (funnelAt(x, z + e, o, false).y - funnelAt(x, z - e, o, false).y) / (2 * e), il = 1 / Math.hypot(hx, 1, hz);
        Nn[k] = -hx * il; Nn[k + 1] = il; Nn[k + 2] = -hz * il; } }
    const ix = new Uint32Array(NRr * NS * 6); let q = 0;
    for (let i = 0; i < NRr; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, d = b + NS; ix[q++] = a; ix[q++] = b; ix[q++] = c; ix[q++] = b; ix[q++] = d; ix[q++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('aRh', new THREE.BufferAttribute(RH, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, side: THREE.DoubleSide }); // oiled, so the grooves shine
    m.onBeforeCompile = (sh) => { sh.uniforms.uF = { value: new THREE.Vector2(FN.x, FN.z) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; attribute float aRh; varying float vRh;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRh = aRh;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec2 uF; varying vec3 vW; varying float vRh;
float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ // birch: pale, warm, its growth rings round the hole (wobbling), fine fibres along them, a few darker knots
  vec2 d = vW.xz - uF; float r = length(d), a = atan(d.x, -d.y);
  // studio Jan 1: it read as sand dunes. Turned birch: the growth rings cut by the bowl's curve show as warped bands round the hole, and
  // the lathe's tool left fine concentric grooves (5 mm, faded out where a pixel covers them) that catch the sun
  float fw = fwidth(r), wob = vn(vec2(a * 1.6, r * 0.25)) * 3.0 + vn(vW.xz * 0.15) * 1.5; // slow, broad wander (fine wobble drew wind ripples)
  float band = smoothstep(0.7, 0.98, 0.5 + 0.5 * sin(r * 31.0 + wob * 2.2 + vn(vec2(a * 2.0, r * 0.35)) * 9.0)) * (0.4 + 0.6 * vn(vec2(a * 3.0, r * 0.8))) * (1.0 - smoothstep(0.02, 0.06, fw)); // growth rings: uneven spacing and strength (Mac 0215: regular stripes)
  float band2 = (0.5 + 0.5 * sin(r * 260.0 + wob * 6.0)) * (1.0 - smoothstep(0.004, 0.012, fw));
  float lathe = (0.5 + 0.5 * cos(r * 1256.6)) * (1.0 - smoothstep(0.0012, 0.003, fw)) * 0.6;
  float fib = vn(vec2(a * r * 160.0, r * 6.0)) * (1.0 - smoothstep(0.002, 0.006, fw));
  float knot = smoothstep(0.8, 0.95, vn(vW.xz * 0.55 + 7.0));
  vec3 c = vec3(0.90, 0.79, 0.62) * (0.93 + 0.025 * band2 * (0.3 + vn(vec2(a * 5.0, r * 2.0))) + 0.04 * lathe + 0.05 * fib) - vec3(0.10, 0.10, 0.08) * band - vec3(0.16, 0.14, 0.10) * knot;
  c = mix(c, vec3(0.62, 0.50, 0.36), smoothstep(0.02, 0.2, vRh) * 0.55); // the ridges: darker heartwood, so the spiral reads from far
  c = mix(c, vec3(0.70, 0.58, 0.42), smoothstep(1.2, 0.35, r)); // the throat darker, worn by every ball that went down
  diffuseColor.rgb = pow(c, vec3(2.2)); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 p = vW.xz, d = p - uF; float r = length(d), fw = fwidth(r); vec2 rd = d / max(r, 1e-4);
  float gs = -sin(r * 1256.6) * 0.22 * (1.0 - smoothstep(0.0015, 0.004, fw)) - cos(r * 260.0) * 0.05 * (1.0 - smoothstep(0.004, 0.012, fw)); // the grooves' slope, across them
  vec2 gr = rd * gs; normal = normalize(normal + (viewMatrix * vec4(-gr.x, 0.0, -gr.y, 0.0)).xyz); }`); };
    { const q = {}; funnelAt(FN.x + FN.rh * 1.05, FN.z, q, false); shaft.position.set(FN.x, q.y - 0.01, FN.z); } // the hole's throat goes on down, dark (Mac 0215: looking down the hole showed the bright sky as a white disc)
    fmesh = new THREE.Mesh(g, m); fmesh.userData.at = FN.x + ',' + FN.z; fmesh.castShadow = true; fmesh.receiveShadow = true; fmesh.frustumCulled = false; fmesh.visible = false; scene.add(fmesh);
  }

  // ---- night sky and stars (only drawn once the board is behind)
  // The sky is all round the floating mountain, below it too (robert Jan 1: 'the gigantism of the mountain in the infinite galaxy'): deep
  // night, a band of galaxy across it with dust lanes, a faint glow at the horizon. It follows the eye, so it is never reached.
  const skyU = { uDay: { value: 0 }, uGain: { value: 1 }, uIn: { value: 1 }, uMoon: U.uMoon };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uDay; uniform float uGain; uniform float uIn; uniform vec3 uMoon; varying vec3 vD;
float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), u.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), u.x), u.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), u.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), u.x), u.y), u.z); }
void main(){ vec3 d = normalize(vD); float y = d.y;
  vec3 g = normalize(vec3(0.42, 0.38, 0.82)); float b = 1.0 - abs(dot(d, g));
  float cloud = n3(d * 3.1 + 2.0) * 0.6 + n3(d * 7.3) * 0.28 + n3(d * 17.0) * 0.12; float lane = smoothstep(0.42, 0.62, n3(d * 5.0 + 11.0) * 0.7 + n3(d * 13.0) * 0.3);
  float band = pow(b, 7.0) * (0.35 + 1.3 * cloud) * (1.0 - 0.7 * lane * pow(b, 16.0));
  vec3 night = vec3(0.0035, 0.006, 0.014) + vec3(0.13, 0.16, 0.26) * band + vec3(0.13, 0.07, 0.10) * pow(b, 20.0) * cloud * cloud + vec3(0.03, 0.05, 0.10) * pow(n3(d * 2.0 + 40.0), 3.0) * 0.5;
  night += vec3(0.012, 0.024, 0.055) * exp(-abs(y) * 5.0);
  { float md = dot(d, normalize(uMoon)); night += vec3(0.75, 0.86, 1.0) * (smoothstep(0.99955, 0.9997, md) * 2.2 + pow(max(md, 0.0), 900.0) * 0.5 + pow(max(md, 0.0), 40.0) * 0.06); }
  vec3 day = mix(vec3(0.93, 0.95, 0.98), vec3(0.55, 0.72, 0.92), smoothstep(-0.3, 0.8, y));
  gl_FragColor = vec4(mix(night * uGain * uIn, day, uDay), 1.0); }` }));
  sky.frustumCulled = false; scene.add(sky);
  const mkStars = (n, seed, bandK, size, op) => { const p = new Float32Array(n * 3); let s = seed; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; const gx = 0.42, gy = 0.38, gz = 0.82, gl = Math.hypot(gx, gy, gz);
    for (let i = 0; i < n;) { const u = rn() * 2 - 1, a = rn() * Math.PI * 2, r = Math.sqrt(1 - u * u), x = Math.cos(a) * r, y = u, z = Math.sin(a) * r; if (bandK > 0 && rn() > Math.pow(1 - Math.abs((x * gx + y * gy + z * gz) / gl), bandK)) continue; p[i * 3] = x * 350; p[i * 3 + 1] = y * 350; p[i * 3 + 2] = z * 350; i++; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xcfe0ff, size, sizeAttenuation: false, fog: false, transparent: true, opacity: op, depthWrite: false })); m.frustumCulled = false; m.userData.op = op; m.userData.size = size; scene.add(m); return m; };
  const starSets = [mkStars(2600, 7, 0, 1.4, 0.85), mkStars(5200, 19, 8, 1.15, 0.7), mkStars(260, 31, 0, 2.5, 1.0)], stars = starSets[0];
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
  function shadowAt(x, z, half, yoff = 0) { shadowC.x = x; shadowC.z = z; shadowC.half = half; const g = {}; sampleAt(x - MT.x, z - MT.z, 0, g); const y = (g.edge ? MT.top - MT.H : g.y) + yoff;
    key.position.set(x, y, z).addScaledVector(moonDir, half * 3 + 8); key.target.position.set(x, y, z); key.target.updateMatrixWorld();
    const c = key.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.5; c.far = half * 6 + 30; c.updateProjectionMatrix(); key.shadow.normalBias = 0.004 * Math.max(1, half / 3); renderer.shadowMap.needsUpdate = true; }
  function shadowAtF(x, z, half) { shadowC.x = x; shadowC.z = z; shadowC.half = half; const g = {}; funnelAt(x, z, g, false); const y = g.edge ? FN.top - FN.H : g.y;
    key.position.set(x, y, z).addScaledVector(moonDir, half * 3 + 8); key.target.position.set(x, y, z); key.target.updateMatrixWorld();
    const c = key.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.5; c.far = half * 6 + 40; c.updateProjectionMatrix(); key.shadow.normalBias = 0.004 * Math.max(1, half / 3); renderer.shadowMap.needsUpdate = true; }
  function setLight(stage) {
    lightStage = stage;
    if (stage === 'day') { // the funnel: a low warm sun from the north-west, soft (never hard shadows), blue sky fill
      const e = 32 * DEG, a = 315 * DEG, d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); moonDir.copy(d);
      key.color.setRGB(1.0, 0.92, 0.80, THREE.SRGBColorSpace); key.intensity = 2.6; key.shadow.radius = 14; key.shadow.intensity = 0.55;
      fill.color.setRGB(0.66, 0.76, 0.95, THREE.SRGBColorSpace); fill.groundColor.setRGB(0.50, 0.42, 0.32, THREE.SRGBColorSpace); fill.intensity = 1.1; expo = 1.0; U.uMoon.value.copy(d);
      if (ballRef) { ballRef.envMap = ballRef.userData.day; ballRef.needsUpdate = true; } renderer.shadowMap.needsUpdate = true; return; }
    if (ballRef && ballRef.envMap !== ballRef.userData.night) { ballRef.envMap = ballRef.userData.night; ballRef.needsUpdate = true; }
    { // the moon: cold, from where you put it
      const e = MOON.el * DEG, a = MOON.az * DEG, d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
      moonDir.copy(d); shadowAt(shadowC.x, shadowC.z, shadowC.half);
      const low = 1 - sstep(5, 35, MOON.el);
      key.color.setRGB(0.66, 0.79, 1.0, THREE.SRGBColorSpace); /* robert Jan 1: 'we prob want to keep it blueish', 'a dark side of the moon'. A low blue moon, hard against a fill so low that the side turned from it is night; the hut's window and the light at the lip are the only warm things */ key.intensity = 4.2 - 0.4 * low; key.shadow.radius = 7 + 4 * low; key.shadow.intensity = 0.93; // never hard: wide soft edge, and the shade keeps sky light
      fill.color.setRGB(0.36, 0.44, 0.70, THREE.SRGBColorSpace); fill.groundColor.setRGB(0.06, 0.08, 0.16, THREE.SRGBColorSpace); fill.intensity = 0.42 + 0.1 * low; expo = 1.0 + 0.3 * low;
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
  const envNight = envOf(0x0b1630, 0x3b5684, 0xcfdcf0), envDay = envOf(0x5d86c8, 0xa9bccf, 0x6e5a44);
  // the engine's bronze (view/look.js LOOK.bronze: its colour, roughness and cast-skin bump), mirroring the night instead of the box
  const LB = LOOK.bronze, bb = tl.load(PIC[LB.bump]); bb.wrapS = bb.wrapT = THREE.RepeatWrapping;
  const ballMat = new THREE.MeshStandardMaterial({ color: LB.color, metalness: LB.metal, roughness: LB.rough, envMap: envNight, bumpMap: bb, bumpScale: LB.bumpScale });
  ballMat.userData.night = envNight; ballMat.userData.day = envDay; ballRef = ballMat; ballMat.envMapIntensity = 0.12;
  // robert Jan 1: 'we need real reflections on the ball, starting from the beginning so the dark around and the stars reflect as the hole
  // from the birch starts disappearing'. A live picture of everything round the ball, six sides, redrawn every second or third frame from
  // where the ball is; the bronze reads it straight from its mipmaps (blur by roughness), as the engine's ball does.
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cubeCam = new THREE.CubeCamera(0.012, 30000, cubeRT); scene.add(cubeCam);
  const cubeU = { uCube: { value: cubeRT.texture }, uCubeK: { value: 1 } };
  const mirrorShader = (sh) => { Object.assign(sh.uniforms, cubeU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW;').replace('#include <project_vertex>', '#include <project_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform samplerCube uCube; uniform float uCubeK; varying vec3 vBW;')
      .replace('#include <opaque_fragment>', `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); vec3 wv = normalize(cameraPosition - vBW); vec3 rr = reflect(-wv, wn);
  vec3 env = textureLod(uCube, rr, roughnessFactor * 5.0).rgb; float fr = pow(1.0 - max(dot(wn, wv), 0.0), 5.0);
  outgoingLight += env * mix(diffuseColor.rgb, vec3(1.0), fr) * uCubeK; }
#include <opaque_fragment>`); };
  ballMat.onBeforeCompile = mirrorShader; ballMat.customProgramCacheKey = () => 'pitball';
  let cubeN = 0; const holeKeep = new THREE.Vector4();
  function mirror(st, inF) { cubeN++; if (cubeN % (st === 'fall' ? 2 : 3)) return;
    cubeCam.position.copy(ball.position); const vis = [ball.visible, plumb.visible, moonBlob.visible, gBall.visible, LEV[0].mesh.visible, LEV[1].mesh.visible]; ball.visible = plumb.visible = moonBlob.visible = gBall.visible = false;
    const coarse = !inF && LEV[2].ready && LEV[2].mesh.visible; /* the mirror does not need the 6 mm and 24 mm ground: the 96 mm level is drawn whole for it */
    if (coarse) { LEV[0].mesh.visible = LEV[1].mesh.visible = false; holeKeep.copy(LEV[2].U.uHole.value); LEV[2].U.uHole.value.set(1e9, 1e9, -1e9, -1e9); }
    skyU.uGain.value = 3.5; for (const m of starSets) m.material.size = m.userData.size * 1.5; const ex = renderer.toneMappingExposure;
    cubeCam.update(renderer, scene);
    skyU.uGain.value = 1; for (const m of starSets) m.material.size = m.userData.size; renderer.toneMappingExposure = ex;
    if (coarse) LEV[2].U.uHole.value.copy(holeKeep);
    [ball.visible, plumb.visible, moonBlob.visible, gBall.visible, LEV[0].mesh.visible, LEV[1].mesh.visible] = vis; }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), ballMat); ball.castShadow = false; ball.receiveShadow = true; /* its shadow is the soft moon blob: in the shadow map it came out crisp (Mac 1604) */ scene.add(ball);
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.72)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const moonBlob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ alphaMap: blobTex, transparent: true, depthWrite: false, color: 0x040814, opacity: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); scene.add(moonBlob);
  const plumb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ alphaMap: blobTex, transparent: true, depthWrite: false, color: 0x06080f, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); scene.add(plumb);
  const birchPic = tl.load(PIC.birchCol); birchPic.wrapS = birchPic.wrapT = THREE.RepeatWrapping; birchPic.colorSpace = THREE.SRGBColorSpace;
  const ex = makeExtras(scene, { birchTex: birchPic, blobTex });
  // a shadow blob laid on the slope: its plane takes the ground's own lean, its long side points down the light
  const bX = new THREE.Vector3(), bY = new THREE.Vector3(), bZ = new THREE.Vector3(), bM = new THREE.Matrix4();
  function lay(mesh, x, y, z, n, lx, lz, sx, sy) { bZ.set(n.x, n.y, n.z).normalize(); bY.set(lx, 0, lz); bY.addScaledVector(bZ, -bY.dot(bZ)); if (bY.lengthSq() < 1e-6) bY.set(1, 0, 0); bY.normalize(); bX.crossVectors(bY, bZ); bM.makeBasis(bX, bY, bZ); mesh.quaternion.setFromRotationMatrix(bM); mesh.position.set(x + bZ.x * 0.002, y + bZ.y * 0.002, z + bZ.z * 0.002); mesh.scale.set(sx, sy, 1); }

  // ---- trails: the way each try went, a soft darker band pressed into the snow (kept between tries)
  const TRN = 6000, trails = [];
  function newTrail() { const g = new THREE.BufferGeometry(), P = new Float32Array(TRN * 2 * 3); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const ix = new Uint32Array((TRN - 1) * 6);
    for (let i = 0; i < TRN - 1; i++) { const a = i * 2; ix.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3a4a78, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: true }));
    m.frustumCulled = false; scene.add(m); const t = { g, P, n: 0, last: null, m }; trails.push(t); if (trails.length > 12) { const o = trails.shift(); scene.remove(o.m); o.g.dispose(); } return t; }
  let trail = null;
  function trailAdd(p, w, y) { if (!trail) trail = newTrail(); const t = trail; if (t.n >= TRN) return;
    if (t.last) { const dx = p.x - t.last.x, dz = p.z - t.last.z, L = Math.hypot(dx, dz); if (L < 0.004) return; if (L > 0.5) { t.last = null; } }
    const l = t.last, dx = l ? p.x - l.x : 1, dz = l ? p.z - l.z : 0, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w, nz = dx / L * w, k = t.n * 6;
    t.P[k] = p.x + nx; t.P[k + 1] = y + 0.0015; t.P[k + 2] = p.z + nz; t.P[k + 3] = p.x - nx; t.P[k + 4] = y + 0.0015; t.P[k + 5] = p.z - nz;
    t.n++; t.last = { x: p.x, z: p.z }; t.g.setDrawRange(0, Math.max(0, (t.n - 1) * 6)); t.g.attributes.position.needsUpdate = true; }
  function clearTracks() { for (const t of trails) { scene.remove(t.m); t.g.dispose(); } trails.length = 0; trail = null; }

  // ---- the ghost: the same bronze, see-through on the mountain, solid in the funnel
  const gMat = ballMat.clone(); gMat.onBeforeCompile = mirrorShader; gMat.customProgramCacheKey = () => 'pitball'; gMat.transparent = true; gMat.depthWrite = false; const gBall = new THREE.Mesh(ball.geometry, gMat); gBall.visible = false; scene.add(gBall);
  function setGhost(g) { if (!g) { gBall.visible = false; return; } gBall.visible = true; gBall.position.set(g.x, g.y, g.z); const solid = g.st >= 2; gMat.opacity = solid ? 1 : 0.32; gMat.depthWrite = solid; gMat.envMap = ballMat.envMap; }
  // ---- the lost boxes (world.js BOXES): level 1's box in the engine's birch, its finish hole a dark disc; lying ones follow the slope
  { const parts = [], geo = (w, h, l, x, y, z) => { const g = new THREE.BoxGeometry(w, h, l).toNonIndexed(); g.translate(x, y, z); parts.push(g); };
    const { w, l, floor: ft, wall: wh, wt } = BOX; geo(w, ft, l, 0, ft / 2, 0); geo(wt, wh, l, -w / 2 + wt / 2, ft + wh / 2, 0); geo(wt, wh, l, w / 2 - wt / 2, ft + wh / 2, 0);
    geo(w - 2 * wt, wh, wt, 0, ft + wh / 2, -l / 2 + wt / 2); geo(w - 2 * wt, wh, wt, 0, ft + wh / 2, l / 2 - wt / 2);
    const merge = (list) => { const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) { const arrs = list.map((q) => q.attributes[a].array), n = arrs.reduce((t, x) => t + x.length, 0), out = new Float32Array(n); let o = 0; for (const x of arrs) { out.set(x, o); o += x.length; } g.setAttribute(a, new THREE.BufferAttribute(out, a === 'uv' ? 2 : 3)); } return g; };
    const wood = merge(parts), bc = tl.load(PIC.birchCol); bc.wrapS = bc.wrapT = THREE.RepeatWrapping; bc.colorSpace = THREE.SRGBColorSpace;
    const hole = new THREE.CircleGeometry(0.0063, 24); hole.rotateX(-Math.PI / 2); hole.translate(0.020, ft + 0.0003, 0.057);
    const N = BOXES.length, wm = new THREE.InstancedMesh(wood, new THREE.MeshStandardMaterial({ map: bc, color: 0xf3e3c8, roughness: 0.6 }), N), hm = new THREE.InstancedMesh(hole, new THREE.MeshBasicMaterial({ color: 0x050403 }), N);
    const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), qx = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3(), o = {}, Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    BOXES.forEach((B, i) => { const gy = (x, z) => sampleAt(x, z, 1, o).y, y = gy(B.dx, B.dz), e = 0.15;
      qy.setFromAxisAngle(Y, B.yaw);
      if (B.up) { qx.setFromAxisAngle(X, -Math.PI / 2); q.copy(qy).multiply(qx); pos.set(MT.x + B.dx, y - 0.01, MT.z + B.dz); M4.compose(pos, q, one).multiply(new THREE.Matrix4().makeTranslation(0, -0.009, l / 2)); } // standing on its end, sunk 1 cm
      else { nv.set(-(gy(B.dx + e, B.dz) - gy(B.dx - e, B.dz)) / (2 * e), 1, -(gy(B.dx, B.dz + e) - gy(B.dx, B.dz - e)) / (2 * e)).normalize(); q.setFromUnitVectors(up, nv).multiply(qy); pos.set(MT.x + B.dx, y - 0.004, MT.z + B.dz); M4.compose(pos, q, one); }
      wm.setMatrixAt(i, M4); hm.setMatrixAt(i, M4); });
    wm.castShadow = wm.receiveShadow = true; wm.frustumCulled = hm.frustumCulled = false; scene.add(wm, hm); boxMeshes = [wm, hm]; }
  // ---- the eye. Falling (robert, Jan 1): the ball stays in the middle of the screen, a sixth of its width, and the eye falls with it; the
  // mountain is hidden behind it, tiny, and grows and grows until the ball is on its top. (The dark has no depth to read, so the mountain is
  // drawn farther off than it is, by a factor that is 1 on landing: it comes up out of the dark as if from very far.) On the mountain the
  // eye sits behind the ball at three-quarters down, facing the way you steer: tilting left or right turns the mountain under the ball.
  // (Jan 1, second pass, robert: 'the camera is hard and doesn't really adjust to where the front is', 'we can't tell what is up, what
  // is down'; the racing studio: one rule.) Falling, the shot is his: the ball big in the middle as it leaves the birch, the eye then
  // slows and lets it fall away to a dot while the whole mountain stands in the galaxy, then dives after it, faster and faster, and comes
  // in behind it. Riding, one rule: the eye is behind the ball along the way it is going, the horizon level, downhill up the screen,
  // the ball in the lower third; it turns at a capped rate and never rolls. Tilt is read against the screen.
  const eye = { pos: new THREE.Vector3(0, -0.2, 0), mode: 'close', pull: 0, f: new THREE.Vector3(0, 0, -1), head: 0, land: 0, n: new THREE.Vector3(0, 1, 0), cp: new THREE.Vector3(), d0: 0, short: false, k: 0, drop: 0, h: 1, topY: MT.top, fl: -1, cpOk: false };
  const tp = new THREE.Vector3(), la = new THREE.Vector3(), topP = new THREE.Vector3(), fsv = new THREE.Vector3(), nsv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), gq = {};
  const narrow = () => Math.min(1, camera.aspect), hFor = (frac, fov) => BALL_R / (frac * Math.tan(fov * DEG / 2) * narrow()); /* the eye's distance that shows the ball that share of the screen's width */
  const TOPFOV = 36, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function aim(run, dt, force) {
    const p = run.p, st = run.stage, inF = st === 'funnel' || st === 'out';
    if (st === 'hole') { eye.drop = 0; camera.lookAt(p.x, p.y, p.z); camera.near = 0.005; camera.far = 400; camera.updateProjectionMatrix(); return; } // the eye stays at the rim and watches it go
    if (inF && eye.fl !== run.fLandT) { eye.fl = run.fLandT; eye.land = run.fLandT; eye.head = Math.atan2(FN.x - p.x, -(FN.z - p.z)); } // landing in the funnel: facing its hole
    const falling = st === 'fall' || (st === 'mountain' && !run.landed), riding = (st === 'mountain' && run.landed) || inF;
    // where it faces: the way the ball is going (smoothed, at most 2.4 rad a second); at rest, slowly round to the way the ground falls
    if (riding) { const sh = Math.hypot(run.v.x, run.v.z), nh = Math.hypot(run.n.x, run.n.z); let want = eye.head, rate = 0;
      if (sh > 0.14) { want = Math.atan2(run.v.x, -run.v.z); rate = 2.2 + 2.2 * Math.min(1, sh / 0.8); } else if (nh > 0.05 && run.t - run.landT > 1.2) { want = Math.atan2(run.n.x, -run.n.z); rate = 0.9; }
      const dh = wrap(want - eye.head); eye.head += Math.max(-2.4, Math.min(2.4, dh * rate)) * dt; }
    const fx = Math.sin(eye.head), fz = -Math.cos(eye.head); eye.f.set(fx, 0, fz);
    if (st === 'sky' && run.exitOK) { eye.drop = 0; tp.set(p.x, p.y + hFor(1 / 6, TOPFOV), p.z); eye.pos.copy(tp); camera.fov = TOPFOV; camera.position.copy(eye.pos); camera.up.set(fx, 0, fz); camera.lookAt(p.x, p.y - 1, p.z); camera.near = 0.005; camera.far = 400; camera.updateProjectionMatrix(); eye.cpOk = false; return; }
    // the fall's shot, by how far there is still to fall (d) and how long that will take (tRem; negative once landed)
    const d = Math.max(0, p.y - BALL_R - eye.topY); if (falling && !eye.d0) eye.d0 = Math.max(d, 1);
    const tRem = falling ? d / Math.max(1.5, -run.v.y) : st === 'mountain' ? -(run.t - run.landT) : -9, ft = run.t - run.fallT;
    const k = inF ? 1 : sstep(1.25, -0.85, tRem); eye.k = k;
    let h = 1; eye.drop = 0;
    if (falling) { const u = 1 - d / eye.d0, a = eye.short ? 1 : sstep(0.12, 0.45, u), c = sstep(3.2, 0.0, tRem), cr = Math.pow(sstep(3.2, 1.25, tRem), 1.5);
      const hBig = hFor(0.42, TOPFOV) * (eye.short ? 1 : 1 + 1.2 * (1 - sstep(0, 0.9, ft))), hDot = hFor(0.017, TOPFOV); /* the ball fills two fifths of the width; then a dot a hundredth of it */
      h = Math.exp(mix(mix(Math.log(hBig), Math.log(hDot), a), Math.log(1.2), c * c));
      // the mountain is drawn farther off than it is until the dive (the dark has no depth to read): hidden behind the ball at first, then
      // whole on the screen with the galaxy round its edges, then it comes up to where it really is as the eye dives
      const Dwide = 50 / (Math.tan(TOPFOV * DEG / 2) * narrow()), real = h + d, app = Math.max(real, Math.exp(mix(mix(Math.log(Dwide * 30), Math.log(Dwide), a), Math.log(real), cr)));
      eye.drop = -(app - real); }
    eye.h = h; topP.set(p.x, p.y + h, p.z);
    // behind the ball: back along the way it goes and up off the slope (the ground's lean, smoothed), looking past it down the hill
    const gn = run.onGround ? run.n : UP; eye.n.lerp(nsv.set(gn.x, gn.y, gn.z), force ? 1 : 1 - Math.exp(-dt * 3)).normalize();
    const spd = riding ? Math.min(1, run.speed / 1.8) : 0; eye.pull += (spd - eye.pull) * (1 - Math.exp(-dt * 1.5));
    const far = eye.mode === 'far' ? 1.7 : 1;
    nsv.copy(UP).lerp(eye.n, inF ? 0.35 : 0.7).normalize(); fsv.set(fx, 0, fz).addScaledVector(nsv, -(fx * nsv.x + fz * nsv.z)).normalize();
    const back = BALL_R * (inF ? 28 + 6 * eye.pull : 21 + 6 * eye.pull) * far, up = BALL_R * (inF ? 12 + 14 * sstep(2.5, 0.7, Math.hypot(p.x - FN.x, p.z - FN.z)) : 7.5 + 1.5 * eye.pull) * far;
    tp.copy(p).addScaledVector(fsv, -back).addScaledVector(nsv, up);
    if (!eye.cpOk || falling || force) { eye.cp.copy(tp); eye.cpOk = true; } else eye.cp.lerp(tp, 1 - Math.exp(-dt * 14));
    if (inF) { const rx = eye.cp.x - FN.x, rz = eye.cp.z - FN.z, rr = Math.hypot(rx, rz), rm = FN.R - 0.6; if (rr > rm) { eye.cp.x = FN.x + rx / rr * rm; eye.cp.z = FN.z + rz / rr * rm; } funnelAt(eye.cp.x, eye.cp.z, gq, false); } else if (riding) mountainSoft(eye.cp.x, eye.cp.z, gq); else gq.edge = true;
    if (!gq.edge && eye.cp.y < gq.y + BALL_R * 2.5) eye.cp.y = gq.y + BALL_R * 2.5; /* never into the snow (or the wood) */
    la.copy(p).addScaledVector(fsv, BALL_R * (inF ? 16 : 13)).addScaledVector(nsv, BALL_R * 1.5);
    eye.pos.lerpVectors(topP, eye.cp, k); la.lerpVectors(p, la, k);
    camera.fov = mix(TOPFOV, 56 + 9 * eye.pull, k);
    camera.position.copy(eye.pos); camera.up.set(fx * (1 - k), k, fz * (1 - k)).normalize(); camera.lookAt(la);
    camera.near = falling ? Math.max(0.01, h * 0.4 * (1 - k)) : 0.01; camera.far = falling ? 14000 : 400; camera.updateProjectionMatrix();
  }

  const Qb = new THREE.Quaternion(), ax = new THREE.Vector3(), gg = {};
  let l1T = 0, shadowT = 0, clock = 0, wasLanded = false, adapt = 1, adaptTo = 1, adaptN = 0;
  function frame(run, dt, force) {
    const p = run.p, st = run.stage, ft = run.t - run.fallT; clock += dt;
    aim(run, dt, force); /* the eye first: the fall's shot says how far off the mountain is drawn */
    // the fall: the mountain drawn farther than it is, so it is hidden behind the ball and grows out of the dark
    const top = MT.top + 0.05, d = Math.max(0, p.y - top);
    const inF = st === 'funnel' || st === 'hole' || st === 'out' || (st === 'sky' && run.exitOK); // through the lip: the funnel's daylight
    const drop = eye.drop; U.uDrop.value = drop; for (const m of boxMeshes) m.position.y = drop;
    if (inF) buildFunnel(); if (fmesh) fmesh.visible = inF; shaft.visible = inF;
    for (const lev of LEV) lev.mesh.visible = !inF && lev.ready;
    // the levels follow the ball; while falling they are made round the summit (hidden behind the ball), as fast as the frame allows
    const cx = st === 'fall' ? MT.x : p.x, cz = st === 'fall' ? MT.z : p.z;
    if (st === 'fall' && d > 6) warmTiles(MT.x, MT.z, 1.9, 3); /* the tiles under the 24 mm level too: where it had to fall back on the coarse noise, its edge against the tiles showed as a stepped line at touchdown (Mac, 1312) */
    if (!inF) { for (const lev of LEV) want(lev, cx, cz); work(st === 'fall' ? 9 : 5); holes(); }
    // fog and sky: black fall, night haze round the mountain; off the edge the haze brightens toward day
    specks.material.opacity = 0; /* robert Jan 1: 'the stars are flickering or reappearing 3 or 4 times' in the fall. They were these specks: a 3 m box of dots that jumped back under the ball each time it fell through it. The real stars stand still round the fall now, so the specks are gone */
    if (specks.material.opacity > 0) { for (let i = 0; i < SP; i++) { let y = spP[i * 3 + 1]; if (y + specks.position.y > p.y + 1.5) y -= 3; spP[i * 3 + 1] = y; } specks.position.set(p.x, Math.floor(p.y / 3) * 3, p.z); specks.geometry.attributes.position.needsUpdate = true; }
    const day = inF ? (st === 'sky' ? sstep(0, 2.5, run.t - run.edgeT) : 1) : st === 'sky' ? sstep(0, 1.6, run.t - run.edgeT) : 0;
    skyU.uDay.value = day; fog.density = st === 'fall' ? 0 : inF ? mix(0.02, 0.011, day) : mix(0.02, 0.6, day); fog.color.setRGB(mix(0.02, inF ? 0.80 : 0.9, day), mix(0.045, inF ? 0.86 : 0.93, day), mix(0.10, inF ? 0.93 : 0.97, day));
    { const sIn = st === 'fall' && !eye.short ? sstep(0.15, 1.4, ft) : 1; skyU.uIn.value = sIn; for (const m of starSets) m.material.opacity = m.userData.op * (1 - day) * sIn; }
    if (inF && day > 0.5 && lightStage !== 'day') setLight('day'); else if (!inF && lightStage === 'day') setLight('night');
    bg.setRGB(st === 'fall' ? 0 : fog.color.r, st === 'fall' ? 0 : fog.color.g, st === 'fall' ? 0 : fog.color.b);
    sky.visible = true;
    ball.position.set(p.x, p.y, p.z);
    { const s = camera.far * 0.9 / 380; sky.position.copy(camera.position); sky.scale.setScalar(s); for (const m of starSets) { m.position.copy(camera.position); m.scale.setScalar(s); } }
    if (run.landed && !wasLanded && st === 'mountain') ex.burst(p, 46, 0.9); wasLanded = run.landed;
    ex.update(run, dt, clock, { drop, onMountain: st === 'mountain', inFunnel: inF, pixels: renderer.domElement.height });
    if (underside) { underside.visible = st !== 'sky' && !inF; underside.position.y = MT.top - MT.H - 6.5 - MT.under / 2 + drop; }
    const w = Math.hypot(run.spin.x, run.spin.z); if (w > 1e-4) { ax.set(run.spin.x / w, 0, run.spin.z / w); Qb.setFromAxisAngle(ax, w * dt); ball.quaternion.premultiply(Qb); }
    if (st === 'mountain' || st === 'funnel') { if (st === 'funnel') funnelAt(p.x, p.z, gg); else mountain(p.x, p.z, gg); if (!gg.edge) { const h = Math.max(0, p.y - BALL_R - gg.y), nn = run.onGround ? run.n : UP;
      // studio Jan 1: 'the ball's shadow is a long smear'. One soft contact shadow under it and one short cast shadow down the light, both laid
      // on the slope itself; in the air the contact shadow is the plumb dot under the ball
      const e = (lightStage === 'day' ? 32 : Math.max(MOON.el, 4)) * DEG, a = (lightStage === 'day' ? 315 : MOON.az) * DEG, len = Math.min(1.5, 1 / Math.tan(e)), lx = -Math.sin(a), lz = Math.cos(a);
      const s = BALL_R * (2.5 + h * 5); plumb.visible = true; lay(plumb, p.x, gg.y, p.z, nn, lx, lz, s, s); plumb.material.opacity = 0.62 / (1 + h * 4);
      const off = (BALL_R * 0.9 + h) * len, cx = p.x + lx * off, cz = p.z + lz * off; let cy = gg.y; if (st === 'mountain') { mountainSoft(cx, cz, gg); if (!gg.edge) cy = gg.y; } else { funnelAt(cx, cz, gg, false); if (!gg.edge) cy = gg.y; } moonBlob.visible = true;
      lay(moonBlob, cx, cy, cz, nn, lx, lz, BALL_R * 2.5, BALL_R * (2.5 + 1.9 * len)); moonBlob.material.opacity = 0.5 / (1 + h * 7);
      if (st === 'mountain') mountain(p.x, p.z, gg); else funnelAt(p.x, p.z, gg);
      if (run.onGround && st === 'mountain') trailAdd(p, BALL_R * (run.dig ? 1.0 : 0.8) * (1 + 0.8 * Math.min(1, run.snow / 0.05)), gg.y); else if (trail) trail.last = null;
    } else { plumb.visible = false; moonBlob.visible = false; } } else { plumb.visible = false; moonBlob.visible = false; }
    // the moon's shadow picture: round the ball on the mountain (redrawn as it moves); the whole island during the fall
    shadowT += dt;
    if (st === 'mountain') { if (Math.hypot(p.x - shadowC.x, p.z - shadowC.z) > 1.2 || shadowT > 0.5 && shadowC.half > 4) { shadowAt(p.x, p.z, 3.0, 0); shadowT = 0; } }
    else if (inF && (st !== 'sky' ? (Math.hypot(p.x - shadowC.x, p.z - shadowC.z) > 1.2 || shadowC.half > 4 || shadowT > 2) : shadowT > 0.3)) { const half = st === 'sky' ? Math.min(FN.R * 1.2, Math.max(3, (p.y - FN.top) * 0.8)) : 3.0; shadowAtF(st === 'sky' ? FN.x : p.x, st === 'sky' ? FN.z : p.z, half); shadowT = 0; }
    else if (st === 'fall' && shadowT > 0.25) { shadowAt(MT.x, MT.z, d > 6 ? MT.R * 1.3 : 3.0, drop); shadowT = 0; }
    mirror(st, inF);
    // robert Jan 1: 'an HDR effect between too dark and too bright spaces'. The eye adapts: on the moon's side the lit snow is held down, on
    // the dark side (the ground turned from the moon, or in a crag's shadow: a few steps up the light looking for ground in the way) it
    // opens up over a second, so crossing a shadow line blinds you a little and then the night comes out
    if (st === 'mountain' && run.landed && lightStage === 'night') { if ((adaptN++ & 7) === 0) { let lit = Math.max(0, run.n.x * moonDir.x + run.n.y * moonDir.y + run.n.z * moonDir.z) > 0.06 ? 1 : 0;
        if (lit) for (let i = 1; i <= 9; i++) { const q = 0.12 * i * i, x = p.x + moonDir.x * q, z = p.z + moonDir.z * q; sampleAt(x - MT.x, z - MT.z, 1, gg); if (!gg.edge && gg.y > p.y + moonDir.y * q + 0.02) { lit = 0; break; } } adaptTo = lit ? 0.86 : 1.75; mountain(p.x, p.z, gg); }
      adapt += (adaptTo - adapt) * (1 - Math.exp(-dt / (adaptTo > adapt ? 1.1 : 0.45))); } else adapt += (1 - adapt) * (1 - Math.exp(-dt * 2));
    renderer.toneMappingExposure = expo * adapt; renderer.render(scene, camera);
  }
  // the engine stage keeps the canvas full screen; under the board we draw at no more than 2 pixels a point
  function enter(hole, short) { HOLE = hole; trail = null; eye.land = 0; eye.pull = 0; eye.fl = -1; eye.d0 = 0; eye.short = !!short; eye.cpOk = false; eye.n.set(0, 1, 0); { const g = {}; sampleAt(0, 0, 2, g); eye.topY = g.y; } ex.enter(hole); wasLanded = false; buildFunnel(); eye.head = headToLip(); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(el.clientWidth || innerWidth, el.clientHeight || innerHeight, false); camera.aspect = (el.clientWidth || innerWidth) / (el.clientHeight || innerHeight); setLight('night'); eye.pos.set(hole.x, -0.2, hole.z); eye.f.set(0, 0, -1); }
  const headToLip = () => EXIT.a; // facing the lip when the ride starts (the walls are in the way: the slalom is yours)
  addEventListener('resize', () => { camera.aspect = (el.clientWidth || innerWidth) / (el.clientHeight || innerHeight); camera.updateProjectionMatrix(); });
  function warm(run) { const ex0 = renderer.toneMappingExposure; buildFunnel(); const was = [fmesh.visible, gBall.visible, shaft.visible]; fmesh.visible = gBall.visible = shaft.visible = true;
    /* every shader made before it is needed (Mac 0215: a 167 ms hitch at the lip; Mac 1444: 250 ms at the start of the fall, 200 ms at the lip): the scene is compiled and the ball's mirror drawn once, by night and by day, with everything showing */
    for (const lt of ['day', 'night']) { setLight(lt); renderer.compile(scene, camera); cubeCam.position.set(MT.x, MT.top + 1, MT.z); cubeCam.update(renderer, scene); renderer.shadowMap.needsUpdate = true; }
    [fmesh.visible, gBall.visible, shaft.visible] = was; renderer.toneMappingExposure = ex0; }
  const tris = () => LEV.reduce((s, l) => s + (l.mesh.visible ? (l.n - 1) * (l.n - 1) * 2 : 0), 0);
  return { madeHere, ex, mirror, setGhost, renderer, scene, camera, frame, setMoon, MOON, eye, clearTracks, resetLast: () => { trail = null; }, warm, enter, tris, levelsReady, LEV, work };
}
