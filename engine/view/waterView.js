// The water's picture: the frozen game's, line for line. A sheet lying on the ground that follows the depth grid of
// matter/water.js: ripples carried along the flow, rings from raindrops and the ball's wake, a meniscus at the shore, a fat lens
// lip where a hole's edge holds it, and the drops that edge lets go. It mirrors the same live picture of the box and the sky
// that the ball mirrors (view/stage.js). wetFloor() gives bare wood its wet look under the water: dark and rich, a damp shore
// that dries, the sun's caustics.
import * as THREE from 'three';
import { makeWake } from './wakeView.js';
import { NOISE } from './patch.js';

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 128, 128]), 1, 1); blank.needsUpdate = true;
const blankW = new THREE.DataTexture(new Uint16Array([0, 0]), 1, 1, THREE.RGFormat, THREE.HalfFloatType); blankW.needsUpdate = true;
const blankD = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); blankD.needsUpdate = true;
export const WET = { uDish: { value: blankD }, uSunXZ: { value: new THREE.Vector2(0, 0) }, uWick: { value: 1 }, uWk: { value: blankW }, uWat: { value: blank }, uWatOn: { value: 0 }, uWo: { value: new THREE.Vector2() }, uWetT: { value: 0 } }; /* one board is shown at a time: the floor reads these */

// Bare wood under water. Chained after whatever else extends the floor's material (the ray-traced light).
export function wetFloor(mat, W, H) { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, WET);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWetP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWetP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWetP; uniform sampler2D uWat, uWk, uDish; uniform float uWatOn, uWetT, uWick; uniform vec2 uWo, uSunXZ; float wetA, wetG;\n' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        wetA = 0.; wetG = 0.;
        if (uWatOn > 0.) { vec2 buv = (vWetP.xz + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)}); vec3 wc = diffuseColor.rgb;
          float wkLap = 0.; vec2 wq = texture2D(uWat, buv).rg; float dw = wq.r * wq.r * 8., a = smoothstep(.02, .4, dw), dp = .6 * smoothstep(.3, 1.4, dw) + .4 * smoothstep(1.4, 5., dw); /* a thin film already shows as wet (it used to be invisible under .1 mm, then pop in when tilt gathered it: robert Dec 29 'the water is appearing out of nowhere'), and it keeps deepening to 5 mm */
          #ifdef USE_MAP
          if (dw > .1) { /* refraction: the wood seen through the water sits where the bent ray lands. The ray bends at the surface by its slope (meniscus, ripples) and by the angle we look from; the shift grows with depth (n = 1.33) */
            vec2 tx = vec2(1. / ${Math.ceil(W)}., 0.), tz = vec2(0., 1. / ${Math.ceil(H)}.); vec2 gr = vec2(pow(texture2D(uWat, buv + tx).r, 2.) - pow(texture2D(uWat, buv - tx).r, 2.), pow(texture2D(uWat, buv + tz).r, 2.) - pow(texture2D(uWat, buv - tz).r, 2.)) * 8. / (2. * ${(W / Math.ceil(W)).toFixed(4)});
            vec2 r1 = vWetP.xz * .9 + uWo * .3 + vec2(uWetT * .35, uWetT * .21); vec2 rip = vec2(n2(r1) - n2(r1 + vec2(.6, 0.)), n2(r1 + 9.) - n2(r1 + vec2(9., 9.6))) * .5;
            float kc = texture2D(uWk, buv).r; vec2 kg = vec2(texture2D(uWk, buv + tx).r - texture2D(uWk, buv - tx).r, texture2D(uWk, buv + tz).r - texture2D(uWk, buv - tz).r) * .5; wkLap = texture2D(uWk, buv + tx).r + texture2D(uWk, buv - tx).r + texture2D(uWk, buv + tz).r + texture2D(uWk, buv - tz).r - 4. * kc; /* the ball's waves bend the view too */
            vec3 ev = cameraPosition - vWetP; vec2 off = dw * .25 * (clamp(gr + kg * 3., -1.5, 1.5) + rip - ev.xz / max(ev.y, 1.));
            mat2 Pm = mat2(dFdx(vWetP.xz), dFdy(vWetP.xz)), Um = mat2(dFdx(vMapUv), dFdy(vMapUv)); float det = Pm[0][0] * Pm[1][1] - Pm[0][1] * Pm[1][0];
            if (abs(det) > 1e-9) { mat2 Pi = mat2(Pm[1][1], -Pm[0][1], -Pm[1][0], Pm[0][0]) / det; vec4 rc = texture2D(map, vMapUv + Um * Pi * off); wc = rc.rgb * diffuse; } }
          #endif
          float wk = 0.; { vec2 wo = vec2(0., ${(4 / 141.3).toFixed(4)}); wk = max(texture2D(uWat, buv + wo).g, texture2D(uWat, buv - wo).g) * smoothstep(.35, .75, n2(vec2(vWetP.x * 1.4, vWetP.z * .11))) * uWick; } /* the damp wicks a few mm along the birch grain, in fingers */
          { float dmp = max(wq.g, wk * .85) * (1. - a); vec2 hx = vec2(3.5 / ${W.toFixed(1)}, 0.), hz = vec2(0., 3.5 / ${H.toFixed(1)}); float nb = max(max(texture2D(uWat, buv + hx).r, texture2D(uWat, buv - hx).r), max(texture2D(uWat, buv + hz).r, texture2D(uWat, buv - hz).r)), halo = smoothstep(.12, .3, nb) * (1. - a); float lw0 = dot(wc, vec3(.3, .55, .15)); wc = mix(wc, max(vec3(0.), mix(vec3(lw0), wc, 1.35)) * vec3(.6, .57, .54), dmp * .9); wc *= 1. - .4 * halo; /* Mac on 0001: warm and barely darker read almost dry */ } /* rained-on wood is darker and richer, not grey (Mac on 2352: 'grey-pale rather than wet-dark'), and darkest in a halo round standing water where it has soaked in */ /* the damp shore it leaves, and the ball's wake: a darker, drier channel */
          { float dh = texture2D(uDish, buv).r; if (dh > .003) { /* a puddle's recess (robert Dec 30: 'the puddles seems not recessed but above the floor'; 'visibly edges like you start seeing the layer underneath'): the face veneer is worn through to the plies, each ply a step with its own tone and a dark glue line, and the hollow is shaded as a hollow: dark under the edge nearest the sun, lit on the far slope */
            vec2 ex = vec2(1.3 / ${W.toFixed(1)}, 0.), ez = vec2(0., 1.3 / ${H.toFixed(1)}); vec2 gd = vec2(texture2D(uDish, buv + ex).r - texture2D(uDish, buv - ex).r, texture2D(uDish, buv + ez).r - texture2D(uDish, buv - ez).r);
            float fray = n2(vWetP.xz * 1.6) * .1 + n2(vWetP.xz * .5 + 3.) * .14, lay = (dh + fray * smoothstep(0., .2, dh)) * 3.4, f = fract(lay), ply = floor(lay), line = (1. - smoothstep(0., .09, min(f, 1. - f))) * step(.5, lay);
            vec3 tone = mod(ply, 2.) < .5 ? vec3(.86, .77, .66) : vec3(.7, .58, .45); if (ply < .5) tone = vec3(1.); float wn = smoothstep(.0, .1, dh);
            float lwp = dot(wc, vec3(.3, .55, .15)); wc = mix(wc, mix(vec3(lwp), wc, .8) * tone, wn); wc *= 1. - .5 * line * wn; wc *= clamp(1. + dot(gd, uSunXZ) * 2.6, .5, 1.3); } }
          float lw = dot(wc, vec3(.3, .55, .15)); vec3 ws = max(vec3(0.), mix(vec3(lw), wc, 1.3)) * vec3(1.03, .96, .88);
          float cq = 0.; { vec2 c1 = vWetP.xz * 1.1 + uWo * .3 + vec2(uWetT * .35, uWetT * .21), c2 = vWetP.xz * 1.37 - uWo * .2 + vec2(-uWetT * .27, uWetT * .31) + 5.; float k1 = 1. - abs(n2(c1) - n2(c2)) * 2.; cq = pow(max(k1, 0.), 6.); } /* the sun through the moving surface throws caustics on the wood */
          wc = mix(wc, ws * mix(.5, .36, dp), a) * (1. + .55 * cq * a * dp) * clamp(1. - wkLap * 2.2 * a, .6, 1.9); /* light gathers on the bed under a crest and thins under a trough */ /* under water the wood goes dark and rich, not grey */
          diffuseColor.rgb = wc; wetA = a; wetG = wq.g; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (uWatOn > 0.) roughnessFactor = mix(roughnessFactor - .2 * wetG, .38, wetA); /* a broad dim reflection: a glossy one lifted the dark pools to grey */'); };
  mat.customProgramCacheKey = () => key + '-wet' + W + 'x' + H; }

export function makeWaterView(group, board, WAT, feeds) { /* feeds: { cube: () => texture, sun: { value: Vector3 } } */
  const { W, H } = board, L = board.loose, U = { uWat: { value: null }, uRain: { value: new THREE.Vector2() }, uSunR: feeds.sun }, cubeRT = { texture: null };
  const tex = new THREE.DataTexture(WAT.tdata, WAT.NX, WAT.NZ, THREE.RGBAFormat, THREE.UnsignedByteType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; U.uWat.value = tex;
  const WS = { mesh: null, ND: 32, dr: Array.from({ length: 32 }, () => new THREE.Vector4(0, 0, -9, 0)), k: 0, wakeT: 0 }, WSD = { N: 90, a: [], pts: null };
  let dishTex = null; if (WAT.dish) { const d = new Uint8Array(WAT.N); for (let n = 0; n < WAT.N; n++) d[n] = Math.max(0, Math.min(255, Math.round(WAT.dish[n] / 2.4 * 255))); dishTex = new THREE.DataTexture(d, WAT.NX, WAT.NZ, THREE.RedFormat); dishTex.magFilter = dishTex.minFilter = THREE.LinearFilter; dishTex.needsUpdate = true; WET.uDish.value = dishTex; } else WET.uDish.value = blankD;
  { const sv = feeds.sun && feeds.sun.value, l = sv ? Math.hypot(sv.x, sv.z) || 1 : 1; WET.uSunXZ.value.set(sv ? sv.x / l : 0, sv ? sv.z / l : 0); } WET.uWick.value = WAT.dampOnly ? 0 : 1; /* drops on bare wood stay round spots: the damp fingers along the grain read as mould there (studio, Dec 30) */
  const wake = makeWake(WAT); const wsU = { uPud: { value: WAT.dish ? 1 : 0 }, uMurk: { value: board.level.cover && board.level.cover.mat === 'mud' ? 1 : 0 }, uWk: { value: wake.tex }, uWat: U.uWat, uT: U.uRain, uSun: U.uSunR, uCube: { value: null }, uDr: { value: WS.dr }, uWH: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) } };
const wsMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: wsU, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: `uniform sampler2D uWat; varying vec3 vW; varying vec2 vUv; void main(){ vUv = (position.xz + vec2(${(W/2).toFixed(3)}, ${(H/2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)});
    float d = pow(texture2D(uWat, vUv).r, 2.) * 8.; vec3 p = position; p.y += d + .02; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D uWat, uWk; uniform float uMurk, uPud; uniform vec2 uT; uniform vec3 uSun; uniform samplerCube uCube; uniform vec4 uDr[32]; uniform vec4 uWH[24]; varying vec3 vW; varying vec2 vUv;` + NOISE + `
    float dAt(vec2 uv){ return pow(texture2D(uWat, uv).r, 2.) * 8.; }
    float hh1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(hh1(i + g), hh1(i + g + 17.3)); float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return vec2(d1, d2); } /* foam cells: distance to the nearest and second nearest bubble centre */
    float rip(vec2 p, vec2 v, float t){ /* flow-map ripples: two layers carried along the flow, crossfaded so they never stretch */
      float T = 1.4, p0 = fract(t / T), p1 = fract(t / T + .5), w0 = 1. - abs(2. * p0 - 1.);
      vec2 q0 = p - v * p0 * T, q1 = p - v * p1 * T + 7.3;
      float h0 = n2(q0 * 1.2) * .7 + n2(q0 * 2.6 + 3.) * .3, h1 = n2(q1 * 1.2) * .7 + n2(q1 * 2.6 + 3.) * .3; return mix(h1, h0, w0); }
    void main(){ vec4 tw = texture2D(uWat, vUv); float d = tw.r * tw.r * 8.; if (uMurk > .5) d *= .55 + .9 * n2(vW.xz * .9 + 3.); /* muddy water: an uneven shore (Mac 0246: the pool in the ball's seat was a very clean circle) */ float a = smoothstep(.03, mix(.45, .6, uMurk), d); float lipK = 0.; vec2 lipD = vec2(0.); for (int i = 0; i < 24; i++) { vec4 o = uWH[i]; if (o.z <= 0.) continue; vec2 hd = vW.xz - o.xy; float hl = length(hd), sr = hl - o.z - .12; if (sr < 0.) a = 0.; else if (sr < 2.2) { float wv = .25 * (n2(vec2(atan(hd.y, hd.x) * 3., float(i) * 5.)) - .5); a *= smoothstep(0., .22 + wv * .3, sr); float k = 1. - clamp((sr - wv * .4) / 1.5, 0., 1.); if (k * k > lipK) { lipK = k * k; lipD = hd / max(hl, .01); } } } if (a < .005) discard; /* never over a hole: the 1 mm grid gave the rim teeth */ /* robert Dec 27: surface tension: the water stops at the hole's edge and rounds up there, a fat lens lip (never the same width twice) */
      vec2 v = (tw.ba * 255. - 128.) / 1.5, p = vW.xz; float t = mod(uT.y, 200.), sp = length(v);
      float amp = .012 + .04 * smoothstep(2., 40., sp); /* standing water is nearly a mirror; running water ruffles */
      float e = .15, h = rip(p, v, t); vec2 g = vec2(rip(p + vec2(e, 0.), v, t) - h, rip(p + vec2(0., e), v, t) - h) / e * amp;
      g += vec2(sin(p.x * 2.3 + t * 3.1 + sin(p.y * .7)), sin(p.y * 1.9 - t * 2.7 + sin(p.x * .9))) * .006; /* a slow shiver so the mirror is alive */
      for (int i = 0; i < 32; i++) { vec4 dr = uDr[i]; float ag = t - dr.z; if (ag < 0. || ag > .9) continue; vec2 dq = p - dr.xy; float r = length(dq); float fr = .3 + 14. * ag, s = r - fr; if (abs(s) > 2.5) continue;
        float en = dr.w * exp(-ag * 3.2) * exp(-s * s / (.25 + .9 * ag)); g += dq / max(r, .05) * en * cos(s * 6.) * 6. * .05; } /* rings: raindrops and the ball's wake */
      float ex = 1. / ${(Math.ceil(W)).toFixed(1)}, ez = 1. / ${(Math.ceil(H)).toFixed(1)}; vec2 dg = vec2(dAt(vUv + vec2(ex, 0.)) - dAt(vUv - vec2(ex, 0.)), dAt(vUv + vec2(0., ez)) - dAt(vUv - vec2(0., ez))) * .5;
      vec4 wk = texture2D(uWk, vUv); vec2 kg = vec2(texture2D(uWk, vUv + vec2(ex, 0.)).r - texture2D(uWk, vUv - vec2(ex, 0.)).r, texture2D(uWk, vUv + vec2(0., ez)).r - texture2D(uWk, vUv - vec2(0., ez)).r) * .5; g += kg * 5.; /* Mac 0205: no bow wave or V showed at 1.6 */ float wkS = clamp(dot(kg, normalize(uSun).xz) * -14., -1., 1.) + clamp((texture2D(uWk, vUv + vec2(ex, 0.)).r + texture2D(uWk, vUv - vec2(ex, 0.)).r + texture2D(uWk, vUv + vec2(0., ez)).r + texture2D(uWk, vUv - vec2(0., ez)).r - 4. * wk.r) * -9., -1., 1.) * .6; /* a wave's face toward the light is bright, its back dark, its crest gathers light: without this a wave on dark water under a grey sky does not show (Mac 0239) */ /* the ball's bow wave and wake: real slopes, so they mirror the sky and catch the sun */
      float men = (1. - a) * a * 4.; men *= men; men *= 1. - .75 * uMurk; men *= 1. - uPud; /* water lying in a recess is flat to its edge: no bright curled rim, which made it a glass blob standing on the wood */ /* and no crisp bright meniscus round a mud pool */ g += dg * 2.2 * men; g -= lipD * lipK * 1.5; /* the lip leans into the hole: its round shoulder mirrors the sky and catches the sun */ /* the shore curls up: a meniscus that catches the light */
      vec3 N = normalize(vec3(-g.x, 1., -g.y)), V = normalize(cameraPosition - vW); float nv = max(dot(N, V), 0.), F = .022 + .97 * pow(1. - nv, 5.); /* Mac 0159: .055 read as a pale film in stills */ /* a touch above water's .02: from straight above a real film shows almost nothing, and the phone has no room light to catch */
      vec3 Rv = reflect(-V, N); vec3 rc = textureLod(uCube, normalize(vec3(Rv.x * 3., Rv.y, Rv.z * 3.)), .15).rgb; /* seen from straight above, a flat mirror only shows the zenith: the reflection is widened (like a slightly curved film) so the walls, the clouds and the horizon glow slide through it as you tilt */ float sg = pow(max(dot(Rv, normalize(uSun)), 0.), 700.) * 60.;
      float body = .12 + .34 * smoothstep(.1, 1.6, d) + .36 * smoothstep(1.6, 5.5, d) /* piled water goes on getting darker and denser to 5.5 mm: a gradient toward the low corner, not one band */ + uMurk * (.22 + .2 * smoothstep(.2, 1.2, d)); /* muddy water hides what lies under it, more as it deepens */ rc = max(rc - .3, 0.) * 2.2; F = min(F, .3); /* darker wet body, and only the bright parts of the room reflect (contrast, not haze) */ /* a little murk as it deepens */
      body += .3 * lipK * (1. - lipK) * 4.; float A = clamp((F + body) * a + men * .05 + lipK * a * .12, 0., 1.); /* the lens edge of the lip: a dark refracting line just behind the bright shoulder */ vec3 col = (rc * F + mix(vec3(.05, .045, .035), vec3(.082, .058, .036) * (.8 + .4 * n2(vW.xz * .35 + uT.y * .05)) /* Mac 0232: at .15 .11 .07 a pool in the ball's seat read as a pale sticker disc */, uMurk) * body) * a /* water lying on mud carries the mud: an opaque, uneven milky brown (robert on 1635: 'it looks very clean and drinkable') */ + vec3(1., .95, .85) * sg * a + rc * men * .05 + (1. - uMurk) * (vec3(.75, .82, .9) * men * .3 * smoothstep(.35, .95, dot(normalize(dg + 1e-5), -normalize(uSun.xz))) + rc * a * .06); /* a puddle on wood: its rounded rim catches the sky, brightest on the side away from the sun, and its face carries a little of the room (Mac on 2352: 'needs a sky/sun glint or crisp far-edge rim') */
      { float fo = wk.g; if (fo > .01) { /* foam: thin lace along the walls between bubbles where it is fresh, breaking into scattered bubbles as it fades; never a solid white sheet */
        float fn = n2(p * 1.3 + g * 3.) * .6 + n2(p * 3.4 - t * .25) * .4; vec2 w1 = cells(p * 1.1 + g * 6. + vec2(t * .05, 0.)), w2 = cells(p * 2.4 - g * 4.);
        float fa = fo * (.5 + fn), lace = (1. - smoothstep(.03, .14, w1.y - w1.x)) * smoothstep(.12, .45, fa) + (1. - smoothstep(.04, .2, w2.y - w2.x)) * smoothstep(.3, .7, fa) * .6, bub = (1. - smoothstep(.1, .24, w2.x)) * smoothstep(.04, .3, fa) * .8, hl = (1. - smoothstep(.0, .09, length(vec2(w2.x - .1, .0)))) * step(.04, fa);
        float fm = clamp(max(lace, bub) + smoothstep(.75, 1.1, fa) * .3, 0., 1.) * a; vec3 fc = vec3(.5, .52, .5) * (.3 + .5 * max(dot(N, normalize(uSun)), 0.)) + rc * .2; /* Mac 0205: the lace was stark white against water and wood: greyer, thinner, more see-through */
        col = mix(col, fc * a, fm * .4); A = clamp(A + fm * .22, 0., 1.); } }
      col += vec3(.42, .44, .42) * max(wkS, 0.) * a * .34; col *= 1. - .3 * max(-wkS, 0.); A = clamp(A + abs(wkS) * .18 * a, 0., 1.); /* Mac 0255: crests a bit zebra-like, toned down */
      gl_FragColor = vec4(col, A);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  /* the bed under the sheet: flat wood, or the layer's own surface (3x3 smoothed) */
  const wsBed = (x, z) => { if (!L) return 0; const e = .4; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += L.top(x + a * e, z + b * e); return s / 9; };
  { const nx = Math.ceil(W) * 2, nz = Math.ceil(H) * 2, g = new THREE.PlaneGeometry(W, H, nx, nz); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, wsBed(P.getX(i), P.getZ(i))); g.computeBoundingSphere();
    wsU.uWH.value.forEach((v, i) => { const h = board.holes[i]; if (h) v.set(h.x, h.z, h.r, 0); else v.set(0, 0, 0, 0); }); WS.mesh = new THREE.Mesh(g, wsMat); WS.mesh.renderOrder = 3; WS.mesh.frustumCulled = false; WS.mesh.layers.set(1); group.add(WS.mesh); }
  const wsDrop = (x, z, amp) => { if (WAT.depth(x, z) < .08) return; const d = WS.dr[WS.k++ % WS.ND]; d.set(x, z, U.uRain.value.y % 200, amp); };
  /* what the rim lets go leaves the lip as a few fat drops that stretch as they fall down the shaft, slowly (a light fall, not a pour) */
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WSD.N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(WSD.N * 2), 2).setUsage(THREE.DynamicDrawUsage));
  WSD.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: Math.min(3, globalThis.devicePixelRatio || 1) } }, vertexShader: 'attribute vec2 aA; uniform float uPx; varying vec2 vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aA.y * 300. * uPx / -mv.z * projectionMatrix[1][1]; vA = aA; }',
    fragmentShader: 'varying vec2 vA; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1.) discard; float rim = smoothstep(.35, .95, d), hl = smoothstep(.45, .0, length(q - vec2(-.3, -.35))); vec3 c = mix(vec3(.10, .09, .08), vec3(.62, .68, .74), rim * .7) + vec3(.9, .95, 1.) * hl * .8; gl_FragColor = vec4(c, vA.x * (.35 + .5 * rim + .5 * hl) * smoothstep(1., .8, d)); }' })); /* a drop is a lens: dark through the middle, the sky on its edge, one small highlight */
  WSD.pts.frustumCulled = false; WSD.pts.renderOrder = 4; WSD.pts.layers.set(1); group.add(WSD.pts); }
  function wsdStep(dt) { const sp = WAT.spills;
  for (let i = 0; i + 3 < sp.length; i += 4) { const h = board.holes[sp[i + 3]]; if (!h || WSD.a.length >= WSD.N || Math.random() > Math.min(1, sp[i + 2] * 160)) continue; const dx = sp[i] - h.x, dz = sp[i + 1] - h.z, l = Math.hypot(dx, dz) || 1, an = Math.atan2(dz, dx) + (Math.random() - .5) * .12, r = h.r - .05;
    WSD.a.push({ x: h.x + Math.cos(an) * r, y: -.1, z: h.z + Math.sin(an) * r, vx: -dx / l * (1 + 2 * Math.random()), vz: -dz / l * (1 + 2 * Math.random()), vy: 0, hang: .12 + .3 * Math.random(), s: .28 + .3 * Math.random() * Math.min(1, .4 + sp[i + 2] * 60), a: 0 }); }
  sp.length = 0; const P = WSD.pts.geometry.attributes.position, A = WSD.pts.geometry.attributes.aA; let n = 0;
  for (let i = WSD.a.length - 1; i >= 0; i--) { const q = WSD.a[i]; if (q.hang > 0) { q.hang -= dt; q.a = Math.min(1, q.a + dt * 8); q.y = -.1 - .25 * (1 - q.hang / .42); } /* it swells on the lip first, then lets go */ else { q.vy -= 420 * dt; q.y += q.vy * dt; q.x += q.vx * dt; q.z += q.vz * dt; if (q.y < -6) q.a -= dt * 3; }
    if (q.a <= 0 && q.hang <= 0 || q.y < -26) { WSD.a.splice(i, 1); continue; } P.setXYZ(n, q.x, q.y, q.z); A.setXY(n, q.a, q.s); n++; }
  WSD.pts.geometry.setDrawRange(0, n); P.needsUpdate = A.needsUpdate = true; }
  let last = performance.now(), bedI = 0; if (!L) { WET.uWat.value = tex; WET.uWatOn.value = 1; WET.uWk.value = wake.tex; }
  return {
    sync(ball) { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; U.uRain.value.y += dt; if (WAT.tex.needsUpdate) { tex.needsUpdate = true; WAT.tex.needsUpdate = false; }
      wsU.uCube.value = feeds.cube(); wsMat.visible = !!wsU.uCube.value; WET.uWetT.value = U.uRain.value.y; WET.uWo.value.x += WAT.gx * dt * 130; WET.uWo.value.y += WAT.gz * dt * 130; /* caustics drift downhill while it runs */
      if (L) { const P = WS.mesh.geometry.attributes.position, n = Math.ceil(P.count / 24); for (let k = 0; k < n; k++) { P.setY(bedI, wsBed(P.getX(bedI), P.getZ(bedI))); if (++bedI >= P.count) { bedI = 0; P.needsUpdate = true; } } } /* the carvings change: the water follows them, a band of the sheet each frame */
      wsdStep(dt); const sp = Math.hypot(ball.v.x, ball.v.z); wake.ball(ball.p.x, ball.p.z, ball.v.x, ball.v.z, ball.r, WAT.depth(ball.p.x, ball.p.z), ball.contact); wake.tick(dt); /* the ball's bow wave, wake and foam (view/wakeView.js) replace the old train of rings */
    },
    ring: wsDrop, /* a raindrop landed here (view/rainView.js) */
    clear() { if (dishTex) { if (WET.uDish.value === dishTex) WET.uDish.value = blankD; dishTex.dispose(); } WET.uWick.value = 1; if (WET.uWat.value === tex) { WET.uWat.value = blank; WET.uWatOn.value = 0; WET.uWk.value = blankW; } wake.clear(); group.remove(WS.mesh); WS.mesh.geometry.dispose(); group.remove(WSD.pts); WSD.pts.geometry.dispose(); WSD.pts.material.dispose(); wsMat.dispose(); tex.dispose(); } };
}
