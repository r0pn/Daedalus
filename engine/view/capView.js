// Snow lying on the walls: the frozen game's caps, drawn from matter/caps.js. Every wall of a snow board, the box's rim too,
// wears a lumpy pillow of snow: a round shoulder, a cornice that hangs out further in places, an underside that tucks back to
// the wood. Where the rule lets a stretch go, the cap thins there and clods slide, tip and drop; puffs of powder mark a knock
// and a landing. Shapes and materials are the frozen game's lines (tools/slice-old-caps.py); the puff's scatter is the
// picture's own dice.
import * as THREE from 'three';

function capShape(c) { const P = c.m.geometry.attributes.position, top = c.top, ov = c.ob ? 2.6 : .9, NA = c.NA, W2 = c.wd / 2, L = c.lump;
  /* robert Dec 27: "the edges should be uneven and rounder. it feels the bottom wall edge is sharp" + "upper edge of wall snow is not fixed yet". Real snow on a rail sinters into a pillow: a full round
     shoulder (no crease where the top meets the side), a cornice that hangs out further in places, and an underside that tucks back to the wood in a curve. The unevenness is slow along the wall
     (5 to 9 mm), never per vertex: the per-vertex jitter is what drew the saw-tooth lower edge. ?oldcap = the cap before */
  const nz = (t, per, o) => { const x = t / per + o, i0 = Math.floor(x), f = x - i0, w = f * f * (3 - 2 * f), n = L.length; return L[(i0 * 37 + o * 101) % n | 0] * (1 - w) + L[((i0 + 1) * 37 + o * 101) % n | 0] * w; };
  for (let k = 0; k <= c.nl; k++) { const t = k / c.nl * c.len, S = c.s, nl = c.nl, sm = (S[Math.max(0, k - 2)] + 2 * S[Math.max(0, k - 1)] + 3 * S[k] + 2 * S[Math.min(nl, k + 1)] + S[Math.min(nl, k + 2)]) / 9, te = Math.min(1, Math.min(t, c.len - t) / 1.6), ek = c.ob ? 1 : Math.sqrt(1 - (1 - te) * (1 - te)) * .85 + .15, h = Math.min(S[k] * 1.6, sm) * ek /* the ridge line is smoothed along the wall (its per-vertex jitter drew peaks); a knocked-off stretch still reads; inner caps round off at the wall ends */, hk = Math.min(1, h), hh = h * (.8 + .4 * nz(t, 6, 5)) + .25 * hk;
    for (let a = 0; a < NA; a++) { const u = a / (NA - 1) * 2 - 1, sg = u < 0 ? -1 : 1, au = Math.abs(u), o = sg < 0 ? 1 : 3;
      const A = W2 + ov * hk * (.3 + 1.4 * nz(t, 7, o)) + .25 * hk * (nz(t, 2.3, o + 6) - .5), dr = (c.ob ? 9.5 * (.6 + .7 * nz(t, 9, o + 1)) : 1.7 * (.45 + 1.1 * nz(t, 5, o + 1))) * Math.min(1, h * 2);
      let q, y; if (au <= .62) { const ph = au / .62 * Math.PI / 2; q = sg * A * Math.pow(Math.sin(ph), .72); y = top + hh * Math.pow(Math.cos(ph), .72); } /* the pillow: flat on top, a full quarter round at each shoulder */
      else { const ps = (au - .62) / .38, e = ps * ps * (3 - 2 * ps); q = sg * (A - (A - W2 + .12) * ps * ps); y = top - dr * (.25 * ps + .75 * e); } /* the underside curls back in to the wood face */
      const n = c.base + k * NA + a; if (c.ax === 'x') P.setXYZ(n, c.x0 + t, y, (c.z0 + c.z1) / 2 + q); else P.setXYZ(n, (c.x0 + c.x1) / 2 + q, y, c.z0 + t); } }
  capNormals(c); }
// All the caps of a board are one mesh (Dec 28: each wall's cap was its own draw in the main, shadow and mirror pictures: some 36 draws a frame on a snow board).
// A cap owns a stretch of the shared points; when it is reshaped only that stretch is worked out again and sent. Normals as computeVertexNormals makes them: face normals, summed per point.
function capNormals(c) { const g = c.m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, v0 = c.base, nv = (c.nl + 1) * c.NA;
  N.fill(0, v0 * 3, (v0 + nv) * 3);
  for (let t = c.i0; t < c.i1; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, ux = P[d] - P[b], uy = P[d + 1] - P[b + 1], uz = P[d + 2] - P[b + 2], wx = P[a] - P[b], wy = P[a + 1] - P[b + 1], wz = P[a + 2] - P[b + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[d] += nx; N[d + 1] += ny; N[d + 2] += nz; }
  for (let v = v0 * 3; v < (v0 + nv) * 3; v += 3) { const l = Math.hypot(N[v], N[v + 1], N[v + 2]) || 1; N[v] /= l; N[v + 1] /= l; N[v + 2] /= l; }
  for (const A of [g.attributes.position, g.attributes.normal]) { A.addUpdateRange(v0 * 3, nv * 3); A.needsUpdate = true; } }
function clodMat(base) { const m = base.clone();
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvClP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vClP; float clH(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ float ndv = abs(dot(normalize(normal), normalize(vViewPosition))); float gr = clH(vClP * 9.) * .6 + clH(vClP * 23. + 5.) * .4; if (ndv * 1.9 - .25 < gr) discard; }'); };
  m.customProgramCacheKey = () => 'clod'; return m; }
const CLODS = []; function capClod(k) { if (CLODS[k]) return CLODS[k]; const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; let sd = 31 + k * 977; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const f = [rnd() * 6, rnd() * 6, rnd() * 6];
  for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), z = p.getZ(v), n = 1 + .22 * Math.sin(x * 3.1 + f[0]) * Math.sin(y * 2.7 + f[1]) * Math.sin(z * 3.3 + f[2]) + .1 * Math.sin(x * 7 + y * 5 + f[1]); p.setXYZ(v, x * n, Math.max(-.55, y) * n, z * n); } /* a lumpy clod, flat where it sat on the wall */
  const nr = g.attributes.normal; for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), z = p.getZ(v), l = Math.hypot(x, y, z) || 1; nr.setXYZ(v, x / l, y / l, z / l); } return (CLODS[k] = g); } /* smooth normals: soft clumps, not facets */

export function makeCapView(group, board) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3f6fb, roughness: .86, metalness: 0, emissive: 0x2b2e35 }), cmat = clodMat(mat), caps = new Map(), clods = new Map(), _ax = new THREE.Vector3(); let of = null; /* snow glows a little from within (light scatters through it): the caps read as white as the floor snow, not as grey strips */
  const CAPN = 600, pfA = [], pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAPN * 3), 3)); pg.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(CAPN), 1));
  const pf = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: Math.min(3, window.devicePixelRatio || 1) } }, vertexShader: 'attribute float aA; uniform float uPx; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = uPx * 5. * (1. + 1.5 * (1. - aA)) * 145. / -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(.95, .97, 1.), vA * .55 * smoothstep(.5, .1, d)); }' })); pf.frustumCulled = false; pf.renderOrder = 5; pf.layers.set(1); pg.setDrawRange(0, 0); group.add(pf); { const w = new THREE.Mesh(capClod(0), cmat); w.castShadow = true; w.scale.setScalar(.001); w.position.y = -30; w.frustumCulled = false; group.add(w); pf.userData.warm = w; } /* one unseen clod from the start: the first real clod then needs no new shader (the Mac saw a half-second hitch on snow boards) */
  function build(C) { for (const c of caps.values()) { group.remove(c.m); c.m.geometry.dispose(); } caps.clear(); for (const m of clods.values()) group.remove(m); clods.clear(); of = C; if (!C) return;
    let nV = 0, nI = 0; for (const r of C.w) { const NA = r.ob ? 29 : 23; nV += (r.nl + 1) * NA; nI += r.nl * (NA - 1) * 6; }
    const g = new THREE.BufferGeometry(), I = new (nV > 65535 ? Uint32Array : Uint16Array)(nI); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nV * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nV * 3), 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.name = 'caps'; group.add(m); let base = 0, i0 = 0;
    for (const r of C.w) { const { ax, nl } = r, NA = r.ob ? 29 : 23; let sd = 91 + r.wi * 17, q = i0; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < nl; k++) for (let a = 0; a < NA - 1; a++) { const p = base + k * NA + a; if (ax === 'x') { I[q] = p; I[q + 1] = p + 1; I[q + 2] = p + NA; I[q + 3] = p + 1; I[q + 4] = p + NA + 1; I[q + 5] = p + NA; } else { I[q] = p; I[q + 1] = p + NA; I[q + 2] = p + 1; I[q + 3] = p + 1; I[q + 4] = p + NA; I[q + 5] = p + NA + 1; } q += 6; }
      const c = { ax, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, len: r.len, wd: r.wd, nl, NA, s: r.s, m, base, i0, i1: q, top: r.top, ob: r.ob, lump: Float32Array.from({ length: (nl + 1) * NA }, () => rnd()), rev: r.rev, grown: r.grown, wait: 0 }; base += (nl + 1) * NA; i0 = q; capShape(c); caps.set(r, c); } }
  return {
    // C: the board's caps (rules); dt: seconds since the last picture
    sync(C, dt, ball, onSnow) { if (C !== of) build(C); if (!C) return;
      let busy = false; for (const r of C.w) { const c = caps.get(r); c.wait--; if (busy || (r.rev === c.rev && (r.grown === c.grown || c.wait > 0)) || (r.rev !== c.rev && c.wait > 26)) continue; c.rev = r.rev; c.grown = r.grown; c.wait = 30; capShape(c); busy = true; } /* a knocked-off stretch shows within a few frames; the slow building back twice a second; one cap is reshaped per frame at most (reshaping every shedding cap every frame gave slow frames on the Mac, build 0029) */
      const live = new Set(); for (const s of C.clods) { live.add(s.id); let m = clods.get(s.id); if (!m) { m = new THREE.Mesh(capClod(s.shape), cmat); m.castShadow = true; m.scale.set(s.sx, s.sy, s.sz); clods.set(s.id, m); group.add(m); }
        m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.ry, 0); m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(_ax.set(s.dz, 0, -s.dx), s.rot)); m.rotateY(s.spin * s.rot); }
      for (const [id, m] of clods) if (!live.has(id)) { group.remove(m); clods.delete(id); }
      // powder (the frozen game's POW): a sliding or dropping clod sheds fine snow, so it reads as loose snow and not as a heavy block; a ball rolling fast on snow throws a low plume behind it
      const pow = (x, y, z, vx, vy, vz, n, spr) => { for (let k = 0; k < n; k++) pfA.push({ x: x + (Math.random() - .5) * spr, y, z: z + (Math.random() - .5) * spr, vx: vx + (Math.random() - .5) * 14, vy: vy * (.5 + Math.random()), vz: vz + (Math.random() - .5) * 14, a: 1, L: .9 + Math.random() * 1.1, g: 9 }); };
      for (const c of C.clods) if (Math.random() < dt * (c.fall ? 60 : 14)) pow(c.x, c.y, c.z, c.dx * c.v * .5, c.fall ? 2 : 6, c.dz * c.v * .5, c.fall ? 3 : 1, c.len * .7);
      if (ball && onSnow) { const sp = Math.hypot(ball.v.x, ball.v.z); if (sp > 55) { const n = Math.floor(sp * dt * 1.6 + Math.random()), ux = ball.v.x / sp, uz = ball.v.z / sp, R = ball.r; pow(ball.p.x - ux * R * .8, ball.p.y - R * .7, ball.p.z - uz * R * .8, -ball.v.x * .12 + uz * (Math.random() - .5) * 30, 10 + sp * .06, -ball.v.z * .12 - ux * (Math.random() - .5) * 30, n, R * .8); } }
      for (const p of C.puffs) for (let q = 0; q < p.n; q++) { const t = (Math.random() - .5) * p.span; if (p.kind === 'knock') pfA.push({ x: p.x + t * (p.ax === 'x' ? 1 : 0), y: p.y, z: p.z + t * (p.ax === 'x' ? 0 : 1), vx: p.dx * (8 + 20 * Math.random()) + (Math.random() - .5) * 10, vy: 4 + 12 * Math.random(), vz: p.dz * (8 + 20 * Math.random()) + (Math.random() - .5) * 10, a: 1 });
        else pfA.push({ x: p.x - p.dz * t, y: p.y, z: p.z + p.dx * t, vx: (Math.random() - .5) * 25 + p.dx * 15, vy: 10 + Math.random() * 25, vz: (Math.random() - .5) * 25 + p.dz * 15, a: 1 }); } C.puffs.length = 0;
      const P = pg.attributes.position, A = pg.attributes.aA; while (pfA.length > CAPN) pfA.shift(); let n = 0;
      for (let i = pfA.length - 1; i >= 0; i--) { const p = pfA[i]; p.a -= dt / (p.L || .7); if (p.a <= 0) { pfA.splice(i, 1); continue; } p.vy -= (p.g || 60) * dt; p.vx *= 1 - 3 * dt; p.vz *= 1 - 3 * dt; p.x += p.vx * dt; p.y = Math.max(.3, p.y + p.vy * dt); p.z += p.vz * dt; P.setXYZ(n, p.x, p.y, p.z); A.array[n] = p.a; n++; }
      pg.setDrawRange(0, n); if (n || pg.userData.n) { P.needsUpdate = A.needsUpdate = true; } pg.userData.n = n; },
    clear() { build(null); group.remove(pf); group.remove(pf.userData.warm); pg.dispose(); pf.material.dispose(); mat.dispose(); cmat.dispose(); },
  };
}
