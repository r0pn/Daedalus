// The picture of matter/spray.js: every flying bead, drop, grain and flake, in one draw (plus one for their shadows).
// Each body is a small card facing the eye whose shader makes it a lit round thing (the Alyx bottle lesson: the liquid is
// in the shader, not in triangles). Two beads of one thread are joined by a capsule that thins as it draws out, so a
// strand of mud necks and breaks. A lone liquid drop is drawn out a little along its flight. Under each body the sun
// lays a small soft shadow on the ground, pushed away by its height: that is what makes the cloud read as standing in
// the air when seen from above. Layer 1: the eye sees it, the ball's mirror and the shadow map do not.
import * as THREE from 'three';
import { NP, MUD, WATER, SAND, SNOW, CLUMP } from '../matter/spray.js';

const VERT = `attribute vec4 aA, aB, aK; uniform float uShadow, uPx; uniform vec3 uSun;
  varying vec2 vP, vDir; varying vec4 vR, vK; varying vec3 vSunV; varying float vA;
  void main(){ vec3 a = aA.xyz, b = aB.xyz; float r0 = aA.w, r1 = aB.w, al = aK.y;
    if (uShadow > .5) { float gy = aK.w + .05, k = 1. / max(uSun.y, .3), ha = max(a.y - gy, 0.), hb = max(b.y - gy, 0.), h = .5 * (ha + hb); /* laid on the ground, away from the sun by its height */
      a = vec3(a.x - uSun.x * ha * k, gy, a.z - uSun.z * ha * k); b = vec3(b.x - uSun.x * hb * k, gy, b.z - uSun.z * hb * k); float gr = 1. + .35 * min(h, 4.); r0 *= gr; r1 *= gr; al *= smoothstep(.1, .5, h) / (1. + .45 * h); }
    vec4 av = modelViewMatrix * vec4(a, 1.), bv = modelViewMatrix * vec4(b, 1.); vec2 ax = bv.xy - av.xy; float len = length(ax); vec2 dir = len > 1e-4 ? ax / len : vec2(1., 0.), pp = vec2(-dir.y, dir.x);
    float mm = uPx * projectionMatrix[1][1] * .5 / -av.z, rmin = .62 / mm, big = max(r0, r1), sc = max(1., rmin / big); /* never thinner than a pixel and a bit: a finer bead is drawn that wide and fainter instead */
    r0 *= sc; r1 *= sc; al *= max(.3, 1. / (sc * sc)); big *= sc;
    float neck = clamp(3.4 * (r0 + r1) / max(len, 1e-4), .9, 1.); /* a thread keeps its matter: drawn out longer, it gets thinner */
    vec3 c = mix(av.xyz, bv.xyz, position.x * .5 + .5); c.xy += dir * position.x * big * 1.05 + pp * position.y * big * 1.05;
    vP = vec2(position.x > 0. ? len + big * 1.05 : -big * 1.05, position.y * big * 1.05); vDir = dir; vR = vec4(r0, r1, len, neck); vK = aK; vA = al; vSunV = normalize(mat3(viewMatrix) * uSun);
    gl_Position = projectionMatrix * vec4(c, 1.); }`;
const FRAG = `uniform float uShadow, uT, uSunny; uniform vec3 uSunC, uSky, uMudC, uSandC;
  varying vec2 vP, vDir; varying vec4 vR, vK; varying vec3 vSunV; varying float vA;
  float hs(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  void main(){ float t = clamp(vP.x / max(vR.z, 1e-4), 0., 1.), rad = mix(vR.x, vR.y, t) * mix(1., vR.w, sin(3.14159 * t)); vec2 q = vec2(vP.x - t * vR.z, vP.y) / rad; float d = length(q), kind = vK.x, sd = vK.z;
    if (kind > ${SAND - 0.5} && kind < ${SAND + 0.5} || kind > ${CLUMP - 0.5}) d *= 1. + .32 * (hs(sd * 91. + floor(atan(q.y, q.x) * 1.6 + 4.)) - .5); /* a grain or a clump is not round */
    if (d > 1.) discard; float edge = smoothstep(1., .72, d);
    if (uShadow > .5) { gl_FragColor = vec4(vec3(.03, .03, .05), vA * uSunny * (kind > 1.5 ? .7 : .55) * smoothstep(1., .15, d)); return; }
    if (kind < ${MUD + 0.5} && vR.z > 1e-3) q.x = 0.; /* a mud strand is lit as one rod: lit as a ball at every joint it read as a string of pearls (Mac, spray-1229-1314) */ vec3 n = vec3(vDir * q.x + vec2(-vDir.y, vDir.x) * q.y, sqrt(max(0., 1. - dot(q, q)))), l = vSunV, h = normalize(l + vec3(0., 0., 1.)); float ndl = max(dot(n, l), 0.), fr = pow(1. - n.z, 3.);
    vec3 amb = mix(uSky, uSunC * .3, .3), col; float a = vA * edge;
    if (kind < ${MUD + 0.5}) { vec3 base = mix(vec3(.25, .135, .06), vec3(.15, .082, .038), smoothstep(.08, .3, rad)); float sh = max(dot(n, h), 0.); /* wet mud in the air: warm brown, a thin thread lets light through and is paler, its skin shines (the Mac read the first try as grey grit) */
      col = base * (uSunC * (ndl * .9 + .1) + amb * .55) * .4 + uSunC * vec3(1., .88, .7) * (pow(sh, 60.) * .7 * smoothstep(.08, .2, rad) + pow(sh, 8.) * .04) + uSky * fr * .03; }
    else if (kind < ${WATER + 0.5}) { float mu = clamp((kind - 1.) * 2.5, 0., 1.) * .8, sp = pow(max(dot(n, h), 0.), 120.), back = pow(max(dot(n.xy, -normalize(l.xy + 1e-4)), 0.), 2.) * (1. - n.z * .6); /* a drop of water is a lens: dark toward the light, a bright crescent on its far side, one sharp glint; thrown up from mud it is brown and cloudy */
      col = mix(uSunC * (sp * 2.2 + back * .5) + uSky * (fr * .5 + .1) + vec3(.8, .86, .92) * (.6 + .5 * back) * (1. - mu) /* Mac on 0009: under a rain sky clean drops came out dark brown-grey and read as grit. Water in the air is pale: it gathers the whole sky */, uMudC * 3. * (uSunC * ndl + amb) * .62 + uSunC * sp * 1.5, mu);
      a = vA * edge * clamp(mix(.3 + .6 * d * d + back * .5, .85, mu) + sp, 0., 1.); }
    else if (kind < ${SAND + 0.5}) { float g = hs(sd * 13.), dark = step(.72, hs(sd * 29.)); vec3 base = uSandC * mix(.9, 1.7, g) * mix(1., .3, dark); /* quartz, feldspar, a dark grain now and then */
      col = base * (uSunC * (ndl * .85 + .1) + amb) * .23 + uSunC * step(.93, hs(sd * 53. + floor(uT * 14.))) * pow(max(dot(n, h), 0.), 20.) * .9; }
    else { float sun = ndl * .8 + .15; col = vec3(.93, .95, .99) * (uSunC * sun + amb * vec3(.9, .96, 1.08)) * .66 + uSunC * step(.955, hs(sd * 71. + floor(uT * 9. + sd * 5.))) * 1.3; /* snow: lit on the sun side, blue in its own shade, a crystal flashing now and then */
      a = vA * edge * (kind > ${CLUMP - 0.5} ? 1. : .9); }
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// opts: sun (direction to the sun in the board's frame), sunC, sky (uniform objects of the light path), height (pixels drawn top to bottom), sunny (0..1), mud, sand (colours)
export function makeSprayView(group, opts) {
  let warm = 2;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4); for (const a of [A, B, K]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', A); g.setAttribute('aB', B); g.setAttribute('aK', K); g.instanceCount = 0;
  const U = { uSun: opts.sun, uSunC: opts.sunC, uSky: opts.sky, uPx: { value: 800 }, uT: { value: 0 }, uSunny: { value: 1 }, uMudC: { value: new THREE.Vector3(...(opts.mud || [0.07, 0.046, 0.028])) }, uSandC: { value: new THREE.Vector3(...(opts.sand || [0.69, 0.55, 0.38])) } };
  const mat = (shadow) => new THREE.ShaderMaterial({ uniforms: { ...U, uShadow: { value: shadow } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
  const shade = new THREE.Mesh(g, mat(1)), body = new THREE.Mesh(g, mat(0)); shade.renderOrder = 5; body.renderOrder = 6; shade.name = 'sprayShade'; body.name = 'spray';
  for (const m of [shade, body]) { m.frustumCulled = false; m.layers.set(1); m.castShadow = m.receiveShadow = false; group.add(m); }
  return {
    sync(S) { const P = S ? S.ps : [], n = Math.min(P.length, NP), a = A.array, b = B.array, k = K.array; g.instanceCount = n; shade.visible = body.visible = n > 0; if (n) warm = 0; else if (warm > 0) { warm--; g.instanceCount = 1; shade.visible = body.visible = true; } /* a new board's first pictures draw one grain of no size, so the chip builds these shaders while the board loads, not at the first chip that flies */ if (!n) return; U.uT.value = S.t; U.uPx.value = opts.height(); U.uSunny.value = opts.sunny();
      for (let i = 0; i < n; i++) { const d = P[i], o = i * 4, nx = !d.cut && d.s && i + 1 < n && P[i + 1].s === d.s ? P[i + 1] : null; a[o] = d.x; a[o + 1] = d.y; a[o + 2] = d.z; a[o + 3] = d.r;
        if (nx) { b[o] = nx.x; b[o + 1] = nx.y; b[o + 2] = nx.z; b[o + 3] = nx.r; } /* still joined to the next bead of its thread */
        else { const tail = d.s ? 0 : d.k === MUD ? 0.005 : d.k === WATER ? 0.0015 : 0; /* the last bead of a thread is drawn round: a tail along its own flight bent the thread's end into a hook (Mac, spray-1229-1300) */ b[o] = d.x - d.vx * tail; b[o + 1] = d.y - d.vy * tail; b[o + 2] = d.z - d.vz * tail; b[o + 3] = d.r * (tail ? 0.8 : 1); } /* a liquid drop is drawn out a little along its flight; a grain or a flake is not */
        k[o] = d.k + (d.k === WATER ? d.mu * 0.4 : 0); k[o + 1] = d.k === SNOW ? Math.min(1, (d.life - d.age) / 0.25) : d.st === 1 ? Math.min(1, (d.life - d.age) / 0.1) : 1; k[o + 2] = d.sd; k[o + 3] = d.gy; }
      for (const t of [A, B, K]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; } },
    clear() { for (const m of [shade, body]) { group.remove(m); m.material.dispose(); } g.dispose(); } };
}
