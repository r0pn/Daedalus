// Ray-traced light on the board's ground (moved over from the frozen game, where robert judged it "much better" than a
// blurred shadow map). A maze is boxes standing on a plane, so the light on the ground can be worked out exactly:
//   sun  each frame the sun moved: from every point of the ground a ray goes toward the sun through the wall boxes.
//        The sun is a disc of 2.5 degrees, so a shadow is sharp at the foot of a wall and widens with distance.
//   sky  once per board: 64 rays round each point tell how much sky it sees (corners and wall feet are darker, in a long
//        soft gradient) and how much sunlight the walls bounce onto it (cast again when the sun has swung 2 degrees).
//   ball an exact soft shadow of a sphere, worked out in the ground's own shader.
// Any ground material takes this light through patch(): floor now, sand, snow, mud and water as they move over.
import * as THREE from 'three';

const PX = 4; // points of light per mm of board
export function makeRayLight(renderer) {
  const B = Array.from({ length: 48 }, () => new THREE.Vector4()), BH = new Float32Array(48), BR = new Float32Array(48), cam = new THREE.Camera();
  const size = new THREE.Vector2(1, 1), half = new THREE.Vector2(0.5, 0.5);
  const u = { uB: { value: B }, uBH: { value: BH }, uBR: { value: BR }, uBN: { value: 0 }, uS: { value: new THREE.Vector3(0, 1, 0) }, uTan: { value: Math.tan(2.5 * Math.PI / 180) }, uY0: { value: 0 }, uSize: { value: size }, uHalf: { value: half } };
  const su = Object.assign({}, u), wu = Object.assign({}, u, { uY0: { value: 5 } }), ku = Object.assign({ uSB: { value: new THREE.Vector3(0, 1, 0) } }, u);
  const head = `precision highp float; varying vec2 vUv; uniform vec4 uB[48]; uniform float uBH[48], uBR[48]; uniform int uBN; uniform vec3 uS; uniform float uTan, uY0; uniform vec2 uSize, uHalf;
    float sdB(vec2 q, int i) { vec4 b = uB[i]; vec2 c = vec2(b.x + b.y, b.z + b.w) * .5, e = vec2(b.y - b.x, b.w - b.z) * .5 - uBR[i]; vec2 d = abs(q - c) - e; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uBR[i]; }
    vec2 P() { vec2 p = vUv * uSize - uHalf; /* a point under a wall takes the light of the nearest ground beside it: left black, it bled out along the wall's foot as a dark line (robert Dec 28: "the dark gap between floor and wall") */
      for (int i = 0; i < 48; i++) { if (i >= uBN) break; float d = sdB(p, i); if (d < .14) { vec2 g = vec2(sdB(p + vec2(.05, 0.), i) - sdB(p - vec2(.05, 0.), i), sdB(p + vec2(0., .05), i) - sdB(p - vec2(0., .05), i)); p += g / max(length(g), 1e-4) * (.14 - d); } } return p; }`;
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const sunFs = head + `void main() { vec2 p = P(); vec2 a = uS.xz / max(uS.y, .05); float vis = 1.;
    for (int i = 0; i < 48; i++) { if (i >= uBN) break; float h = uBH[i] - uY0; if (h <= .2) continue; /* uY0: the height the light is asked for (0 = the floor; half a wall up = the picture the wall faces read) */ if (sdB(p + a * (h * .5), i) > length(a) * h * .5 + 2.) continue;
      for (int k = 0; k < 40; k++) { float y = float(k) / 39. * h; float t = y / max(uS.y, .05); float w = max(t * uTan, .06);
        float d = sdB(p + a * y, i); vis = min(vis, clamp(.5 + .5 * d / w, 0., 1.)); } }
    vis = vis * vis * (3. - 2. * vis); gl_FragColor = vec4(vis, vis, vis, 1.); }`;
  const skyFs = head + `uniform vec3 uSB; void main() { vec2 p = P(); float occ = 0., bn = 0.; float j = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);
    for (int k = 0; k < 64; k++) { float ph = (float(k) + j) / 64. * 6.2832; vec2 d = vec2(cos(ph), sin(ph)), inv = 1. / (d + vec2(1e-6)); float best = 0., lit = 0.;
      for (int i = 0; i < 48; i++) { if (i >= uBN) break; vec4 b = uB[i]; vec2 t0 = (vec2(b.x, b.z) - p) * inv, t1 = (vec2(b.y, b.w) - p) * inv, tn = min(t0, t1), tf = max(t0, t1);
        float a0 = max(tn.x, tn.y), a1 = min(tf.x, tf.y); if (a1 > max(a0, 0.)) { float h = uBH[i], t = max(a0, 0.); float o = h * h / (h * h + t * t); /* cosine-weighted sky hidden below the wall top in this direction */
          if (o > best) { best = o; vec3 n = tn.x > tn.y ? vec3(-sign(d.x), 0., 0.) : vec3(0., 0., -sign(d.y)); lit = max(dot(n, uSB), 0.) + .13; } } }
      occ += best; bn += best * lit; }
    gl_FragColor = vec4(1. - occ / 64., bn / 64. / 1.2, 0., 1.); }`;
  const quad = (fs, un) => { const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false }))); return sc; };
  const wallSc = quad(sunFs, wu), sunSc = quad(sunFs, su), skySc = quad(skyFs, ku);
  const draw = (sc, t) => { const o = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.render(sc, cam); renderer.setRenderTarget(o); };
  // what a ground material reads: the three pictures, the ball (x, y, z, r), the sun's direction and its light
  const U = { uRTS: { value: null }, uRTK: { value: null }, uRTB: { value: null }, uRTW: { value: null }, uRTSize: { value: size }, uRTHalf: { value: half }, uBall: { value: new THREE.Vector4(0, -999, 0, 1) }, uSunB: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Vector3(1, 1, 1) } };
  let tWall = null, tSun = null, tSky = null, tBnc = null, n = 0, skyN = 0, last = null;
  const R = { U, on: false };
  // a new board: its walls as boxes (x0, x1, z0, z1, height, corner radius)
  R.level = (board, wallH, T) => { const { W, H } = board; for (const t of [tSun, tSky, tBnc, tWall]) if (t) t.dispose();
    const mk = (k) => new THREE.WebGLRenderTarget(Math.round(W * PX / k), Math.round(H * PX / k), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    tSun = mk(1); tSky = mk(1); tBnc = mk(2); tWall = mk(2); U.uRTW.value = tWall.texture; U.uRTS.value = tSun.texture; U.uRTK.value = tSky.texture; U.uRTB.value = tBnc.texture; size.set(W, H); half.set(W / 2, H / 2);
    n = 0; const add = (x0, x1, z0, z1, h, r) => { if (n >= 48) return; B[n].set(x0, x1, z0, z1); BH[n] = h; BR[n] = r; n++; };
    add(-W / 2 - T, -W / 2, -H / 2 - T, H / 2 + T, wallH, 0); add(W / 2, W / 2 + T, -H / 2 - T, H / 2 + T, wallH, 0); add(-W / 2, W / 2, -H / 2 - T, -H / 2, wallH, 0); add(-W / 2, W / 2, H / 2, H / 2 + T, wallH, 0);
    for (const w of board.walls) if (!w.outer) add(w.x0, w.x1, w.z0, w.z1, w.h - 1.5, Math.min(1.1, (w.x1 - w.x0) / 2 - 0.55, (w.z1 - w.z0) / 2 - 0.55) + 0.3);
    wu.uY0.value = Math.max(1, (board.walls.find((w) => !w.outer) || { h: wallH }).h - 1.5) * 0.5; u.uBN.value = su.uBN.value = wu.uBN.value = ku.uBN.value = n; skyN = 3; last = null; R.on = true; };
  R.off = () => { R.on = false; };
  // each frame: sun = its direction seen from the board, light = its colour times its strength
  R.frame = (sun, light) => { U.uSunB.value.copy(sun); U.uSunC.value.copy(light); if (!R.on) return;
    if (skyN > 0) { skyN--; ku.uSB.value.copy(sun); draw(skySc, tSky); draw(skySc, tBnc); }
    else if (ku.uSB.value.distanceToSquared(sun) > 9e-4) { ku.uSB.value.copy(sun); draw(skySc, tBnc); }
    if (last && last.distanceToSquared(sun) < 1e-8) return; last = (last || new THREE.Vector3()).copy(sun); su.uS.value.copy(sun); draw(sunSc, tSun); wu.uS.value.copy(sun); draw(wallSc, tWall); };
  // a ground material takes its light from the pictures instead of the shadow map (its mesh must not receive shadows)
  const LIGHT = `{ vec2 rq = (vRayP.xz + uRTHalf) / uRTSize; float sv = texture2D(uRTS, rq).r; vec2 kb = vec2(texture2D(uRTK, rq).r, texture2D(uRTB, rq).g);
    vec3 rd = normalize(uSunB), oc = vRayP - uBall.xyz; float b = dot(oc, rd), c = dot(oc, oc) - uBall.w * uBall.w, h = b * b - c; float bs = 1.; /* exact soft shadow of the ball (iq's sphere shadow), sun disc 2.5 deg */
    if (b < 0.) { float dd = sqrt(max(0., uBall.w * uBall.w - h)) - uBall.w, tt = -b - sqrt(max(h, 0.)); bs = smoothstep(0., 1., .5 + dd / max(2. * tt * .0437, .05)); bs = smoothstep(0., 1., bs); }
    sv *= bs; reflectedLight.directDiffuse *= sv; reflectedLight.directSpecular *= sv;
    irradiance *= kb.r; radiance *= mix(.35, 1., kb.r); irradiance += uSunC * vec3(.62, .5, .36) * kb.g * 1.2; /* pale walls throw pale light (the frozen game's default since robert's 'pale walls everywhere'; .16 .085 .045 was its dark walnut) */ /* sky seen from this spot + light bounced off the walls (their own wood colour) */ }`;
  R.patch = (mat, key) => { const before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRayP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRayP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRayP; uniform sampler2D uRTS, uRTK, uRTB; uniform vec2 uRTSize, uRTHalf; uniform vec4 uBall; uniform vec3 uSunB, uSunC;')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + LIGHT); };
    mat.customProgramCacheKey = () => 'ray-' + key; };
  // A wall's upright faces take the sun through a second picture, drawn half a wall up: there another wall (or the box rim) can shade a
  // face, but the wall never shades itself, which is what drew slivers when walls read the shadow map (robert's screenshot, Dec 28).
  R.patchWall = (mat) => { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uRTW = U.uRTW; sh.uniforms.uRTSize = U.uRTSize; sh.uniforms.uRTHalf = U.uRTHalf;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRwP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRwP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRwP; uniform sampler2D uRTW; uniform vec2 uRTSize, uRTHalf;')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ vec3 fw = normalize(cross(dFdx(vRwP), dFdy(vRwP))); float side = 1. - smoothstep(.3, .7, abs(fw.y)); if (side > .01) { float sv = texture2D(uRTW, (vRwP.xz + fw.xz * .45 + uRTHalf) / uRTSize).r; sv = mix(1., sv, side); reflectedLight.directDiffuse *= sv; reflectedLight.directSpecular *= sv; } }'); };
    mat.customProgramCacheKey = () => key + '|raywall'; mat.needsUpdate = true; };
  // The ball takes the sun through the same second picture: each point of it looks back along its sun ray to the picture's height, so a
  // wall or the box rim shades just the part of the ball that sits in its shadow (robert Dec 28: the ball rolled through a wall's shadow unshaded).
  R.patchBall = (mat) => { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uRTW = U.uRTW; sh.uniforms.uRTSize = U.uRTSize; sh.uniforms.uRTHalf = U.uRTHalf; sh.uniforms.uSunB = U.uSunB; sh.uniforms.uRbY = wu.uY0;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRbP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRbP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRbP; uniform sampler2D uRTW; uniform vec2 uRTSize, uRTHalf; uniform vec3 uSunB; uniform float uRbY;')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ vec3 sd = normalize(uSunB); vec2 q = vRbP.xz - sd.xz * ((vRbP.y - uRbY) / max(.08, sd.y)); float sv = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.1 : 1.1, mod(float(i), 2.) < .5 ? -1.1 : 1.1); sv += texture2D(uRTW, (q + o + uRTHalf) / uRTSize).r * .25; } /* four taps 1.1 mm apart: the edge of the shade crosses the ball as a soft band, not a line (Mac check of build 1036) */ reflectedLight.directDiffuse *= sv; reflectedLight.directSpecular *= sv; }'); };
    mat.customProgramCacheKey = () => key + '|rayball'; mat.needsUpdate = true; };
  return R;
}
