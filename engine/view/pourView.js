// The sand that pours through a hole: threads leaving the lip where the layer spills (16 bins round each hole, filled by matter/loose.js),
// the puff where they land, and the heap that grows below. The frozen game's picture, line for line; only the stepping is new, because
// this engine's board does not turn: the fall leans with the tilt instead.
import * as THREE from 'three';
const POURL = { uPSun: { value: new THREE.Vector3(0, 1, 0) }, uPSunC: { value: new THREE.Vector3(1, 1, 1) }, uPSky: { value: new THREE.Vector3(1, 1, 1) }, uPBoxI: { value: new THREE.Matrix4() }, uPHc: { value: new THREE.Vector3(0, 0, 7) }, uPOld: { value: 0 } };
const window = {}, location = { search: '' }; /* the frozen game's test switches, all off */
const POURLIT = `uniform vec3 uPSun, uPSunC, uPSky, uPHc; uniform float uPOld;
  vec3 pourLit(vec3 p, float ndl, float amb){ /* p in the board's frame, floor top at y = 0 */ float d = max(0., -p.y), r = uPHc.z; vec2 q = p.xz - uPHc.xy + uPSun.xz * (d / max(uPSun.y, .15)); float pen = .3 + .1 * d;
    float sv = 1. - smoothstep(r - pen, r + pen, length(q)), sk = r * r / (r * r + d * d * 1.2);
    vec3 amb3 = mix(uPSky, uPSunC * .3, .45); /* the mouth lets in sky, the wood walls bounce the sun back warm */
    return vec3(.656, .462, .214) * (uPSunC * ndl * sv + amb3 * amb * mix(.28, 1., sk)) * (window_K); }`.replace('window_K', (window.POURLK ?? .62).toFixed(3));
const pourHole = (m, h) => { m.onBeforeRender = () => { POURL.uPHc.value.set(h.x, h.z, h.r); m.material.uniformsNeedUpdate = true; }; }; /* one material, many holes: each mesh tells the shader which mouth its light comes through */
const capSandMat = new THREE.ShaderMaterial({ uniforms: { uPSun: POURL.uPSun, uPSunC: POURL.uPSunC, uPSky: POURL.uPSky, uPBoxI: POURL.uPBoxI, uPHc: POURL.uPHc, uPOld: POURL.uPOld },
  vertexShader: 'uniform mat4 uPBoxI; varying vec3 vW, vN, vB, vNB; varying float vU; void main(){ vU = uv.y; vW = (modelMatrix * vec4(position, 1.)).xyz; vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal); vB = (uPBoxI * vec4(vW, 1.)).xyz; vNB = normalize(mat3(uPBoxI) * vN); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
  fragmentShader: POURLIT + `varying vec3 vW, vN, vB, vNB; varying float vU; float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ float g = hs(floor(vW.xz * 7.)) * .5 + hs(floor(vW.xz * 15.)) * .5;
      if (uPOld > .5) { float lit = .35 + .9 * clamp(dot(normalize(vN), normalize(vec3(-.45, .8, -.4))), 0., 1.); float ao = .45 + .55 * smoothstep(0., .45, vU); float tq = smoothstep(-30., -6., vW.y), dk = mix(.1, 1., tq); gl_FragColor = vec4(vec3(.62, .40, .19) * (.8 + .35 * g) * lit * ao * dk, 1.); }
      else { float ao = .5 + .5 * smoothstep(0., .5, vU); gl_FragColor = vec4(pourLit(vB, clamp(dot(normalize(vNB), uPSun), 0., 1.), .9 * ao) * (.88 + .24 * g), 1.); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }); /* the heap: a sand cone under the hole's own light. Deep down it only gets what the mouth lets in, so a hole still reads as a hole */
const SF = { NS: 64, NG: 12, uH: { value: 800 }, m: [], pulse: [], gr: [], uT: { value: 0 } };
const sfMat = new THREE.ShaderMaterial({ visible: !location.search.includes('grains'), transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: SF.uT, FTN: { value: 28 }, uPSun: POURL.uPSun, uPSunC: POURL.uPSunC, uPSky: POURL.uPSky, uPHc: POURL.uPHc, uPOld: POURL.uPOld },
  vertexShader: 'attribute vec4 aQ; varying vec4 vQ; varying float vY; varying vec3 vB; void main(){ vQ = aQ; vY = position.y; vB = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: POURLIT + `uniform float uT, FTN; varying vec4 vQ; varying float vY; varying vec3 vB;
    float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } /* sin-free hash: stays fine-grained at large inputs */
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
    void main(){ float u = vQ.x, y = max(vQ.y, 0.), f = vQ.z, sd = vQ.w;
      float tau = mod(uT, 120.) - sqrt(2. * y / 9810.); /* wrapped: the sin hash breaks into blocks at large inputs */ /* emission time: each clump keeps its place in the stream and stretches as it falls */
      float across = abs(u - .5) * 2., prof = exp(-across * across * 3.5) * smoothstep(1., .7, across); /* soft edges, no cut-outs (Mac 2143) */
      float c1 = vn(vec2(u * 1.6 + sd * 13., tau * 110.)), c2 = vn(vec2(u * 6. + sd * 5., tau * 520.));
      float brk = smoothstep(1., 12., y), spread = 1. + y / 5.;
      float veil = smoothstep(.35, 1., f), body = .35 + .65 * (c1 * .6 + c2 * .4); /* robert: no jump from see-through to solid: a body only forms as the flow thickens, and it fades in smoothly */
      float aV = prof * body * veil * .7 * (1. - .6 * brk) / pow(spread, .6);
      float gA = 0., gS = 0.; for (int L = 0; L < 3; L++) { float cu = L == 0 ? 13. : L == 1 ? 19. : 27., cv = L == 0 ? 2300. : L == 1 ? 3300. : 4600., so = float(L) * 17.3; /* robert: more resolution: three layers of finer grains */
        vec2 gq = vec2(u * cu + so, tau * cv + so), gi = floor(gq); float gh = hs(gi + sd * 31.); vec2 go = (vec2(hs(gi.yx + 3.7), hs(gi * 1.3 + 9.1)) - .5) * .8;
        float gp = length(fract(gq) - .5 - go) / (.55 + .8 * hs(gi + 5.5)); float on = step(1. - min(.95, f * (1.15 - .25 * float(L))), gh); /* the number of grains follows the flow: a few at a trickle, a crowd at full pour */
        float gg = on * smoothstep(.42, .1, gp) * (1. - across * .6); if (gg > gA) { gA = gg; gS = hs(gi * 2.3 + sd * 7. + floor(uT * 9.)); } }
      if (uPOld < .5) { aV *= .55; gA *= .8; } /* robert Dec 27: "the effect seems too much": a thinner veil, fewer grains showing */
      float a = aV + gA * .9 * (1. - aV) * smoothstep(.0, .05, f); /* Mac 0016: the 2255 columns of separate grains are the target; particles (?grains) read as dust or matchsticks */
      a *= smoothstep(0., 1.4, y) * smoothstep(-FTN, -FTN + 3., vY); /* born out of the lip, gone at the heap */
      if (a < .01) discard;
      float dq = smoothstep(-30., -2., vY), dk = mix(.18, 1., dq);
      vec3 col = pow(vec3(.80, .56, .31), vec3(2.2)) * 1.35 * (.75 + .4 * c2) * dk;
      if (uPOld < .5) { float tw = step(.965, gS) * step(.3, gA); /* now and then a grain turns a face to the sun and flashes, only where the sun reaches */
        col = pourLit(vB, .36 + .22 * c2 + 1.4 * tw, .85) * (.9 + .2 * c1); }
      gl_FragColor = vec4(col, min(a, .95));
      if (uPOld < .5) {
      #include <tonemapping_fragment>
      }
      #include <colorspace_fragment>
    }` });
const sfPuffMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: SF.uT, uH: SF.uH, uPSun: POURL.uPSun, uPSunC: POURL.uPSunC, uPSky: POURL.uPSky, uPHc: POURL.uPHc, uPOld: POURL.uPOld },
  vertexShader: 'uniform float uH; attribute vec2 aS; varying float vA, vS; varying vec3 vB; void main(){ vB = position; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; vA = aS.y; vS = aS.x; gl_PointSize = aS.x * projectionMatrix[1][1] * uH / -mv.z; }',
  fragmentShader: POURLIT.replace(/\n/g, ' ') + ' uniform float uT; varying float vA, vS; varying vec3 vB; float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } /* sin-free hash: stays fine-grained at large inputs */ void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1. || vA < .01) discard; float tt = mod(uT, 120.); vec2 pc = gl_PointCoord * 13. + vec2(fract(vS * 1.7) * 30., tt * 3.); vec2 i = floor(pc), fq = fract(pc); fq = fq * fq * fq * (fq * (fq * 6. - 15.) + 10.); float g = mix(mix(hs(i), hs(i + vec2(1, 0)), fq.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), fq.x), fq.y); vec2 pc2 = gl_PointCoord * 31. + vec2(fract(vS * 3.1) * 40., tt * 7.); vec2 i2 = floor(pc2), f2 = fract(pc2); f2 = f2 * f2 * (3. - 2. * f2); g = g * .6 + .4 * mix(mix(hs(i2), hs(i2 + vec2(1, 0)), f2.x), mix(hs(i2 + vec2(0, 1)), hs(i2 + vec2(1, 1)), f2.x), f2.y); float a = vA * pow(1. - d, 1.3) * smoothstep(.2, .85, g); /* Mac 2227: square cut-outs = the sin hash losing precision as time grew; wrapped time, small inputs, quintic blend */ gl_FragColor = vec4(pow(vec3(.80, .58, .34), vec3(2.2)) * .85, a * .8); if (uPOld < .5) { gl_FragColor = vec4(pourLit(vB, .5, .85), a * .32); \n#include <tonemapping_fragment>\n } /* soft grainy cloud, no ordered dither (Mac 2221) */ /* a cloud of specks, not a blot */ \n#include <colorspace_fragment>\n}' });
/* the puff where the streams land: a soft grainy cloud on the heap that breathes with the pour (Mac 2207) */
function sfMesh() { const NS = SF.NS, NG = SF.NG, nv = NS * NG * 2, g = new THREE.BufferGeometry(), ix = [];
  for (let s = 0; s < NS; s++) for (let k = 0; k < NG - 1; k++) { const o = (s * NG + k) * 2; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(nv * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
  const o = new THREE.Mesh(g, sfMat); o.frustumCulled = false; o.renderOrder = 4;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(NS * 2), 2).setUsage(THREE.DynamicDrawUsage));
  const pu = new THREE.Points(pg, sfPuffMat); pu.frustumCulled = false; pu.renderOrder = 5; o.add(pu); o.userData.puff = pu; return o; }

export function makePourView(group, board, O, feeds) {
  const FT = board.floorT, G = 9810, NS = SF.NS, NG = SF.NG, holes = board.holes, caps = [], fill = [], meshes = [], _pu = new THREE.Vector3(0, 1, 0), _pg = new THREE.Vector3(), _pq = new THREE.Quaternion(), gd = new THREE.Vector3(0, -1, 0);
  holes.forEach((h, n) => { const cp = new THREE.Mesh(new THREE.ConeGeometry(h.r - 0.05, 1, 40, 1).translate(0, 0.5, 0), capSandMat); cp.position.set(h.x, -FT - 22, h.z); cp.visible = false; pourHole(cp, h); group.add(cp); caps[n] = cp; fill[n] = 0; });
  const heaps = () => caps.forEach((c, n) => { const h = holes[n]; fill[n] = Math.min(7, 2 * (O.drained[n] || 0) / (Math.PI * h.r * h.r)); /* drawn twice its true height so the cone reads, as in the frozen game */ const f = fill[n], show = f > 0.05; c.visible = show; if (!show) return;
    const ch = Math.min(f * 1.2, (h.r - 0.05) * 0.45); c.scale.set(1, Math.max(0.05, ch), 1); c.position.set(h.x, Math.min(-FT - 11 - ch, -FT - 22 + Math.max(0, f - ch / 3)), h.z); c.quaternion.copy(_pq.setFromUnitVectors(_pu, _pg.copy(gd).negate())); });
  return {
    sync(dt, up, eye) { /* up = the run's up vector in the board's frame; eye = the camera's place */
      POURL.uPSun.value.copy(feeds.sun.value).normalize(); POURL.uPSunC.value.copy(feeds.sunC.value); POURL.uPSky.value.copy(feeds.sky.value); SF.uT.value += dt; SF.uH.value = feeds.height() / 2;
      gd.set(-up.x, -up.y, -up.z).normalize(); heaps(); const tl = Math.hypot(gd.x, gd.z), t = SF.uT.value, lx = gd.x / Math.max(0.2, -gd.y), lz = gd.z / Math.max(0.2, -gd.y);
      holes.forEach((h, n) => { const F = O.flow && O.flow[n]; if (h.end || !F) return; let tot = 0; for (let b = 0; b < 16; b++) tot += F[b];
        let o = meshes[n]; if (!o) { if (tot < 0.01) return; o = meshes[n] = sfMesh(); pourHole(o, h); pourHole(o.userData.puff, h); group.add(o); } o.visible = tot > 0.005; if (!o.visible) return;
        const P = o.geometry.attributes.position, Q = o.geometry.attributes.aQ, top = caps[n].visible ? caps[n].position.y + caps[n].scale.y : -FT - 22;
        const hr = (k) => { const v = Math.sin(n * 91.7 + k * 12.9898) * 43758.5453; return v - Math.floor(v); };
        const yEnd = Math.max(top, -FT - 22) - 0.3, Tf = Math.sqrt(2 * Math.max(1, -yEnd) / G), hc = hr(-3), act = 0.4 + 0.5 * hc, wk = 0.55 + 0.5 * hr(-5); /* every hole has its own pour: how many threads, how wide, where they bunch */
        for (let s = 0; s < NS; s++) { const sd = hr(s * 7 + 1), a = (hr(s * 7 + 2) + 0.12 * Math.sin(hr(s * 7 + 2) * 6.2832 * (1 + Math.floor(hc * 3)) + hc * 9)) * 6.2832, wm = (0.35 + 1.5 * hr(s * 7 + 3) ** 2) * wk, lenF = Math.min(1, 0.75 + 0.3 * hr(s * 7 + 4)), r0 = h.r + 0.02 - 0.2 * hr(s * 7 + 5), cap = h.r * (0.08 + 0.22 * hr(s * 7 + 6));
          const bf = (a / 6.2832 + 0.5) * 16 - 0.5, b0 = Math.floor(bf), fr = bf - b0, fl = F[(b0 + 16) & 15] * (1 - fr) + F[(b0 + 17) & 15] * fr;
          const pu = 0.5 + 1.0 * (0.5 + 0.5 * Math.sin(t * (1.3 + sd * 2.1) + sd * 40) * Math.sin(t * (0.6 + sd * 1.3) + sd * 9));
          const f = hr(s * 7 + 9) < act ? Math.min(1, fl / 45 * pu) : 0, cx = Math.cos(a), cz = Math.sin(a); let tx = -cz, tz = cx; const wd = (0.22 + 0.55 * f) * wm, v0 = 10 + 30 * f + 120 * tl, y0 = 0.12, Ts = Tf * Math.sqrt(lenF);
          for (let k = 0; k < NG; k++) { const o2 = (s * NG + k) * 2, kf = k / (NG - 1), tt = Ts * Math.pow(kf, 1.5), fall = 0.5 * G * tt * tt, inw = Math.min(cap, v0 * tt);
            let x = h.x + cx * (r0 - inw) + lx * fall, z = h.z + cz * (r0 - inw) + lz * fall; const y = y0 - fall; /* straight down in the room: in the board's frame the fall leans with the tilt */
            const rx = x - h.x, rz = z - h.z, rl = Math.hypot(rx, rz), lim = h.r - 0.2; if (rl > lim) { x = h.x + rx / rl * lim; z = h.z + rz / rl * lim; }
            { const ex = eye.x - x, ez = eye.z - z, ey = eye.y - y; let sx = gd.y * ez - gd.z * ey, sz = gd.x * ey - gd.y * ex; const sl = Math.hypot(sx, sz) || 1, face = Math.min(1, (k + 1) / 3); tx = (-cz) * (1 - face) + (sx / sl) * face; tz = cx * (1 - face) + (sz / sl) * face; const tn = Math.hypot(tx, tz) || 1; tx /= tn; tz /= tn; } /* turned to the eye round the fall axis */
            const hw = wd * (1 + fall / 5) * 0.5, fe = f * (1 - Math.pow(Math.max(0, (kf - 0.72) / 0.28), 1.5)); /* the end puffs out and fades: no rope */
            P.setXYZ(o2, x - tx * hw, y, z - tz * hw); P.setXYZ(o2 + 1, x + tx * hw, y, z + tz * hw); Q.setXYZW(o2, 0, fall, fe, sd); Q.setXYZW(o2 + 1, 1, fall, fe, sd);
            if (k === NG - 1) { const pp = o.userData.puff.geometry.attributes.position, ps = o.userData.puff.geometry.attributes.aS; pp.setXYZ(s, x, y + 0.4, z); ps.setXY(s, 2.4 + 3.4 * f * (0.6 + 0.8 * sd), lenF > 0.97 ? Math.min(1, f * 1.8) : 0); pp.needsUpdate = ps.needsUpdate = true; } } }
        P.needsUpdate = Q.needsUpdate = true; }); },
    clear() { for (const o of [...caps, ...meshes]) if (o) { group.remove(o); o.geometry.dispose(); if (o.userData.puff) o.userData.puff.geometry.dispose(); } } };
}
