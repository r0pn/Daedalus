# Moves the frozen game's water rules (groove/maze/src/water.js, read only) into engine/matter/water.js behind the engine's interface.
import sys
src = open('/mnt/project-files/groove/maze/src/water.js').read().split('\n')
body = '\n'.join(src[7:54])
a = "const tx = new Uint8Array(N * 4), tex = new THREE.DataTexture(tx, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType);"
assert a in body; body = body.replace(a, "const tx = new Uint8Array(N * 4), tex = { needsUpdate: false }; /* the picture's small texture is made by the view from tx */")
a = "tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;"
assert a in body; body = body.replace(a, "tex.needsUpdate = true;")
a = "export function makeWater(W, H) {"
assert a in body; body = body.replace(a, "function makeSheet(W, H) {")
a = "const O = { on: false, NX, NZ, D, tex,"
assert a in body; body = body.replace(a, "const O = { on: false, NX, NZ, N, D, B, tex, tdata: tx, X: (i) => X(i), Z: (j) => Z(j),")
assert 'THREE' not in body
head = '''// Water on the board: the frozen game's rain water, moved over whole (its comments are kept). A shallow sheet on a 1 mm grid:
// level board, it gathers in the low spots; tilt and it runs downhill, piles against the low wall and leaves a damp shore that
// dries in about 25 s. Walls block it, a hole's rim holds half a millimetre back and lets the rest go as drops, rain refills it.
// The bed is whatever the ground is now: the ball's ruts in sand, snow or mud become the puddles. No drawing here: the view
// reads tdata (depth, damp, flow x, flow z per cell).
'''
tail = '''
// The engine's side. pool = { depth, rain? } from the level or the weather.
export function makeWater(board, pool) {
  const O = makeSheet(board.W, board.H), L = board.loose;
  const bed = L ? (x, z) => { const e = 0.4; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += L.top(x + a * e, z + b * e); return s / 9; } /* the layer's own surface, smoothed 3x3 */ : () => 0;
  O.setup(true, bed, board.walls.filter((w) => !w.outer).map((w) => [w.x0, w.x1, w.z0, w.z1]), board.holes, pool.depth > 0.5 ? [{ k: 'water', x: 0, z: 0, r: Math.hypot(board.W, board.H) }] : [], { dry: !!L && !(pool.depth > 0.5) });
  if (pool.depth > 0.5) { for (let n = 0; n < O.N; n++) if (O.D[n] > 0) O.D[n] = pool.depth; } /* a poured sheet stands this deep everywhere to begin with */
  O.capK = L ? 0.09 : 0.26; const rain = pool.rain ? (L ? 2.2 : 1) * pool.rain / 1.2 : 0; O.rain = 0; O.rainK = 0; O.raining = rain > 0; O.drained = 0; /* on a layer the rain mostly soaks in: less stands, fed faster */
  O.rebed = ((f) => () => f(bed))(O.rebed);
  O.depthAt = (x, z) => O.depth(x, z);
  let row = 0;
  O.step = (dt, sx, sz, ball, t) => { O.gx = sx; O.gz = sz; if (L) for (let k = 0; k < 6; k++, row = (row + 1) % O.NZ) for (let i = 0; i < O.NX; i++) O.B[row * O.NX + i] = bed(O.X(i), O.Z(row)); /* the bed follows the layer: six rows a step, the whole board in 0.4 s, so no single step pays for it all */ O.rainK = rain ? Math.min(1, Math.max(0, (t - 3) / 40)) : 0; O.rain = rain * O.rainK; if (L && rain) L.rain = O.rainK; /* a few drops about 3 s into the run, heavier over about 40 s; it soaks the layer at the same pace */ if (ball && ball.contact && !ball.hole) O.push(ball.p.x, ball.p.z, ball.v.x, ball.v.z, ball.r * 1.3); /* the ball shoves the water ahead and aside */ if (O.spills.length > 36) O.spills.length = 0; /* the picture empties this list as it draws the drops; with no picture it is emptied here */ const n0 = O.spills.length; O.tick(dt); for (let i = n0 + 2; i < O.spills.length; i += 4) O.drained += O.spills[i]; };
  O.volume = () => O.vol;
  return O;
}
'''
open(sys.argv[1], 'w').write(head + body + '\n' + tail)
