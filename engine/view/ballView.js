// The ball's skin: the frozen game's, line for line. His bronze pictures mapped from three sides; scratches painted once into
// a map on the skin (one texture read after that); dents pressed into the shape in the vertex shader; snow, mud and sand that
// stick where the ball touched them, wetness that dries in patches, frost, and tarnish. It mirrors the live picture of the box
// and the sky (view/stage.js) and darkens in a wall's shadow (view/rayLight.js). What marks the ball is decided by rules/life.js.
import * as THREE from 'three';
import { patch } from './patch.js';
import { PIC, loadImage } from './assets.js';
const R0 = 5.6, Q = { has: () => false }; /* the frozen game's test switches, all off */
const NOISE_V = `

float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ p = mat3(.80, .36, -.48, -.60, .48, -.64, 0., .80, .60) * p; vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); /* rotated, quintic: no square cells at a threshold */
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float f3(vec3 p){ return n3(p) * .55 + n3(p * 2.07 + 11.) * .3 + n3(p * 4.3 + 23.) * .15; }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`; // the vertex-safe part (no derivatives)
const MARK_GLSL = `
    float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
      return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y),
                 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }
    /* one mark (demo2 MARK_GLSL): 0 scrape (parallel lines), 1 gouge (one long line), 3 chatter (ticks across the path), 4 scuff (a rubbed patch) */
    float scratch(vec3 gN, vec4 A, vec4 B, float L, float ty){ float sd = B.w, u = atan(dot(gN, B.xyz), dot(gN, A.xyz)), v = asin(clamp(dot(gN, cross(A.xyz, B.xyz)), -1., 1.));
      if (u < -.05 || u > L + .05 || abs(v) > A.w + .1) return 0.; float un = clamp(u / L, 0., 1.), ends = smoothstep(0., .03, u) * smoothstep(L, L - .05, u), r1 = h3(vec3(sd, 1., 7.)), r2 = h3(vec3(sd, 2., 7.)), r3 = h3(vec3(sd, 3., 7.));
      if (ty < .5) { v += (.004 + .008 * r1) * sin(u * (3. + 5. * r2) + sd) + .003 * sin(u * 23. + sd * 2.); float sp = .042 + .03 * r3, id = floor(v / sp), f = abs(fract(v / sp) - .5);
        float on = step(.3, h3(vec3(id, sd, 1.))), st = L * .35 * h3(vec3(id, sd, 3.)), en = L * (.4 + .6 * h3(vec3(id, sd, 2.))), wl = .04 + .12 * h3(vec3(id, sd, 4.));
        return smoothstep(wl + .14, wl, f) * on * (.78 + .22 * h3(vec3(id, sd, 6.))) * smoothstep(st, st + .03, u) * smoothstep(en, en - .06, u) * smoothstep(A.w, A.w * .6, abs(v)); }
      if (ty < 1.5) { float tp = pow(4. * un * (1. - un), .35), vc = v - (r1 - .5) * .35 * un * un - .01 * sin(u * (9. + 9. * r2) + sd), w = (.011 + .013 * r3) * tp;
        return smoothstep(w, w * .35, abs(vc)) * ends; }
      if (ty < 3.5) { float pr = .045 + .04 * r1, id = floor(u / pr), f = abs(fract(u / pr + .25 * sin(v * (20. + 30. * r2) + sd)) - .5), hw = A.w * (.5 + .5 * h3(vec3(id, sd, 2.)));
        return smoothstep(.2, .07, f) * step(.2, h3(vec3(id, sd, 1.))) * smoothstep(hw, hw * .5, abs(v)) * (1. - .55 * un) * ends; }
      float e = length(vec2((un - .5) * 2., v / A.w)) + .5 * (n3(gN * 9. + sd) - .5), br = n3(vec3(u * 5. + sd, v * 70., sd));
      return (.36 + .5 * smoothstep(.45, .8, br)) * smoothstep(1., .5, e); }`;

export function makeBallView(renderer, ballMat, board, feeds) { /* feeds: { cube: () => texture, light: the ray light or null } */
  const { W, H } = board, cubeRT = { texture: null }, RU = feeds.light ? feeds.light.U : null, ballQ = new THREE.Quaternion();
const NDN = 16, BAKE = 1024; /* scratches and dents: 1024 (was 512; robert Dec 26: the tiny ball close up showed blurry scratches) */
const bakeRT = new THREE.WebGLRenderTarget(BAKE, BAKE, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
const OCT = `vec2 octEnc(vec3 n){ n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 p = n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return p * .5 + .5; }
    vec3 octDec(vec2 uv){ vec2 f = uv * 2. - 1.; vec3 n = vec3(f, 1. - abs(f.x) - abs(f.y)); float t = max(-n.z, 0.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }`;
const bU = { uCube: { value: cubeRT.texture }, uBake: { value: bakeRT.texture }, uDn: { value: new Float32Array(NDN * 4) }, uDn2: { value: new Float32Array(NDN * 4) }, uCoat: { value: new THREE.Vector4(0, 0, 0, 0) }, uAge: { value: new THREE.Vector4(0, 0, 0, 0) }, uDir: { value: null }, uBR: { value: new THREE.Matrix3() }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunK: { value: new THREE.Vector3(1, 1, 1) } };
// stains on the ball: snow, mud and sand picked up in the loose layers (x, y, z), and wetness (w). They ride on the ball's skin and wear off: snow melts, sand falls away, mud dries and stays longest, water washes the rest
const CMW = 128, CMH = 64, CMD = new Uint8Array(CMW * CMH * 4), CMT = new THREE.DataTexture(CMD, CMW, CMH, THREE.RGBAFormat); CMT.magFilter = CMT.minFilter = THREE.LinearFilter; CMT.wrapS = THREE.RepeatWrapping; CMT.needsUpdate = true; bU.uCM = { value: CMT };
// where the coat sits on the ball (robert Dec 24: snow must stick only where the ball touched the snow, along its roll): a lat-long map in the ball's own frame
const CMN = (() => { /* robert Dec 26: the coat followed the roll "like tape". A fixed clump field on the ball's skin (two octaves of value noise, one per material) breaks the band into blobs with ragged edges */
  const h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); }, sm = (t) => t * t * (3 - 2 * t);
  const vn = (x, y, z) => { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz), L = (a, b, t) => a + (b - a) * t;
    return L(L(L(h(ix, iy, iz), h(ix + 1, iy, iz), fx), L(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), fx), fy), L(L(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), fx), L(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), fx), fy), fz); };
  const a = [new Float32Array(CMW * CMH), new Float32Array(CMW * CMH), new Float32Array(CMW * CMH)];
  for (let k = 0; k < 3; k++) for (let j = 0; j < CMH; j++) { const th = (j + .5) / CMH * Math.PI; for (let i = 0; i < CMW; i++) { const ph = ((i + .5) / CMW - .5) * 2 * Math.PI, x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph), o = k * 9.7;
    a[k][j * CMW + i] = .62 * vn(x * 2.6 + o, y * 2.6, z * 2.6) + .38 * vn(x * 7 + o + 3, y * 7, z * 7); } } return a; })();
function cmStamp(k, amt) { const jx = (Math.random() - .5) * .35, jz = (Math.random() - .5) * .35, [lx, ly, lz] = toLocal(jx, -1, jz), ln = Math.hypot(lx, ly, lz), rr = 0.3 + 0.25 * Math.random(); /* each press lands a little off the contact point and a different size */ /* the patch of skin pressed into the layer: ~35 degrees round the contact point */
  for (let j = 0; j < CMH; j++) { const th = (j + .5) / CMH * Math.PI, sy = Math.cos(th), sr = Math.sin(th); for (let i = 0; i < CMW; i++) { const ph = ((i + .5) / CMW - .5) * 2 * Math.PI, dx = sr * Math.cos(ph), dz = sr * Math.sin(ph), d = Math.acos(Math.max(-1, Math.min(1, (dx * lx + sy * ly + dz * lz) / ln)));
      if (d > rr) continue; const n = (j * CMW + i) * 4 + k, q = Math.min(1, (rr - d) / (rr * .7)), cl = Math.min(1, Math.max(0, (CMN[k][j * CMW + i] - .35) * 2.2 + CMD[n] / 600)), w = q * q * (3 - 2 * q) * cl; /* clumps take, gaps stay bare, an existing clump keeps growing */ CMD[n] = Math.max(CMD[n], Math.min(255 * w, CMD[n] + amt * 1020 * w)); } /* touched skin, with a soft edge: no saturated plateau with a hard step */ } CMT.needsUpdate = true; }
function cmShed(k, p) { let any = false; for (let n = k, t = 0; n < CMD.length; n += 4, t++) if (CMD[n] && CMN[k][t] < p) { CMD[n] = Math.floor(CMD[n] * .8); any = true; } if (any) CMT.needsUpdate = true; } /* rolling on clean wood the thinnest clumps break off first */
function cmFade(k, f) { let any = false; for (let n = k; n < CMD.length; n += 4) if (CMD[n]) { CMD[n] = Math.floor(CMD[n] * f); any = true; } if (any) CMT.needsUpdate = true; }
bU.uFrost = { value: 0 }; bU.uSunSp = { value: 1 }; bU.uEnvT = { value: new THREE.Vector3(1, 1, 1) }; const COAT = bU.uCoat.value; bU.uDkOn = { value: 1 }; bU.uBoardO = { value: new THREE.Vector3() }; bU.uBoardN = { value: new THREE.Vector3(0, 1, 0) };
// The reflection reads the live cube directly from its mipmaps (blur by roughness). Using it as three envMap
// re-ran a full PMREM bake every update: about 7 of 8.7 GPU ms on the Mac (QA of 1104).
  const pic = async (key, name, srgb, an) => { const im = await loadImage(PIC[name]); const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = an; t.needsUpdate = true; bU[key].value = t; };
  bU.uFrC = { value: null }; bU.uFrB = { value: null }; bU.uFrOn = { value: 0 }; Promise.all([pic('uFrC', 'frostCol', 1, 1), pic('uFrB', 'frostBump', 0, 1)]).then(() => { bU.uFrOn.value = 1; }); /* his frost crystals */
  bU.uScM = { value: null }; pic('uScM', 'scratchM', 0, 8); /* his fine scratches and pits on the bronze */
  bU.uBzC = { value: null }; bU.uBzB = { value: null }; bU.uBzR = { value: null }; bU.uBzOn = { value: 0 }; Promise.all([pic('uBzC', 'bronzeCol', 1, 4), pic('uBzB', 'bronzeBump', 0, 4), pic('uBzR', 'bronzeRough', 0, 4)]).then(() => { bU.uBzOn.value = 1; }); /* his bronze set, mapped in the ball's own space from 3 sides */
  bU.uRTS = RU ? RU.uRTS : { value: null }; bU.uRTon = { value: 0 }; bU.uSunBB = RU ? RU.uSunB : { value: new THREE.Vector3(0, 1, 0) }; /* in a wall's shadow the ball darkens: it reads the floor's sun visibility where its own sun ray lands */
patch(ballMat, 'ball', bU, '', { head: 'uniform sampler2D uRTS; uniform float uRTon; uniform vec3 uSunBB; float gSv = 1.; uniform sampler2D uScM; float gMs = 0.; uniform sampler2D uFrC, uFrB; uniform float uFrOn; uniform sampler2D uBzC, uBzB, uBzR; uniform float uBzOn; float gBh = 0., gBr = -1.; uniform float uFrost; float gFr = 0., gSp = 0.; uniform float uDkOn; uniform vec3 uBoardO, uBoardN; uniform samplerCube uCube; uniform sampler2D uBake; uniform vec4 uCoat; uniform vec4 uAge; uniform sampler2D uCM; uniform sampler2D uDir; uniform mat3 uBR; uniform vec3 uSunV, uSunK; uniform float uSunSp; uniform vec3 uEnvT; vec3 kC; float gB, gS, gC, gCr, gT, gCh, gWm; vec2 llUV(vec3 d){ return vec2(atan(d.z, d.x) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.1415927); }' + OCT,
  vhead: NOISE_V + `uniform vec4 uCoat; uniform sampler2D uCM; vec3 kC; vec2 llUV(vec3 d){ return vec2(atan(d.z, d.x) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.1415927); } uniform vec4 uDn[${NDN}]; uniform vec4 uDn2[${NDN}];
    float coatH(vec3 op){ vec3 cp = op * .55; float pa = f3(cp * .9 + 1.7), pg = n3(cp * 3.3 + 5.);
      float ms = smoothstep(.97 - kC.x, 1.3 - kC.x, pa + .1 * pg), mm = smoothstep(.97 - kC.y, 1.28 - kC.y, pa * .8 + .25 * n3(cp * 2.2 + 9.)), md = smoothstep(.97 - kC.z, 1.2 - kC.z, .55 * pa + .45 * pg); /* wider than the colour edge: the cake rises smoothly from its rim */
      float lump = n3(cp * 3.1) * .6 + n3(cp * 5.3 + 3.) * .4; return ms * (.35 + .5 * lump) + mm * (.45 + .45 * lump) + md * (.15 + .15 * pg); } /* stains have volume: snow clumps, mud cakes, a crust of sand, in mm (robert Dec 24) */
    float vn(vec3 p){ return sin(p.x * 1.7 + sin(p.y * 2.3)) * sin(p.z * 1.9 + sin(p.x * 1.3)) * .5 + .5; }
    float dentR(vec3 n){ float acc = 0.; for (int i = 0; i < ${NDN}; i++) { float h = uDn[i].w; if (h > 0.) { vec3 d = uDn[i].xyz; float c = dot(n, d), rr = 0.;
        if (uDn2[i].w < .5) { float lim = 1. - h * (1. + .3 * (vn(n * 5. + d * 3.) - .5)); if (c > lim) { float e = 1. - lim / c; rr = e * e / (e + .25 * h); } }
        else { float a = .42 + .9 * h, th = acos(clamp(c, -1., 1.)); if (th < a) { float q = 1. - th * th / (a * a); rr = h * q * q * (1. + .25 * (vn(n * 6.) - .5)); } }
        float r3 = rr * rr * rr; acc += r3 * r3; } } return 1. - pow(acc, 1. / 6.); }`,
  vnormal: `vec3 gn0 = normalize(position); float dR = dentR(gn0);
    if (dR < 1. || dentR(normalize(gn0 + vec3(.03, .02, -.025))) < 1.) { vec3 t1 = normalize(cross(gn0, abs(gn0.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), t2 = cross(gn0, t1);
      vec3 n1 = normalize(gn0 + t1 * .022), n2 = normalize(gn0 + t2 * .022); vec3 nn = normalize(cross(n1 * dentR(n1) - gn0 * dR, n2 * dentR(n2) - gn0 * dR)); if (dot(nn, gn0) < 0.) nn = -nn; objectNormal = nn; }`,
  vbegin: `transformed *= dR; kC = uCoat.xyz * textureLod(uCM, llUV(normalize(position)), 0.).rgb; if (kC.x + kC.y + kC.z > .01) transformed *= 1. + coatH(position) / ${R0.toFixed(2)};`,
  light: `{ vec3 rv = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance += textureLod(uCube, rv, 1.3 + material.roughness * 7.).rgb; reflectedLight.directSpecular *= uSunSp; radiance *= uEnvT; if (uRTon > .5) { vec3 Ls = normalize(uSunBB); vec2 fp = vWp.xz - Ls.xz * max(vWp.y, 0.) / max(Ls.y, .15); float sv = texture2D(uRTS, (fp + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)})).r; reflectedLight.directDiffuse *= sv; reflectedLight.directSpecular *= sv; radiance *= mix(.6, 1., sv); gSv = sv; } }` /* robert Dec 27 (item 10, the ball looked sunny on L15): under cloud the sun's hot spot fades and the reflection goes cool and grey */,
  out: `gl_FragColor.rgb += vec3(2.4, 2.6, 2.9) * gSp * gSv; { vec3 nO = normalize(vOp); vec3 dq = texture2D(uDir, octEnc(nO)).rgb; if (dq.z > .02) { float coh = length(dq.xy) / dq.z; vec3 e1 = normalize(cross(nO, abs(nO.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), e2 = cross(nO, e1); float a = .5 * atan(dq.y, dq.x); vec3 T = normalize(uBR * (cos(a) * e1 + sin(a) * e2)); vec3 V = normalize(vViewPosition), Hh = normalize(uSunV + V); float th = dot(T, Hh), kk = pow(max(0., 1. - th * th), 40.) + .3 * pow(max(0., 1. - th * th), 8.); gl_FragColor.rgb += gSv * uSunK * vec3(1., .78, .52) * min(kk * coh * min(1., dq.z * 2.) * .7, .35) * gS * (1. - gC) * (1. - gWm) * smoothstep(0., .4, dot(normal, uSunV)); } } /* Mac 1315: only 2/255 on the phone: the glint now covers the whole scratched band (direction map), not just the cut pixels */ /* Groove trick 3: scratches that run the same way catch the sun as one sliding line (Kajiya-Kay along the scratch direction); crossed scratches cancel to a haze */
  if (uDkOn > .5) { float dk = smoothstep(-.5, -10., dot(vWp - uBoardO, uBoardN)); gl_FragColor.rgb *= 1. - dk; }` /* robert Dec 24: a ball down a hole goes into the dark, from the bottom up as it sinks below the board */,
  color: `gWm = uCoat.w > .001 ? smoothstep(-.06, .06, uCoat.w * 1.3 - .3 - .55 * n3(vOp * .8 + 7.)) : 0.; /* Groove trick 3: the ball dries in patches, not all at once */ kC = uCoat.xyz * texture2D(uCM, llUV(normalize(vOp))).rgb; float m = fbm(vOp.xz * .9 + vOp.y * .7) * .6 + n2(vOp.xy * 3.1 + vOp.z) * .4; gB = m; diffuseColor.rgb *= .9 + .2 * m;
    if (uBzOn > .5) { vec3 tw = pow(abs(normalize(vOp)), vec3(4.)); tw /= tw.x + tw.y + tw.z; vec3 q = vOp / 7.; vec2 ux = q.zy, uy = q.xz + .37, uz = q.xy + .71;
      diffuseColor.rgb = texture2D(uBzC, ux).rgb * tw.x + texture2D(uBzC, uy).rgb * tw.y + texture2D(uBzC, uz).rgb * tw.z;
      gBh = dot(vec3(texture2D(uBzB, ux).r, texture2D(uBzB, uy).r, texture2D(uBzB, uz).r), tw); gBr = dot(vec3(texture2D(uBzR, ux, 4.).r, texture2D(uBzR, uy, 4.).r, texture2D(uBzR, uz, 4.).r), tw); /* Mac 1426: per-pixel roughness and relief made the mirror glitter; only its broad satin patches are kept */
      m = clamp(.5 + (gBh - .5) * 1.4, 0., 1.); gB = m;
      { vec3 q2 = vOp / 9.; gMs = dot(vec3(texture2D(uScM, q2.zy + .13).r, texture2D(uScM, q2.xz + .51).r, texture2D(uScM, q2.xy + .29).r), tw); gMs *= .55 + .45 * uAge.x; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .72, .42), gMs * .35); /* panel Dec 27: half the contrast: polished bronze, not worn out */ } } /* his hairline scratches and pits: a touch paler raw bronze, rougher in the cut; mipped, so they fade to a faint satin from afar */ /* his colour, relief and roughness; tarnish still settles in its low spots */
    float sk = texture2D(uBake, octEnc(normalize(vOp))).r; float skw = fwidth(sk) + .04; gS = smoothstep(.28 - skw, .28 + skw, sk) * .8; /* robert Dec 27 (panel): marks were white blocky strokes: soft-edged from the 1024 skin map, a change in the shine, never paint */ /* scratches: cut through the old skin to raw, brighter bronze */
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .52, .2), gS * (.25 + .3 * smoothstep(.45, .9, sk)));
    { float cr = 1. - smoothstep(.25, .75, m); gT = uAge.x * (.35 + .65 * cr) * (1. - gS); /* tarnish: real days darken the bronze, deepest in the low spots; fresh scratches stay bright */
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42, .33, .26), gT);
      float vg = uAge.y * smoothstep(.62, .8, fbm(vOp.xz * 1.7 + vOp.y * 1.3 + 3.)) * cr; diffuseColor.rgb = mix(diffuseColor.rgb, s2l(vec3(.48, .66, .56)), vg); gT = max(gT, vg * 1.4); } /* verdigris after a month: pale crusty green patches */
    vec3 cp = vOp * .55; float pa = f3(cp * .9 + 1.7), pg = n3(cp * 3.3 + 5.);
    float aw = clamp(fwidth(pa) * 2.5 + fwidth(pg) * .4, .05, .25), ms = smoothstep(1. - kC.x, 1.12 - kC.x + aw, pa + .1 * pg), mm = smoothstep(1. - kC.y, 1.1 - kC.y + aw, pa * .8 + .25 * n3(cp * 2.2 + 9.)), md = smoothstep(1. - kC.z, 1.08 - kC.z + aw, .55 * pa + .45 * pg); /* edge widened by the pixel footprint: no stair steps */
    gC = max(ms, max(mm, md)); vec3 cc = s2l(vec3(.93, .95, .98)) * ms + s2l(mix(vec3(.28, .30, .29), vec3(.40, .43, .41), smoothstep(.3, .9, n3(cp * 1.3 + 4.)))) * mm /* Mac 1712: a touch warmer, toward the floor mud */ /* robert's mud refs: grey-brown, drying paler on the bumps (was warm brown = chocolate) */ + s2l(vec3(.80, .68, .48) * (.85 + .3 * pg)) * md;
    gCh = ms * (.35 + .5 * (n3(cp * 3.1) * .6 + n3(cp * 5.3 + 3.) * .4)) + mm * (.45 + .45 * (n3(cp * 3.1) * .6 + n3(cp * 5.3 + 3.) * .4)) + md * (.15 + .15 * pg);
    float cw = ms + mm + md; if (cw > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, cc / cw, gC);
    gCr = (ms * mix(.72, .45, uCoat.w) + mm * mix(mix(.94, .78, smoothstep(.35, .75, n3(cp * 1.3 + 4.))), .6, uCoat.w) /* Mac 1706: a glossier mud coat caught the sky and read pale like snow */ + md * mix(.95, .6, uCoat.w)) / max(cw, 1e-3); /* PBR coats (robert Dec 24): fresh snow .72 (sparkle from glints, not gloss), dry sand .95, mud .55 wet in the hollows to .88 on the drying crust; wet (uCoat.w) lowers each: wet snow .45, wet sand .6, wet mud .38 */ diffuseColor.rgb *= 1. - .25 * uCoat.w * (1. - gC); /* wet bronze reads darker */`,
  rough: `roughnessFactor = mix(mix(mix((gBr >= 0. ? .12 + .16 * gBr : .16 + .12 * gB) + .15 * gMs, .34, gS * .7), .5, min(1., gT * .8)) * (1. - .4 * gWm), gCr, gC); if (gWm > .02) { vec3 dq = vOp * 2.3; float dd = length(fract(dq) - .5) - .18 - .12 * h21(floor(dq.xz + dq.y)); roughnessFactor = mix(roughnessFactor, .03, gWm * (1. - gC) * smoothstep(fwidth(dd) + .04, -fwidth(dd) - .04, dd)); } /* while wet the ball carries drops: glassy spots that go as it dries */ if (uAge.z > .01) { vec3 dq2 = vOp * 1.7 + 11.; vec3 ci = floor(dq2); float hA = h21(ci.xz + ci.y * 7.1), hB = h21(ci.zy + ci.x * 3.7 + 5.); vec3 off = vec3(hA - .5, hB - .5, h21(ci.xy + 2.3) - .5) * .5; float dd2 = length(fract(dq2) - .5 - off) - .07 - .13 * hB; float rg = step(.55, hA) * smoothstep(.045 + fwidth(dd2) * 1.5, 0., abs(dd2 + .01)) * (1. - gWm) * uAge.z * (1. - gC); diffuseColor.rgb = mix(diffuseColor.rgb, s2l(vec3(.78, .74, .66)), rg * .45); roughnessFactor = mix(roughnessFactor, .55, rg); } /* where the drops dried they leave faint mineral rings; rolling wears them off */
    if (uFrost > .005) { float fm = smoothstep(0., .35, uFrost * 1.35 - .35 * n3(vOp * 1.6 + 3.) - .1) * (1. - gC); vec3 frc = s2l(vec3(.80, .86, .92)) * .9;
      if (uFrOn > .5) { vec3 tw = pow(abs(normalize(vOp)), vec3(4.)); tw /= tw.x + tw.y + tw.z; vec3 q = vOp / 6.; vec2 ux = q.zy, uy = q.xz + .37, uz = q.xy + .71;
        float fb = dot(vec3(texture2D(uFrB, ux, 1.).r, texture2D(uFrB, uy, 1.).r, texture2D(uFrB, uz, 1.).r), tw); frc = (texture2D(uFrC, ux, 1.).rgb * tw.x + texture2D(uFrC, uy, 1.).rgb * tw.y + texture2D(uFrC, uz, 1.).rgb * tw.z) * 1.15;
        fm = smoothstep(0., .25, uFrost * 1.6 - (1. - fb) * .95 - .2 * n3(vOp * 1.6 + 3.)) * (1. - gC); } /* his crystals grow from their bright branches outward as the ball chills */ /* robert Dec 26: on snow the ball first freezes: a pale icy frost creeps over the bronze in patches */
      diffuseColor.rgb = mix(diffuseColor.rgb, frc, fm * (uFrOn > .5 ? .75 : .5)); roughnessFactor = mix(roughnessFactor, .42, fm * .7); gFr = fm;
      vec3 fc = floor(vOp * 11.); vec2 fk = fc.xz + fc.y * 7.1; float fh = h21(fk + 3.1); vec3 fp = fract(vOp * 11.) - .5 - (vec3(h21(fk + 1.), h21(fk + 2.), fh) - .5) * .5; float tw = .5 + .5 * sin(dot(normalize(cameraPosition - vOp), vec3(13., 17., 11.)) * 2. + fh * 40.);
      gSp = step(.6, fh) * smoothstep(.12, .03, length(fp)) * tw * fm; } /* ice crystals: tiny glints that come and go as the ball and the view turn */`,
  normal: `metalnessFactor = mix(metalnessFactor, 0., gC);  if (gCh > .001) { vec3 cq = vOp * .55; float qa = f3(cq * .9 + 1.7); float wS = smoothstep(.97 - kC.x, 1.3 - kC.x, qa), wM = smoothstep(.97 - kC.y, 1.28 - kC.y, qa * .8 + .25 * n3(cq * 2.2 + 9.)), wD = smoothstep(.97 - kC.z, 1.2 - kC.z, qa); float hb = wS * .6 + wM * .8 + wD * .3;
      float fw = length(fwidth(vOp)); float aa1 = 1. - smoothstep(.25, .7, fw * 4.), aa2 = 1. - smoothstep(.25, .7, fw * 11.), aa3 = 1. - smoothstep(.25, .7, fw * 24.); float dry = 1. - .6 * uCoat.w;
      hb += wS * (.16 * n3(vOp * 1.6 + 2.) + .07 * aa1 * n3(vOp * 4.3) + .03 * aa2 * n3(vOp * 11.)) * mix(1., .5, uCoat.w); /* snow: soft packed clumps, a fine crystal tooth; wet snow slumps smooth */
      hb += wM * (.22 * n3(vOp * 1.3 + 5.) + .12 * aa1 * n3(vOp * 3.7 + 1.) + .06 * aa2 * n3(vOp * 9.) * dry + .04 * aa3 * step(.82, n3(vOp * 20.)) * dry); /* mud: clods, smears, grit and pressed-in grains; wet mud smooths over */
      hb += wD * (.05 * n3(vOp * 2.5) + .08 * aa2 * n3(vOp * 10.) + .06 * aa3 * n3(vOp * 22.)) * dry; /* sand: a stuck crust of single grains (about 0.1-0.2 mm), little large shape */
      normal = bumpN(normal, -vViewPosition, hb, .28); } /* the bump follows the smooth cake shape, never the sharp colour edge (2x2 steps) */` });
  const AGE = bU.uAge.value;
const bakeMat = new THREE.ShaderMaterial({ uniforms: { A: { value: new THREE.Vector4() }, B: { value: new THREE.Vector4() }, L: { value: 0 }, Ty: { value: 0 }, K: { value: 1 } }, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'varying vec2 vUv; uniform vec4 A; uniform vec4 B; uniform float L; uniform float Ty; uniform float K;' + OCT + MARK_GLSL + `void main(){ vec3 n = octDec(vUv);
    gl_FragColor = vec4(scratch(n, A, B, L, Ty) * K, 0., 0., 0.); }` });
const dirRT = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); bU.uDir.value = dirRT.texture; /* scratch direction, summed as a doubled angle so parallel lines add and crossed ones cancel */
const dirMat = new THREE.ShaderMaterial({ uniforms: bakeMat.uniforms, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'varying vec2 vUv; uniform vec4 A; uniform vec4 B; uniform float L; uniform float Ty; uniform float K;' + OCT + MARK_GLSL + `void main(){ vec3 n = octDec(vUv); float m = Ty > 3.5 ? 0. : scratch(n, A, B, L, Ty) * K; if (m <= 0.) discard;
    vec3 T = normalize(cross(normalize(cross(A.xyz, B.xyz)), n)); if (Ty > 2.5) T = cross(n, T); vec3 e1 = normalize(cross(n, abs(n.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), e2 = cross(n, e1); float a = 2. * atan(dot(T, e2), dot(T, e1));
    gl_FragColor = vec4(cos(a) * m, sin(a) * m, m, 0.); }` });
const dirScene = new THREE.Scene(); { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dirMat); q.frustumCulled = false; dirScene.add(q); }
const bakeScene = new THREE.Scene(), bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bakeMat); q.frustumCulled = false; bakeScene.add(q); }
  const qInv = new THREE.Quaternion(), tv3 = new THREE.Vector3(), _m4 = new THREE.Matrix4(); let shown = null, nSc = -1, coatAt = 0;
  function toLocal(x, y, z) { qInv.copy(ballQ).invert(); tv3.set(x, y, z).normalize().applyQuaternion(qInv); return [tv3.x, tv3.y, tv3.z]; }
  function dentSync(life) { const A = bU.uDn.value, B = bU.uDn2.value; A.fill(0); B.fill(0); life.dents.forEach((d, i) => { if (i >= NDN) return; A.set(d.d, i * 4); A[i * 4 + 3] = d.h; B[i * 4 + 3] = d.k; }); }
  function scDraw(s) { const u = bakeMat.uniforms; u.A.value.set(s.d[0], s.d[1], s.d[2], s.b); u.B.value.set(s.t[0], s.t[1], s.t[2], s.sd); u.L.value = s.L; u.Ty.value = s.ty; u.K.value = s.k;
    const rt = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.setRenderTarget(bakeRT); renderer.autoClear = false; renderer.render(bakeScene, bakeCam); renderer.setRenderTarget(dirRT); renderer.render(dirScene, bakeCam); renderer.autoClear = ac; renderer.setRenderTarget(rt); }
  let nDrawn = 0; function rebake(life) { const rt = renderer.getRenderTarget(), cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setRenderTarget(bakeRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.setRenderTarget(dirRT); renderer.clear(); renderer.setRenderTarget(rt); renderer.setClearColor(cc, ca); for (const s of life.sc) scDraw(s); }
  return {
    // life = the ball's marks and coats as the rules keep them (rules/life.js); b = the ball; mesh = its mesh; sun = the stage's sun light
    sync(life, b, mesh, camera, sun, weather) { ballQ.set(b.q[0], b.q[1], b.q[2], b.q[3]);
      if (life !== shown || life.rev !== nSc) { if (life !== shown || life.sc.length < nDrawn || life.redo) { rebake(life); } else for (let k = nDrawn; k < life.sc.length; k++) scDraw(life.sc[k]); /* every scratch since the last picture, not only the newest (two knocks in one frame lost one) */ nDrawn = life.sc.length; shown = life; nSc = life.rev; life.redo = false; dentSync(life); } /* a new scratch is painted onto the map once */
      COAT.set(life.coat[0], life.coat[1], life.coat[2], life.coat[3]); bU.uFrost.value = life.frost; AGE.set(life.age[0], life.age[1], life.age[2], 0);
      for (const st of life.stamps) cmStamp(st[0], st[1]); life.stamps.length = 0; for (const sh of life.sheds) cmShed(sh[0], sh[1]); life.sheds.length = 0; for (let k = 0; k < 3; k++) if (life.coat[k] < .01 && coatAt++ % 6 === 0) cmFade(k, .9); /* a coat worn away leaves no map behind */
      mesh.updateMatrixWorld(); bU.uBR.value.setFromMatrix4(_m4.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)); bU.uSunV.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(camera.matrixWorldInverse); bU.uSunK.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity);
      const cube = feeds.cube(); if (cube) bU.uCube.value = cube; bU.uRTon.value = feeds.light && feeds.light.on ? 1 : 0;
      bU.uSunSp.value = ({ rain: .03, snow: .12 }[weather] ?? 1); bU.uEnvT.value.set(...({ rain: [.78, .84, .92], snow: [.9, .94, 1] }[weather] || [1, 1, 1])); /* under cloud the ball has no hard sun glint and mirrors a cooler sky */ },
    clear() { bakeRT.dispose(); dirRT.dispose(); CMT.dispose(); bakeMat.dispose(); dirMat.dispose(); } };
}
