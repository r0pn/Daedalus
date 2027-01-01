// Ray-traced light on the board's ground (moved over from the frozen game, where robert judged it "much better" than a
// blurred shadow map). A maze is boxes standing on a plane, so the light on the ground can be worked out exactly:
//   sun  each frame the sun moved: from every point of the ground a ray goes toward the sun through the wall boxes.
//        The sun is a disc of 2.5 degrees, so a shadow is sharp at the foot of a wall and widens with distance.
//   sky  once per board: 64 rays round each point tell how much sky it sees (corners and wall feet are darker, in a long
//        soft gradient) and how much sunlight the walls bounce onto it (cast again when the sun has swung 2 degrees).
//   ball an exact soft shadow of a sphere, worked out in the ground's own shader.
//   near once per board: how far each point is from the nearest wall. Where two things meet (wall on floor, wall against wall or
//        rim) little light gets in: the floor and the wall faces read this picture for a soft, tight contact shade.
//   glow the ball is a sphere, so what it hides of the sky (contact shade) and the light its sunlit bronze throws back onto the
//        floor and the walls beside it are worked out exactly, with no extra picture (ballGI below).
// Shade is never grey: light that is kept out of a corner has first bounced off the wood, so shade takes the wood's own
// colour (MB below), and a shadow's soft edge runs warm.
// Any ground material takes this light through patch(): floor now, sand, snow, mud and water as they move over.
import * as THREE from 'three';
import { GI } from './look.js';

const BRONZE = [0.71, 0.37, 0.09]; // the ball's own colour, as light
const SPOTS = [[0, 0, 0], [.75, 0, 0], [-.75, 0, 0], [0, .75, 0], [0, -.75, 0], [0, 0, .75], [0, 0, -.75], [.5, .5, .5], [-.5, .5, .5], [.5, .5, -.5], [-.5, .5, -.5], [.5, -.5, 0], [-.5, -.5, 0]]; // points of the ball, in radii

const PX = 4; // points of light per mm of board
export function makeRayLight(renderer) {
  const B = Array.from({ length: 48 }, () => new THREE.Vector4()), BH = new Float32Array(48), BR = new Float32Array(48), cam = new THREE.Camera();
  const size = new THREE.Vector2(1, 1), half = new THREE.Vector2(0.5, 0.5);
  const u = { uB: { value: B }, uBH: { value: BH }, uBR: { value: BR }, uBN: { value: 0 }, uS: { value: new THREE.Vector3(0, 1, 0) }, uTan: { value: Math.tan(2.5 * Math.PI / 180) }, uY0: { value: 0 }, uSize: { value: size }, uHalf: { value: half } };
  const su = Object.assign({}, u), wu = Object.assign({}, u, { uY0: { value: 5 } }), ku = Object.assign({ uSB: { value: new THREE.Vector3(0, 1, 0) } }, u), nu = Object.assign({ uTall: { value: 99 } }, u);
  const head = `precision highp float; varying vec2 vUv; uniform vec4 uB[48]; uniform float uBH[48], uBR[48]; uniform int uBN; uniform vec3 uS; uniform float uTan, uY0; uniform vec2 uSize, uHalf;
    float sdB(vec2 q, int i) { vec4 b = uB[i]; vec2 c = vec2(b.x + b.y, b.z + b.w) * .5, e = vec2(b.y - b.x, b.w - b.z) * .5 - uBR[i]; vec2 d = abs(q - c) - e; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uBR[i]; }
    vec2 P() { vec2 p = vUv * uSize - uHalf; /* a point under a wall takes the light of the nearest ground beside it: left black, it bled out along the wall's foot as a dark line (robert Dec 28: "the dark gap between floor and wall") */
      for (int i = 0; i < 48; i++) { if (i >= uBN) break; float d = sdB(p, i); if (d < .14) { vec2 g = vec2(sdB(p + vec2(.05, 0.), i) - sdB(p - vec2(.05, 0.), i), sdB(p + vec2(0., .05), i) - sdB(p - vec2(0., .05), i)); p += g / max(length(g), 1e-4) * (.14 - d); } } return p; }`;
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const sunFs = head + `void main() { vec2 p = P(); vec2 a = uS.xz / max(uS.y, .05); float vis = 1.;
    for (int i = 0; i < 48; i++) { if (i >= uBN) break; float h = uBH[i] - uY0; if (h <= .2) continue; /* uY0: the height the light is asked for (0 = the floor; half a wall up = the picture the wall faces read) */ if (sdB(p + a * (h * .5), i) > length(a) * h * .5 + 2.) continue;
      float yb = 0., db = 1e3; for (int k = 0; k < 40; k++) { float y = float(k) / 39. * h; float t = y / max(uS.y, .05); float w = max(t * uTan, .06);
        float d = sdB(p + a * y, i); if (d < db) { db = d; yb = y; } vis = min(vis, clamp(.5 + .5 * d / w, 0., 1.)); }
      if (db < 1.) { float st = h / 39.; for (int r = 0; r < 3; r++) { st *= .5; for (int q = 0; q < 2; q++) { float y = clamp(yb + (q == 0 ? -st : st), 0., h), d = sdB(p + a * y, i); if (d < db) { db = d; yb = y; } } } float w = max(yb / max(uS.y, .05) * uTan, .06); vis = min(vis, clamp(.5 + .5 * db / w, 0., 1.)); } /* robert Dec 31, run 2 board 19: 'horizontal stripes in the shadows of the lower wall'. Under a low sun the 40 steps up a tall wall land half a millimetre apart on the floor, and a wall one millimetre thin was caught now in its middle, now near its edge: bands in its shadow. The closest step is now refined three times (to a sixteenth of a millimetre) */ }
    vis = vis * vis * (3. - 2. * vis); gl_FragColor = vec4(vis, vis, vis, 1.); }`;
  const skyFs = head + `uniform vec3 uSB; void main() { vec2 p = P(); float occ = 0., bn = 0.; float j = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);
    for (int k = 0; k < 64; k++) { float ph = (float(k) + j) / 64. * 6.2832; vec2 d = vec2(cos(ph), sin(ph)), inv = 1. / (d + vec2(1e-6)); float best = 0., lit = 0.;
      for (int i = 0; i < 48; i++) { if (i >= uBN) break; vec4 b = uB[i];
        if (uBR[i] > (b.y - b.x) * .5 - .01) { vec2 oc = p - vec2(b.x + b.y, b.z + b.w) * .5; float r = uBR[i], bq = dot(oc, d), dq = bq * bq - dot(oc, oc) + r * r; if (dq > 0. && sqrt(dq) - bq > 0.) { float h = uBH[i], t = max(-bq - sqrt(dq), 0.), o = h * h / (h * h + t * t); if (o > best) { best = o; vec2 n = normalize(oc + d * t); lit = max(dot(vec3(n.x, 0., n.y), uSB), 0.) + .13; } } continue; } /* a round dowel hides the sky as a round stick, not as the square round it */
        vec2 t0 = (vec2(b.x, b.z) - p) * inv, t1 = (vec2(b.y, b.w) - p) * inv, tn = min(t0, t1), tf = max(t0, t1);
        float a0 = max(tn.x, tn.y), a1 = min(tf.x, tf.y); if (a1 > max(a0, 0.)) { float h = uBH[i], t = max(a0, 0.); float o = h * h / (h * h + t * t); /* cosine-weighted sky hidden below the wall top in this direction */
          if (o > best) { best = o; vec3 n = tn.x > tn.y ? vec3(-sign(d.x), 0., 0.) : vec3(0., 0., -sign(d.y)); lit = max(dot(n, uSB), 0.) + .13; } } }
      occ += best; bn += best * lit; }
    gl_FragColor = vec4(1. - occ / 64., bn / 64. / 1.2, 0., 1.); }`;
  const nearFs = head + `uniform float uTall; void main() { vec2 p = vUv * uSize - uHalf; float d = 8., dt = 8.; /* r: mm to the nearest wall, g: mm to the nearest wall that stands taller than the inner walls (the rim) */
    for (int i = 0; i < 48; i++) { if (i >= uBN) break; float s = max(sdB(p, i), 0.); d = min(d, s); if (uBH[i] > uTall) dt = min(dt, s); } gl_FragColor = vec4(d / 8., dt / 8., 0., 1.); }`;
  const quad = (fs, un) => { const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false }))); return sc; };
  const wallSc = quad(sunFs, wu), sunSc = quad(sunFs, su), skySc = quad(skyFs, ku), nearSc = quad(nearFs, nu);
  const draw = (sc, t) => { const o = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.render(sc, cam); renderer.setRenderTarget(o); };
  // what a ground material reads: the three pictures, the ball (x, y, z, r), the sun's direction and its light
  const U = { uRTS: { value: null }, uRTK: { value: null }, uRTB: { value: null }, uRTW: { value: null }, uRTSize: { value: size }, uRTHalf: { value: half }, uBall: { value: new THREE.Vector4(0, -999, 0, 1) }, uSunB: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Vector3(1, 1, 1) },
    uRTN: { value: null }, uBallC: { value: new THREE.Vector3() }, uGI: { value: new THREE.Vector4(GI.meet, GI.ball, GI.glow, GI.tint) }, uRimY: { value: 99 }, uFootY: { value: 0 }, uSunny: { value: 1 } /* share of the ball in the sun, eased */, uBsS: { value: 1 } /* how many times wider than the sun's own disc the edge of the ball's shadow is: a clouded sky is a wide lamp (Mac on 2004: the edge on snow and mud was harder than on bare wood) */, uBsA: { value: 0 } /* share of the sky's light the ball's shadow also takes, on covered boards: their skies are high or clouded, so the sun's share alone left the shadow too faint to see (Mac on 1921) */ }; /* uGI: contact shade where things meet, the ball's contact shade, the ball's thrown light, colour in the shade */
  // what any material needs to take the ball's contact shade and thrown light, and coloured shade
  const GLSL = `uniform sampler2D uRTN; uniform vec4 uBall, uGI; uniform vec3 uBallC, uSunB; uniform float uRimY, uFootY, uBsA, uBsS;
    vec3 MB(float v, vec3 al) { vec3 a = 2.0404 * al - .3324, b = -4.7951 * al + .6417, c = 2.7552 * al + .6903; vec3 m = max(vec3(v), ((v * a + b) * v + c) * v); return mix(vec3(v), m * (v / max(dot(m, vec3(.3, .55, .15)), 1e-3)), min(uGI.w, 1.)); } /* as dark as before, but in the wood's colour, not grey */ /* light kept out of a corner has bounced off the wood first: shade in the wood's colour (Jimenez's many-bounce fit) */
    vec4 ballGI(vec3 p, vec3 n) { vec3 d = uBall.xyz - p; float l2 = max(dot(d, d), 1e-4); vec3 dn = d * inversesqrt(l2); float f = clamp(max(dot(n, dn), 0.) * uBall.w * uBall.w / l2, 0., 1.); /* how much of this point's sky the ball fills (Quilez's sphere occlusion) */
      float lit = .5 + .5 * dot(dn, -normalize(uSunB)); /* this point sees the ball's sunny side, or its dark side */ return vec4(uBallC * (f * (1. - f) * 2. * (.1 + .9 * lit * lit)), f * sqrt(f)); } /* no glow at the touch itself: no light gets in there (robert Dec 28: on a sunny wall the contact point came out light, not shade). The glow is a ring round it */ /* the glow reaches wide; the shade stays close to the ball */
    vec3 ballShade(float a) { return mix(vec3(1.), vec3(.86, .6, .36), min(.85, a * .8 * uGI.y)); } /* what the ball hides is not lost: it comes back off the bronze, so its contact shade is bronze, never grey */
    vec3 ballTouch(vec3 p, vec3 n) { vec3 d = uBall.xyz - p; float h = dot(d, n); if (h <= 0.) return vec3(1.); float gap = max(h - uBall.w, 0.), w = .3 * uBall.w + gap * .9; /* the contact point: small and dark where the ball touches; as the ball rolls away it grows wider and fainter (robert Dec 28) */
      return mix(vec3(1.), vec3(.46, .27, .13), exp(-max(dot(d, d) - h * h, 0.) / (w * w)) * .85 / (1. + gap / (.28 * uBall.w)) * min(uGI.y, 1.)); }
    float ballSun(vec3 p) { vec3 rd = normalize(uSunB), oc = p - uBall.xyz; float b = dot(oc, rd), c = dot(oc, oc) - uBall.w * uBall.w, h = b * b - c; if (b >= 0.) return 1.; /* exact soft shadow of the ball (Quilez's sphere shadow), sun disc 2.5 deg: the floor and the walls read the same one */
      float dd = sqrt(max(0., uBall.w * uBall.w - h)) - uBall.w, tt = -b - sqrt(max(h, 0.)); float bs = smoothstep(0., 1., .5 + dd / max(2. * tt * .0437 * uBsS, .05 + .35 * (uBsS - 1.))); return smoothstep(0., 1., bs); }
    vec3 meetShade(float m, float k) { return mix(vec3(1.), vec3(.74, .6, .47), min(1., m * k)); } /* a crease is shade in the wood's own warm colour */`;
  let floorOn = true, tWall = null, tSun = null, tSky = null, tBnc = null, tNear = null, sunny = 1, n = 0, skyN = 0, last = null;
  const R = { U, on: false };
  // a new board: its walls as boxes (x0, x1, z0, z1, height, corner radius)
  R.level = (board, wallH, T, inner = board.walls.filter((w) => !w.outer), floor = true) => { floorOn = floor; U.uFootY.value = floor ? 0 : 2.4; U.uBsA.value = floor ? 0 : 0.45; U.uBsS.value = 1; /* floor false: a board under sand, snow or mud. Its walls and its cover still take the contact shade, the ball's exact shadow and thrown light (robert Dec 28: his approved shade was only on bare boards); the sun on the cover stays with the shadow map, which knows the cover's own relief */ /* inner: the inner walls as they are drawn (view/boardView.js runs them into what they touch) */ const { W, H } = board; for (const t of [tSun, tSky, tBnc, tWall, tNear]) if (t) t.dispose();
    const mk = (k) => new THREE.WebGLRenderTarget(Math.round(W * PX / k), Math.round(H * PX / k), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    tSun = mk(1); tSky = mk(1); tBnc = mk(2); tWall = mk(2); tNear = mk(1); U.uRTN.value = tNear.texture; U.uRTW.value = tWall.texture; U.uRTS.value = tSun.texture; U.uRTK.value = tSky.texture; U.uRTB.value = tBnc.texture; size.set(W, H); half.set(W / 2, H / 2);
    n = 0; const add = (x0, x1, z0, z1, h, r) => { if (n >= 48) return; B[n].set(x0, x1, z0, z1); BH[n] = h; BR[n] = r; n++; };
    add(-W / 2 - T, -W / 2, -H / 2 - T, H / 2 + T, wallH, 0); add(W / 2, W / 2 + T, -H / 2 - T, H / 2 + T, wallH, 0); add(-W / 2, W / 2, -H / 2 - T, -H / 2, wallH, 0); add(-W / 2, W / 2, H / 2, H / 2 + T, wallH, 0);
    for (const w of inner) add(w.x0, w.x1, w.z0, w.z1, w.h - 1.5, w.round ? w.round : Math.min(1.1, (w.x1 - w.x0) / 2 - 0.55, (w.z1 - w.z0) / 2 - 0.55) + 0.3);
    wu.uY0.value = Math.max(1, (board.walls.find((w) => !w.outer) || { h: wallH }).h - 1.5) * 0.5; u.uBN.value = su.uBN.value = wu.uBN.value = ku.uBN.value = nu.uBN.value = n; { const inner = (board.walls.find((w) => !w.outer) || { h: wallH }).h - 1.5; nu.uTall.value = inner + 0.7; U.uRimY.value = wallH > inner + 0.7 ? wallH - 0.5 : -1; } draw(nearSc, tNear); skyN = 3; last = null; R.on = true; };
  R.off = () => { R.on = false; };
  // each frame: sun = its direction seen from the board, light = its colour times its strength
  R.frame = (sun, light) => { U.uSunB.value.copy(sun); U.uSunC.value.copy(light); if (!R.on) return;
    { const b = U.uBall.value, ax = sun.x / Math.max(sun.y, 0.05), az = sun.z / Math.max(sun.y, 0.05); let v = 0; /* how much of the ball is in the sun: rays toward the sun from 13 points of it against the wall boxes. A share, never yes or no, and eased: its glow fades in and out of a shadow, it does not switch (robert Dec 28: "it switches on and off by going closer to the wall") */
      for (const [ox, oy, oz] of SPOTS) { const px = b.x + ox * b.w, py = b.y + oy * b.w, pz = b.z + oz * b.w; let lit = 1;
        for (let i = 0; i < n && lit; i++) { const q = B[i], top = BH[i] - py; if (top <= 0) continue; let t0 = 0, t1 = top; if (Math.abs(ax) < 1e-6) { if (px < q.x || px > q.y) t1 = -1; } else { const a = (q.x - px) / ax, c = (q.y - px) / ax; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
          if (Math.abs(az) < 1e-6) { if (pz < q.z || pz > q.w) t1 = -1; } else { const a = (q.z - pz) / az, c = (q.w - pz) / az; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); } if (t1 > t0) lit = 0; } v += lit / SPOTS.length; }
      sunny += (v - sunny) * 0.1; U.uSunny.value = sunny; const sk = U.uSky ? U.uSky.value : light, k = GI.glow; U.uBallC.value.set(BRONZE[0] * (light.x * sunny * Math.max(0.3, sun.y + 0.4) * 2 + sk.x * 0.3) * k, BRONZE[1] * (light.y * sunny * Math.max(0.3, sun.y + 0.4) * 2 + sk.y * 0.3) * k, BRONZE[2] * (light.z * sunny * Math.max(0.3, sun.y + 0.4) * 2 + sk.z * 0.3) * k); U.uGI.value.set(GI.meet, GI.ball, GI.glow, GI.tint); }
    if (!floorOn) { if (last && last.distanceToSquared(sun) < 1e-8) return; last = (last || new THREE.Vector3()).copy(sun); wu.uS.value.copy(sun); draw(wallSc, tWall); return; }
    if (skyN > 0) { skyN--; ku.uSB.value.copy(sun); draw(skySc, tSky); draw(skySc, tBnc); }
    else if (ku.uSB.value.distanceToSquared(sun) > 9e-4) { ku.uSB.value.copy(sun); draw(skySc, tBnc); }
    if (last && last.distanceToSquared(sun) < 1e-8) return; last = (last || new THREE.Vector3()).copy(sun); su.uS.value.copy(sun); draw(sunSc, tSun); wu.uS.value.copy(sun); draw(wallSc, tWall); };
  // a ground material takes its light from the pictures instead of the shadow map (its mesh must not receive shadows)
  const LIGHT = `{ vec2 rq = (vRayP.xz + uRTHalf) / uRTSize; float sv = texture2D(uRTS, rq).r; vec2 kb = vec2(texture2D(uRTK, rq).r, texture2D(uRTB, rq).g);
    float bs = ballSun(vRayP);
    sv *= bs; float meet = (1. - smoothstep(0., 2., texture2D(uRTN, rq).r * 8.)); meet *= meet * uGI.x; /* tight against the wall's foot */ vec4 bg = ballGI(vRayP, vec3(0., 1., 0.)); /* contact shade at the foot of a wall; the ball's contact shade and thrown light */
    reflectedLight.directDiffuse *= pow(vec3(max(sv, 1e-4)), vec3(1., 1. + .3 * uGI.w, 1. + .75 * uGI.w)) * meetShade(meet, 1.3); reflectedLight.directSpecular *= sv; /* a shadow's soft edge runs warm */
    irradiance *= MB(kb.r, diffuseColor.rgb) * meetShade(meet, 1.6) * ballShade(bg.a); irradiance += bg.rgb; radiance *= mix(.35, 1., kb.r); irradiance += uSunC * vec3(.62, .5, .36) * kb.g * 1.2; /* pale walls throw pale light (the frozen game's default since robert's 'pale walls everywhere'; .16 .085 .045 was its dark walnut) */ /* sky seen from this spot + light bounced off the walls (their own wood colour) */ }`;
  R.patch = (mat, key) => { const before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRayP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRayP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRayP; uniform sampler2D uRTS, uRTK, uRTB; uniform vec2 uRTSize, uRTHalf; uniform vec3 uSunC;\n' + GLSL)
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + LIGHT); };
    mat.customProgramCacheKey = () => 'ray-' + key; };
  // A wall's upright faces take the sun through a second picture, drawn half a wall up: there another wall (or the box rim) can shade a
  // face, but the wall never shades itself, which is what drew slivers when walls read the shadow map (robert's screenshot, Dec 28).
  R.patchWall = (mat) => { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uRTW = U.uRTW; sh.uniforms.uRTSize = U.uRTSize; sh.uniforms.uRTHalf = U.uRTHalf; for (const k of ['uRTN', 'uBall', 'uGI', 'uBallC', 'uSunB', 'uRimY', 'uFootY', 'uBsA', 'uBsS']) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRwP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRwP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRwP; uniform sampler2D uRTW; uniform vec2 uRTSize, uRTHalf;\n' + GLSL)
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ vec3 fw = normalize(cross(dFdx(vRwP), dFdy(vRwP))); float side = 1. - smoothstep(.3, .7, abs(fw.y)); if (side > .01) { float sv = texture2D(uRTW, (vRwP.xz + fw.xz * .45 + uRTHalf) / uRTSize).r; sv = mix(1., sv, side); reflectedLight.directDiffuse *= sv; reflectedLight.directSpecular *= sv; } /* where this face meets another wall, the rim or the floor, and where the ball comes close */ vec3 fo = dot(fw, cameraPosition - vRwP) < 0. ? -fw : fw; /* the way out of the face */ float topf = smoothstep(.5, .85, abs(fo.y)); vec2 nr = texture2D(uRTN, (vRwP.xz + fo.xz * 3. + uRTHalf) / uRTSize).rg * 8.; float cr = 1. - clamp(nr.r / 3., 0., 1.); /* 3 mm out from this face: anything nearer than the face itself is another wall. Strongest in the corner, fading out over 3 mm, never a band */ float meet = mix(cr * cr * .7 + .6 * exp(-max(vRwP.y - uFootY, 0.) / 1.1), vRwP.y < uRimY ? (1. - smoothstep(.2, 1.8, nr.g)) * .35 : 0., topf) * uGI.x; /* a thin crease against another wall, a firmer one at the foot */ vec4 bg = ballGI(vRwP, fo); vec3 bt = ballTouch(vRwP, fo), dk = meetShade(meet, .8) * bt; float bsw = ballSun(vRwP + fo * .05); dk *= bsw; irradiance *= mix(1., bsw, uBsA); /* the shadow of the ball on the wall, exact: the shadow map let go of it where the ball touched (robert Dec 28: light at the contact on a sunny wall) */ reflectedLight.directDiffuse *= dk; reflectedLight.directSpecular *= dk; irradiance = (irradiance * meetShade(meet, 1.4) * ballShade(bg.a * 1.3) + bg.rgb) * bt; }'); };
    mat.customProgramCacheKey = () => key + '|raywall'; mat.needsUpdate = true; };
  // The ball takes the sun through the same second picture: each point of it looks back along its sun ray to the picture's height, so a
  // wall or the box rim shades just the part of the ball that sits in its shadow (robert Dec 28: the ball rolled through a wall's shadow unshaded).
  R.patchBall = (mat) => { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uRTW = U.uRTW; sh.uniforms.uRTSize = U.uRTSize; sh.uniforms.uRTHalf = U.uRTHalf; sh.uniforms.uSunB = U.uSunB; sh.uniforms.uRbY = wu.uY0;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRbP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRbP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRbP; uniform sampler2D uRTW; uniform vec2 uRTSize, uRTHalf; uniform vec3 uSunB; uniform float uRbY;')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ vec3 sd = normalize(uSunB); vec2 q = vRbP.xz - sd.xz * ((vRbP.y - uRbY) / max(.08, sd.y)); float sv = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.1 : 1.1, mod(float(i), 2.) < .5 ? -1.1 : 1.1); sv += texture2D(uRTW, (q + o + uRTHalf) / uRTSize).r * .25; } /* four taps 1.1 mm apart: the edge of the shade crosses the ball as a soft band, not a line (Mac check of build 1036) */ reflectedLight.directDiffuse *= sv; reflectedLight.directSpecular *= sv; }'); };
    mat.customProgramCacheKey = () => key + '|rayball'; mat.needsUpdate = true; };
  // A loose cover (sand, snow, mud) keeps the shadow map for the sun, and takes from here what the bare floor has: shade where it meets a wall, the ball's thrown light
  R.coverUniforms = () => ({ uRTN: U.uRTN, uRTSize: U.uRTSize, uRTHalf: U.uRTHalf, uBall: U.uBall, uGI: U.uGI, uBallC: U.uBallC, uRimY: U.uRimY, uFootY: U.uFootY, uBsA: U.uBsA, uBsS: U.uBsS });
  R.COVER_HEAD = 'uniform vec2 uRTSize, uRTHalf;\n' + GLSL.replace('uniform vec3 uBallC, uSunB;', 'uniform vec3 uBallC;');
  R.COVER_LIGHT = `{ float meet = 1. - smoothstep(0., 3.6, texture2D(uRTN, (vWp.xz + uRTHalf) / uRTSize).r * 8.); meet *= sqrt(meet) * uGI.x; /* Mac on 1441: a 2.4 mm crease was soft on sand and snow and not seen on mud */ vec3 tc = diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 1e-3)); vec3 ms = mix(vec3(1.), mix(vec3(.45), tc * .5, .6), min(1., meet * 1.15)); /* the crease takes the cover's own colour, as the wood's crease takes the wood's */
    reflectedLight.directDiffuse *= ms; irradiance *= ms; vec4 bg = ballGI(vWp, normalize(inverseTransformDirection(normal, viewMatrix))); irradiance += bg.rgb; float bsn = ballSun(vWp); irradiance *= mix(1., bsn, uBsA); reflectedLight.directDiffuse *= bsn; reflectedLight.directSpecular *= bsn; /* the ball's exact shadow on the cover, the same one the walls and the bare floor read: the shadow map's was a soft blob that stopped short of the wall (Mac on 1921) */ }`;
  R.GI = GI; /* the page may turn the strengths (pages/play.js ?gi=) */
  return R;
}
