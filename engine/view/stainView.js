// What the spray leaves on wood: one picture of the whole board seen from above, kept while the try lasts
// (robert's Alyx note, Dec 29: a layer that gathers thickness and wetness, dries, and runs).
//   red   how thick the matter lies (mud, or grains of sand): marks that overlap build up
//   green how wet it is: 1 where a drop has just landed, drying toward 0. Wet is dark and glossy with a round edge that
//         catches the light; dry mud is paler and matt. A water drop is only green: a bead that shrinks as it dries.
// Each mark from matter/spray.js is stamped once: a small body with an uneven rim, drawn out the way the drop was flying,
// with a few specks thrown ahead of it. Ten times a second, while anything is wet, one pass dries the picture and lets
// thick wet mud creep the way the board leans (this board's gravity is its tilt), so a fat blot grows a tongue downhill.
// The wood reads it in its own shader (patch): tops and the bare floor straight down; a wall's face reads the strip of
// floor at its foot, where its marks are kept folded out (the floor there is under mud or is the same wet wood).
import * as THREE from 'three';
const K = 14; // points of the picture per mm
const NST = 96; // marks stamped in one go

export function makeStainView(renderer, board, opts) {
  const T = 6.4, x0 = -board.W / 2 - T, z0 = -board.H / 2 - T, w = board.W + 2 * T, h = board.H + 2 * T, pw = Math.round(w * K), ph = Math.round(h * K);
  const rt = () => { const t = new THREE.WebGLRenderTarget(pw, ph, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }); t.texture.generateMipmaps = false; return t; };
  let a = rt(), b = rt(), seen = 0, of = null, live = 0, wait = 0, lastT = 0;
  const U = { uStn: { value: a.texture }, uStnR: { value: new THREE.Vector4(x0, z0, 1 / w, 1 / h) }, uStnC: { value: new THREE.Vector3(...opts.color) }, uStnDry: { value: opts.dryTone }, uStnF: { value: opts.face }, uStnE: { value: new THREE.Vector2(1 / pw, 1 / ph) } };
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.PlaneGeometry(2, 2);
  // the stamp: aM = centre x, z (mm), half size (mm), turn; aN = radius, thickness, wetness, length; aS = seed
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', quad.attributes.position); sg.setIndex(quad.index);
  const aM = new THREE.InstancedBufferAttribute(new Float32Array(NST * 4), 4), aN = new THREE.InstancedBufferAttribute(new Float32Array(NST * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(NST), 1); sg.setAttribute('aM', aM); sg.setAttribute('aN', aN); sg.setAttribute('aS', aS);
  const stampMat = new THREE.ShaderMaterial({ uniforms: { uR: U.uStnR }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 aM, aN; attribute float aS; uniform vec4 uR; varying vec2 vQ; varying vec4 vN; varying float vS;
      void main(){ float c = cos(aM.w), s = sin(aM.w); vec2 q = position.xy * aM.z, p = aM.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c); vQ = q / aN.x; vN = aN; vS = aS; gl_Position = vec4((p - uR.xy) * uR.zw * 2. - 1., 0., 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vN; varying float vS;
      float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float len = vN.w * 1.6, t = clamp(vQ.x / max(len, 1e-3), 0., 1.), rad = mix(1., .32, t); /* the body: round where it hit, a tail the way it was going */
        float d = length(vQ - vec2(t * len, 0.)) / rad + (vn(vQ * 1.7 + vS * 37.) - .5) * .3, m = smoothstep(1., .2, d);
        for (int i = 0; i < 3; i++) { float fi = float(i), k = hs(vec2(vS * 91. + fi, 3.)); vec2 c = vec2(len + .9 + fi * (.5 + .9 * k), (hs(vec2(vS * 53. + fi, 7.)) - .5) * (.6 + .5 * fi)); float ri = (.1 + .2 * hs(vec2(vS * 17. + fi, 11.))) * step(.25, vN.w + k * .6); /* specks thrown on ahead of a drop that came in fast */
          m = max(m, smoothstep(1., .35, length(vQ - c) / max(ri, 1e-3)) * .8); }
        gl_FragColor = vec4(m * vN.y * .7, m * vN.z, 0., 0.); }` });
  const stamps = new THREE.Mesh(sg, stampMat); stamps.frustumCulled = false; scene.add(stamps);
  // the pass that dries and creeps: uG = which way is downhill in the picture (per point), uK = dt, drying per second, how fast the solid goes (snow melting; 0 for mud)
  const simMat = new THREE.ShaderMaterial({ uniforms: { uP: { value: null }, uG: { value: new THREE.Vector2() }, uK: { value: new THREE.Vector3() } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D uP; uniform vec2 uG; uniform vec3 uK; varying vec2 vUv;
      void main(){ vec4 s = texture2D(uP, vUv), u = texture2D(uP, vUv - uG); /* u: the point uphill of this one */
        float run = smoothstep(.4, .85, u.r) * smoothstep(.3, .7, u.g) * step(1e-6, dot(uG, uG)); if (u.r > s.r && run > 0.) { s.r = mix(s.r, u.r * .97, min(1., run * uK.x * 4.)); s.g = max(s.g, u.g * .96); }
        s.g = max(0., s.g - uK.x * uK.y * mix(1.6, .7, smoothstep(.1, .7, s.r))); /* a thin film dries first, a fat blot stays wet longest */
        gl_FragColor = s; }` });
  const sim = new THREE.Mesh(quad, simMat); sim.frustumCulled = false; const simScene = new THREE.Scene(); simScene.add(sim);
  const draw = (sc, target, clear) => { const t0 = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(target); if (clear) { renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); } renderer.render(sc, cam); renderer.setRenderTarget(t0); renderer.autoClear = ac; };
  const wipe = () => { const cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); for (const t of [a, b]) { const t0 = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); renderer.setRenderTarget(t0); } renderer.setClearColor(cc, ca); }; wipe();
  const F = opts.face;
  // for tests: what the picture holds now (points with mud on them, how many of those are still wet or already dry)
  const probe = () => { const px = new Uint8Array(pw * ph * 4); renderer.readRenderTargetPixels(a, 0, 0, pw, ph, px); let mud = 0, wet = 0, dry = 0, gSum = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 25) { mud++; gSum += px[i + 1]; if (px[i + 1] > 102) wet++; else if (px[i + 1] < 26) dry++; } return { mud, wet, dry, meanWet: mud ? +(gSum / mud / 255).toFixed(3) : 0, live: +live.toFixed(2), t: of ? +of.t.toFixed(2) : 0 }; };
  if (typeof window !== 'undefined') window.stainProbe = probe;
  return { U, probe,
    // S: the board's spray; sx, sz: the board's lean (sines), + = downhill toward +x / +z
    sync(S, sx, sz) { if (S !== of) { of = S; seen = S ? S.mk - S.marks.length : 0; wipe(); live = 0; lastT = S ? S.t : 0; } if (!S) return; const dt = Math.max(0, Math.min(0.5, S.t - lastT)); lastT = S.t; /* the marks dry on the run's own clock, so a run stepped by a test dries as a played one does */
      if (S.mk > seen) { const M = S.marks, first = Math.max(0, M.length - (S.mk - seen), M.length - NST); let n = 0;
        for (let i = first; i < M.length; i++) { const [x, y, z, ax, r, th, wet, dx, dz, len, sd] = M[i]; let px = x, pz = z, c = dx, s = dz; /* a mark on a face is kept folded out onto the floor at the wall's foot: along the wall stays along the wall, up the wall becomes away from it */
          if (ax === 1 || ax === -1) { const g = Math.sign(ax); px = x + g * (0.3 + y * F); c = g * dz; s = dx; } else if (ax === 2 || ax === -2) { const g = Math.sign(ax); pz = z + g * (0.3 + y * F); c = dx; s = g * dz; }
          const o = n * 4; aM.array[o] = px; aM.array[o + 1] = pz; aM.array[o + 2] = r * (1.6 * len + 4.2); aM.array[o + 3] = c || s ? Math.atan2(s, c) : sd * 6.283; aN.array[o] = r; aN.array[o + 1] = th; aN.array[o + 2] = wet; aN.array[o + 3] = len; aS.array[n] = sd; n++; }
        seen = S.mk; sg.instanceCount = n; aM.needsUpdate = aN.needsUpdate = aS.needsUpdate = true; const cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); draw(scene, a, false); renderer.setClearColor(cc, ca); live = 40; }
      if (live > 0) { wait += dt; if (wait >= 0.1) { const tl = Math.hypot(sx, sz), k = Math.min(1, tl / 0.087) * 1.2 / (tl || 1); /* at full lean thick wet mud creeps 1.2 points a pass: about a millimetre a second */
          simMat.uniforms.uP.value = a.texture; simMat.uniforms.uG.value.set(0, 0); /* the creep is off: on the Mac (spray-1229-1246) it let blots grow without end into large torn patches. To come back only as a move that keeps the amount */ simMat.uniforms.uK.value.set(wait, opts.dry, 0); const cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); draw(simScene, b, true); renderer.setClearColor(cc, ca); const t = a; a = b; b = t; U.uStn.value = a.texture; live -= wait; wait = 0; } } },
    // the wood shows the picture: m = the floor's or the walls' material
    patch(m) { const before = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
      m.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvStP = (modelMatrix * vec4(transformed, 1.)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStP; uniform sampler2D uStn; uniform vec4 uStnR; uniform vec3 uStnC; uniform float uStnDry, uStnF; uniform vec2 uStnE;')
          .replace('#include <map_fragment>', `#include <map_fragment>
            vec3 stG = normalize(cross(dFdx(vStP), dFdy(vStP))); float stTop = smoothstep(.35, .8, abs(stG.y)); vec2 stO = normalize(stG.xz + 1e-5) * (.3 + max(vStP.y, 0.) * uStnF) * (1. - stTop);
            vec2 stUv = (vStP.xz + stO - uStnR.xy) * uStnR.zw; vec4 stn = texture2D(uStn, stUv); float stH = stn.r + .6 * stn.g, stX = dot(texture2D(uStn, stUv + vec2(uStnE.x, 0.)).rg, vec2(1., .6)) - stH, stZ = dot(texture2D(uStn, stUv + vec2(0., uStnE.y)).rg, vec2(1., .6)) - stH;
            float stCov = smoothstep(.03, .45, stn.r) * .92, stWet = smoothstep(.06, .4, stn.g), stSh = max(stCov, stWet);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.74, .7, .64), stWet * (1. - stCov)); /* wet wood is darker */
            diffuseColor.rgb = mix(diffuseColor.rgb, uStnC * mix(uStnDry, 1., stWet), stCov);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(.82, .2, stWet), stSh);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * vec3(-stX, 0., -stZ) * (2.6 * stTop * stSh));'); };
      m.customProgramCacheKey = () => key + '|stain'; m.needsUpdate = true; },
    clear() { a.dispose(); b.dispose(); sg.dispose(); quad.dispose(); stampMat.dispose(); simMat.dispose(); } };
}
