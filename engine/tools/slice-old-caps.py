# Moves the frozen game's snow caps on walls (groove/maze/src/main.js, read only) into engine/view/capView.js: the lying caps only.
import sys
src = open('/mnt/project-files/groove/maze/src/main.js').read().split('\n')
shape = '\n'.join(src[821:833])
a = "function capShape(c) { if (Q.has('oldcap')) return capShapeOld(c); const P"; assert a in shape; shape = shape.replace(a, "function capShape(c) { const P")
out = '''// Snow lying on the walls: the frozen game's caps. On a snow board every wall, the box's rim too, wears a lumpy pillow of snow:
// a round shoulder, a cornice that hangs out further in places, an underside that tucks back to the wood. Picture only.
// Not moved over yet: the caps breaking off under a hard held tilt or a hard knock (that drops snow onto the layer, so it is a rule).
import * as THREE from 'three';

''' + shape + '''

export function makeCapView(group, board) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3f6fb, roughness: .86, metalness: 0, emissive: 0x2b2e35 }), caps = []; /* snow glows a little from within (light scatters through it): the caps read as white as the floor snow, not as grey strips */
  board.walls.forEach((w, wi) => { const { x0, x1, z0, z1 } = w, ob = w.outer, ax = (x1 - x0) >= (z1 - z0) ? 'x' : 'z', len = ax === 'x' ? x1 - x0 : z1 - z0, wd = ax === 'x' ? z1 - z0 : x1 - x0, nl = Math.max(4, Math.round(len)), NA = ob ? 29 : 23;
    let sd = 7 + wi * 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const s = new Float32Array(nl + 1);
    for (let k = 0; k <= nl; k++) s[k] = 1.5 + .5 * Math.sin(k * .7 + wi) * Math.sin(k * .23 + 2 * wi) + .3 * Math.sin(k * 1.9 + 3 * wi) + .45 * rnd(); /* lumpy along the wall */
    const P = new Float32Array((nl + 1) * NA * 3), I = []; for (let k = 0; k < nl; k++) for (let a = 0; a < NA - 1; a++) { const p = k * NA + a; if (ax === 'x') I.push(p, p + 1, p + NA, p + 1, p + NA + 1, p + NA); else I.push(p, p + NA, p + 1, p + 1, p + NA, p + NA + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m);
    const c = { ax, x0, x1, z0, z1, len, wd, nl, NA, s, m, top: ob ? w.h : w.h - 1.5, ob: !!ob, lump: Float32Array.from({ length: (nl + 1) * NA }, () => rnd()) }; capShape(c); caps.push(c); });
  return { clear() { for (const c of caps) { group.remove(c.m); c.m.geometry.dispose(); } mat.dispose(); } };
}
'''
open(sys.argv[1], 'w').write(out)
