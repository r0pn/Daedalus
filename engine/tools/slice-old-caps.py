# Moves the picture of the frozen game's snow caps (groove/maze/src/main.js, read only) into engine/view/capView.js:
# the cap's shape, the clod's shape and its powdery material are the old lines; what they draw comes from matter/caps.js.
import sys
src = open('/mnt/project-files/groove/maze/src/main.js').read().split('\n')
shape = '\n'.join(src[821:833])
a = "function capShape(c) { if (Q.has('oldcap')) return capShapeOld(c); const P"; assert a in shape; shape = shape.replace(a, "function capShape(c) { const P")
clod = '\n'.join(src[813:821])
a = "function clodMat() { if (SCAP.cmat) return SCAP.cmat; if (Q.has('hardclod')) return (SCAP.cmat = SCAP.mat); const m = SCAP.mat.clone();"; assert a in clod; clod = clod.replace(a, "function clodMat(base) { const m = base.clone();")
a = "m.customProgramCacheKey = () => 'clod'; return (SCAP.cmat = m); }"; assert a in clod; clod = clod.replace(a, "m.customProgramCacheKey = () => 'clod'; return m; }")
assert 'SCAP' not in clod and 'Q.has' not in clod and 'SCAP' not in shape
out = '''// Snow lying on the walls: the frozen game's caps, drawn from matter/caps.js. Every wall of a snow board, the box's rim too,
// wears a lumpy pillow of snow: a round shoulder, a cornice that hangs out further in places, an underside that tucks back to
// the wood. Where the rule lets a stretch go, the cap thins there and clods slide, tip and drop; puffs of powder mark a knock
// and a landing. Shapes and materials are the frozen game's lines (tools/slice-old-caps.py); the puff's scatter is the
// picture's own dice.
import * as THREE from 'three';

''' + shape + '''
''' + clod + '''

export function makeCapView(group, board) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3f6fb, roughness: .86, metalness: 0, emissive: 0x2b2e35 }), cmat = clodMat(mat), caps = new Map(), clods = new Map(), _ax = new THREE.Vector3(); let of = null; /* snow glows a little from within (light scatters through it): the caps read as white as the floor snow, not as grey strips */
  const pfA = [], pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3), 3)); pg.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(240), 1));
  const pf = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: Math.min(3, window.devicePixelRatio || 1) } }, vertexShader: 'attribute float aA; uniform float uPx; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = uPx * 5. * (1. + 1.5 * (1. - aA)) * 145. / -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(.95, .97, 1.), vA * .55 * smoothstep(.5, .1, d)); }' })); pf.frustumCulled = false; pf.renderOrder = 5; pf.layers.set(1); pg.setDrawRange(0, 0); group.add(pf); { const w = new THREE.Mesh(capClod(0), cmat); w.castShadow = true; w.scale.setScalar(.001); w.position.y = -30; w.frustumCulled = false; group.add(w); pf.userData.warm = w; } /* one unseen clod from the start: the first real clod then needs no new shader (the Mac saw a half-second hitch on snow boards) */
  function build(C) { for (const c of caps.values()) { group.remove(c.m); c.m.geometry.dispose(); } caps.clear(); for (const m of clods.values()) group.remove(m); clods.clear(); of = C; if (!C) return;
    for (const r of C.w) { const { ax, nl } = r, NA = r.ob ? 29 : 23; let sd = 91 + r.wi * 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const P = new Float32Array((nl + 1) * NA * 3), I = []; for (let k = 0; k < nl; k++) for (let a = 0; a < NA - 1; a++) { const p = k * NA + a; if (ax === 'x') I.push(p, p + 1, p + NA, p + 1, p + NA + 1, p + NA); else I.push(p, p + NA, p + 1, p + 1, p + NA, p + NA + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m);
      const c = { ax, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, len: r.len, wd: r.wd, nl, NA, s: r.s, m, top: r.top, ob: r.ob, lump: Float32Array.from({ length: (nl + 1) * NA }, () => rnd()), rev: r.rev, grown: r.grown, wait: 0 }; capShape(c); caps.set(r, c); } }
  return {
    // C: the board's caps (rules); dt: seconds since the last picture
    sync(C, dt) { if (C !== of) build(C); if (!C) return;
      let busy = false; for (const r of C.w) { const c = caps.get(r); c.wait--; if (busy || (r.rev === c.rev && (r.grown === c.grown || c.wait > 0)) || (r.rev !== c.rev && c.wait > 26)) continue; c.rev = r.rev; c.grown = r.grown; c.wait = 30; capShape(c); busy = true; } /* a knocked-off stretch shows within a few frames; the slow building back twice a second; one cap is reshaped per frame at most (reshaping every shedding cap every frame gave slow frames on the Mac, build 0029) */
      const live = new Set(); for (const s of C.clods) { live.add(s.id); let m = clods.get(s.id); if (!m) { m = new THREE.Mesh(capClod(s.shape), cmat); m.castShadow = true; m.scale.set(s.sx, s.sy, s.sz); clods.set(s.id, m); group.add(m); }
        m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.ry, 0); m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(_ax.set(s.dz, 0, -s.dx), s.rot)); m.rotateY(s.spin * s.rot); }
      for (const [id, m] of clods) if (!live.has(id)) { group.remove(m); clods.delete(id); }
      for (const p of C.puffs) for (let q = 0; q < p.n; q++) { const t = (Math.random() - .5) * p.span; if (p.kind === 'knock') pfA.push({ x: p.x + t * (p.ax === 'x' ? 1 : 0), y: p.y, z: p.z + t * (p.ax === 'x' ? 0 : 1), vx: p.dx * (8 + 20 * Math.random()) + (Math.random() - .5) * 10, vy: 4 + 12 * Math.random(), vz: p.dz * (8 + 20 * Math.random()) + (Math.random() - .5) * 10, a: 1 });
        else pfA.push({ x: p.x - p.dz * t, y: p.y, z: p.z + p.dx * t, vx: (Math.random() - .5) * 25 + p.dx * 15, vy: 10 + Math.random() * 25, vz: (Math.random() - .5) * 25 + p.dz * 15, a: 1 }); } C.puffs.length = 0;
      const P = pg.attributes.position, A = pg.attributes.aA; while (pfA.length > 240) pfA.shift(); let n = 0;
      for (let i = pfA.length - 1; i >= 0; i--) { const p = pfA[i]; p.a -= dt / .7; if (p.a <= 0) { pfA.splice(i, 1); continue; } p.vy -= 60 * dt; p.vx *= 1 - 3 * dt; p.vz *= 1 - 3 * dt; p.x += p.vx * dt; p.y = Math.max(.3, p.y + p.vy * dt); p.z += p.vz * dt; P.setXYZ(n, p.x, p.y, p.z); A.array[n] = p.a; n++; }
      pg.setDrawRange(0, n); if (n || pg.userData.n) { P.needsUpdate = A.needsUpdate = true; } pg.userData.n = n; },
    clear() { build(null); group.remove(pf); group.remove(pf.userData.warm); pg.dispose(); pf.material.dispose(); mat.dispose(); cmat.dispose(); },
  };
}
'''
open(sys.argv[1], 'w').write(out)
