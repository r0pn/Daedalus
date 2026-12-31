// Water on the board: the frozen game's rain water, moved over whole (its comments are kept). A shallow sheet on a 1 mm grid:
// level board, it gathers in the low spots; tilt and it runs downhill, piles against the low wall and leaves a damp shore that
// dries in about 25 s. Walls block it, a hole's rim holds half a millimetre back and lets the rest go as drops, rain refills it.
// The bed is whatever the ground is now: the ball's ruts in sand, snow or mud become the puddles. No drawing here: the view
// reads tdata (depth, damp, flow x, flow z per cell).
function makeSheet(W, H) {
  const NX = Math.ceil(W), NZ = Math.ceil(H), N = NX * NZ, cx = W / NX, cz = H / NZ;
  const B = new Float32Array(N), D = new Float32Array(N), E = new Float32Array(N), M = new Uint8Array(N), Wt = new Float32Array(N);
  const Dp = new Float32Array(N); /* bare wood in the rain: how damp each spot is from the drops that have landed on it (robert Dec 30: 'darkers dots like drops of water wetting the board') */
  const FL = new Float32Array(N), FR = new Float32Array(N), FU = new Float32Array(N), FD = new Float32Array(N);
  const tx = new Uint8Array(N * 4), tex = { needsUpdate: false }; /* the picture's small texture is made by the view from tx */ /* r depth, g damp, b/a flow speed x/z (Dec 25: the surface shader moves its ripples with the water) */
  tex.needsUpdate = true;
  const O = { on: false, NX, NZ, N, D, B, M, tex, tdata: tx, X: (i) => X(i), Z: (j) => Z(j), gx: 0, gz: 0, rain: 0, vol: 0, spills: [], hold: .35, Dp }; const HI = new Int16Array(N);
  const X = (i) => (i + .5) * cx - W / 2, Z = (j) => (j + .5) * cz - H / 2;
  // M: 0 water, 1 wall or hole (blocked), 3 a hole's rim (spills slowly)
  O.setup = (on, hAt, walls, holes, zones, opt = {}) => { O.on = on; D.fill(0); Wt.fill(0); Dp.fill(0); FL.fill(0); FR.fill(0); FU.fill(0); FD.fill(0); tx.fill(0); for (let n = 0; n < N; n++) { tx[n * 4 + 2] = tx[n * 4 + 3] = 128; } tex.needsUpdate = true; if (!on) return;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, x = X(i), z = Z(j); B[n] = hAt(x, z); let m = 0;
      if (i === 0 || j === 0 || i === NX - 1 || j === NZ - 1) m = 1;
      for (const w of walls) if (x > w[0] - .3 && x < w[1] + .3 && z > w[2] - .3 && z < w[3] + .3) m = 1;
      for (const h of holes) { const q = Math.hypot(x - h.x, z - h.z) - h.r; if (q < -.3) m = 1; else if (q < .8 && !m) { m = 3; HI[n] = holes.indexOf(h); } } /* holes block the flow; the cells at a rim spill into it slowly (Dec 24: draining it outright emptied the board in 6 s) */
      M[n] = m; if (m === 1) continue; if (!zones.some(zn => zn.k === 'water') && !opt.dry) D[n] = .22; /* a rain level starts with a film that gathers in the dips */
      for (const zn of zones) if (zn.k === 'water') { const d = Math.hypot(x - zn.x, z - zn.z) / zn.r; if (d < 1) D[n] += .9 * (1 - d * d); } } /* a level with puddles starts with their water, then it finds its own level */
    O.vol = 0; for (let n = 0; n < N; n++) O.vol += D[n]; };
  // the bed can change under the water (robert Dec 25: on mud the ball's carvings become the puddles): re-read it now and then
  O.rebed = (hAt) => { if (!O.on) return; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i; if (M[n] !== 1) B[n] = hAt(X(i), Z(j)); } };
  O.depth = (x, z) => { if (!O.on) return 0; const i = Math.floor((x + W / 2) / cx), j = Math.floor((z + H / 2) / cz); if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0; return D[j * NX + i]; };
  // the ball parts the water: a little is pushed out of the cells under it, ahead along its motion
  O.push = (x, z, vx, vz, r) => { if (!O.on) return; const i0 = Math.floor((x + W / 2) / cx), j0 = Math.floor((z + H / 2) / cz), rr = Math.ceil(r * .5), sp = Math.hypot(vx, vz); if (sp < 5) return; const ux = vx / sp, uz = vz / sp, ia = i0 + Math.round(ux * (rr + 1)), ja = j0 + Math.round(uz * (rr + 1));
    if (ia < 1 || ja < 1 || ia >= NX - 1 || ja >= NZ - 1 || M[ja * NX + ia] === 1) return;
    for (let b = -rr; b <= rr; b++) for (let a = -rr; a <= rr; a++) { const i = i0 + a, j = j0 + b; if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1) continue; const n = j * NX + i; if (M[n] === 1 || a * a + b * b > rr * rr) continue; const t = D[n] * Math.min(.5, sp * .002); D[n] -= t; D[ja * NX + ia] += t; } };
  let acc = 0;
  O.tick = (dt) => { if (!O.on) return; acc = Math.min(acc + dt, 0.05); const h = 1 / 180; const gx = O.gx, gz = O.gz;
    for (let n = 0, j = 0; j < NZ; j++) { const sz = gz * Z(j); for (let i = 0; i < NX; i++, n++) E[n] = B[n] + D[n] - gx * X(i) - sz; } /* the water's level in the tilted box: bed + depth, lowered downhill */
    const rainAdd = O.vol < N * (O.capK || .26) ? O.rain * dt * 0.02 : 0; /* ~0.7 mm a minute over the board */
    while (acc >= h) { acc -= h; const K = 0.22, damp = 0.985;
      for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const n = j * NX + i; if (M[n] === 1) { FL[n] = FR[n] = FU[n] = FD[n] = 0; continue; } const e = E[n];
        let l = M[n - 1] === 1 ? 0 : Math.max(0, FL[n] * damp + K * (e - E[n - 1])), r = M[n + 1] === 1 ? 0 : Math.max(0, FR[n] * damp + K * (e - E[n + 1])), u = M[n - NX] === 1 ? 0 : Math.max(0, FU[n] * damp + K * (e - E[n - NX])), d = M[n + NX] === 1 ? 0 : Math.max(0, FD[n] * damp + K * (e - E[n + NX]));
        const s = l + r + u + d; if (s > D[n] * .25) { const k = D[n] * .25 / s; l *= k; r *= k; u *= k; d *= k; } FL[n] = l; FR[n] = r; FU[n] = u; FD[n] = d; }
      for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const n = j * NX + i; if (M[n] === 1) continue;
        const inn = FR[n - 1] + FL[n + 1] + FD[n - NX] + FU[n + NX]; let dd = D[n] + inn - (FL[n] + FR[n] + FU[n] + FD[n]);
        if (M[n] === 3) { if (O.hold <= 0) dd *= .998; else if (dd > O.hold) { const t = (dd - O.hold) * .22; /* robert Dec 29: 'water should actually fall in the hole like a drain and that reduces the volume in the maze': what stands above the lip now goes five times as fast (.04 before) */ dd -= t; if (t > .0006 && O.spills.length < 40) O.spills.push(X(i), Z(j), t, HI[n]); } } /* robert Dec 27: "water should do its stuff with surface tension at the edge of the hole, rounding up, and if pushed, should fall in hole lightly": a rim cell holds its water as a bulging lip (capillary length of water ~2.7 mm, so a film under ~half a mm never tips over a sharp edge); only what is pushed above that spills, a little at a time, and each spill is reported so the picture can drop it. hold = 0: the old slow leak */ D[n] = dd; }
      for (let j = 1, sz; j < NZ - 1; j++) { sz = gz * Z(j); for (let i = 1; i < NX - 1; i++) { const n = j * NX + i; E[n] = B[n] + D[n] - gx * X(i) - sz; } } }
    let v = 0; for (let n = 0; n < N; n++) { if (M[n] === 1) continue; if (rainAdd && (!O.dampOnly || D[n] > 0.05)) D[n] += rainAdd; D[n] = Math.max(0, D[n] - dt * 0.0006); /* a thin film evaporates */ v += D[n];
      const wet = Math.max(Math.min(1, D[n] / 0.25), O.dampOnly ? Dp[n] : 0); Wt[n] = Math.max(wet, Wt[n] - dt / 25); } /* dampOnly (robert Dec 29 night: 'run 2 should rain but not have all that water on the floor, just rain weting the dry floor then a few localized puddles'): on bare wood the rain darkens the floor and tops up the puddles; it no longer lays a sheet everywhere */
    O.vol = v;
    const vk = cx / h * 1.5; /* flux per substep -> mm/s, then x1.5 per byte step (about +-85 mm/s) */
    for (let n = 0; n < N; n++) { const q = n * 4; tx[q] = Math.min(255, 255 * Math.sqrt(D[n] / 8)); /* depth as a square root, 0-8 mm: it was linear to 2.3 mm, so water piled 5 mm deep in a corner was drawn as thick as a 2.3 mm sheet (robert Dec 29: 'currently it doesn't change its thickness') and a thin film had 24 steps; the view squares it back */ tx[q + 1] = Wt[n] * 255; let vx = 0, vz = 0;
      if (M[n] !== 1 && D[n] > .02) { const dd = Math.max(D[n], .08); vx = ((FR[n] - FL[n]) + (n > 0 ? FR[n - 1] : 0) - (n + 1 < N ? FL[n + 1] : 0)) * .5 / dd * vk; vz = ((FD[n] - FU[n]) + (n >= NX ? FD[n - NX] : 0) - (n + NX < N ? FU[n + NX] : 0)) * .5 / dd * vk; }
      tx[q + 2] = Math.max(0, Math.min(255, 128 + vx)); tx[q + 3] = Math.max(0, Math.min(255, 128 + vz)); }
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const n = j * NX + i; if (M[n] !== 1) continue; let m = 0; for (const k of [n - 1, n + 1, n - NX, n + NX]) if (M[k] !== 1) m = Math.max(m, tx[k * 4]); tx[n * 4] = m; } /* walls and holes: the depth of the water touching them, so the sheet meets a wall face, not a 1 mm stair */
    tex.needsUpdate = true; };
  O.Wt = Wt;
  return O;
}

// The engine's side. pool = { depth, rain? } from the level or the weather.
import { SHAPES, shapeDepth } from './puddleShapes.js';
export function makeWater(board, pool) {
  const O = makeSheet(board.W, board.H), L = board.loose;
  const pudAll = board.level.puddles || [], pud = pudAll.filter((q) => !q[3]).map(([x, z, r]) => ({ k: 'water', x, z: z * board.zs, r, R: 1.35 * r + 1 })),
    /* a puddle with a shape, [x, z, r, shape, turn in degrees, mirrored]: the hollow is one of the carved maps (matter/puddleShapes.js), r its half width on the board. It is not flooded or cut to fit: the level places it where it lies whole */
    shp = pudAll.filter((q) => q[3] && SHAPES[Math.abs(q[3])]).map(([x, z, r, k, rot = 0, flip = 0]) => ({ x, z: z * board.zs, r, k: Math.abs(k), c: Math.cos(rot * Math.PI / 180), s: Math.sin(rot * Math.PI / 180), f: flip ? -1 : 1 })),
    shpAt = (x, z) => { let m = 0; for (const q of shp) { const dx = x - q.x, dz = z - q.z, S = q.r * 2.5, u = (dx * q.c + dz * q.s) * q.f / S + .5, v = (-dx * q.s + dz * q.c) / S + .5, d = shapeDepth(q.k, u, v); if (d > m) m = d; } return m; }, bed0 = L ? (x, z) => { const e = 0.4; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += L.top(x + a * e, z + b * e); return s / 9; } /* the layer's own surface, smoothed 3x3 */ : () => 0;
  // Puddles the level asks for (robert Dec 30: 'the puddle should be stopped by walls, currently it goes under', 'too circular for me to be a puddle').
  // Each lies in a shallow worn recess (2.4 mm at its middle, a third wider than its water, so at full tilt the water slides to one side and stays;
  // too shallow for the ball to feel as a slope). The recess is found by flooding out from each circle's centre: it stops at walls and holes, so a
  // circle that overlaps a wall wets only the side its centre is on, circles that touch make one patch, and the outline is uneven, never a disc.
  let dish = null, fill = null, dishSeen = null, dishNd = null, dishEdge = null; const NXw = O.NX, NZw = O.NZ, cell = (x, z) => Math.max(0, Math.min(NZw - 1, Math.floor((z + board.H / 2) / board.H * NZw))) * NXw + Math.max(0, Math.min(NXw - 1, Math.floor((x + board.W / 2) / board.W * NXw)));
  if (pud.length) { dish = new Float32Array(O.N); fill = new Float32Array(O.N); const wl = board.walls.filter((w) => !w.outer), blocked = (x, z) => wl.some((w) => x > w.x0 - .3 && x < w.x1 + .3 && z > w.z0 - .3 && z < w.z1 + .3) || board.holes.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + .8);
    const edge = (q, x, z) => { const a = Math.atan2(z - q.z, x - q.x), s1 = q.x * 1.7 + q.z * .9, w = .82 + .18 * (Math.sin(2 * a + s1) * .6 + Math.sin(3 * a + s1 * 2.3) * .45 + Math.sin(5 * a + s1 * .7) * .3) / 1.35; return Math.hypot(x - q.x, z - q.z) / w; }; /* distance from the centre, as the uneven outline counts it */
    const nd = (x, z, mask) => { let d = 9, f = 9, R = 0; for (let k = 0; k < pud.length; k++) { if (!(mask & (1 << k))) continue; const q = pud[k], e = edge(q, x, z); if (e / q.R < d) { d = e / q.R; R = q.R; } f = Math.min(f, e / q.r); } return [d, f, R]; };
    // each puddle floods out from its own centre and stops at walls, so its hollow never shows on the far side of a wall, even where another puddle lies there
    const seen = new Uint32Array(O.N); for (let k = 0; k < Math.min(31, pud.length); k++) { const q = pud[k], bit = 1 << k, n0 = cell(q.x, q.z), st = []; if (blocked(O.X(n0 % NXw), O.Z((n0 / NXw) | 0))) continue; seen[n0] |= bit; st.push(n0);
      while (st.length) { const n = st.pop(), i = n % NXw, jz = (n / NXw) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = jz + b; if (ii < 1 || jj < 1 || ii >= NXw - 1 || jj >= NZw - 1) continue; const m = jj * NXw + ii; if (seen[m] & bit) continue; const xx = O.X(ii), zz = O.Z(jj); if (blocked(xx, zz) || edge(q, xx, zz) / q.R >= 1) continue; seen[m] |= bit; st.push(m); } } }
    for (let n = 0; n < O.N; n++) if (seen[n]) { const [d, f] = nd(O.X(n % NXw), O.Z((n / NXw) | 0), seen[n]); dish[n] = 2.4 * (1 - d * d); if (f < 1) fill[n] = .9 * (1 - f * f); }
    dishSeen = seen; dishNd = nd; dishEdge = edge; }
  if (shp.length) { if (!dish) { dish = new Float32Array(O.N); fill = new Float32Array(O.N); } for (let n = 0; n < O.N; n++) { const d = shpAt(O.X(n % NXw), O.Z((n / NXw) | 0)); if (d > .01) { dish[n] = Math.max(dish[n], 1.4 * d); fill[n] = Math.max(fill[n], Math.max(0, 1.4 * d - .15)); } } } /* water to just under the brim */
  const bed = dish ? (x, z) => bed0(x, z) - dish[cell(x, z)] : bed0; O.dish = dish; O.shp = shp; O.shpAt = shpAt;
  // The dip the ball feels (robert Dec 30: 'yes for a dip'): the same bowl, but only as deep as a tilted board can roll a wet ball out of: its steepest
  // slope is 0.02 (just over 1 degree), so a puddle 13 mm in radius is 0.13 mm deep to the ball. Returns the slope [dh/dx, dh/dz] of the felt floor.
  O.dipAt = dish ? (x, z) => { if (shp.length && shpAt(x, z) > 0) { const R = 9, hs = (a, b) => -0.01 * R * 1.6 * shpAt(a, b), e = 0.7; return [(hs(x + e, z) - hs(x - e, z)) / (2 * e), (hs(x, z + e) - hs(x, z - e)) / (2 * e)]; } const m = dishSeen ? dishSeen[cell(x, z)] : 0; if (!m) return null; const hf = (a, b) => { const [d, , R] = dishNd(a, b, m); return d < 1 ? -0.01 * R * (1 - d * d) : 0; }, e = 0.5; return [(hf(x + e, z) - hf(x - e, z)) / (2 * e), (hf(x, z + e) - hf(x, z - e)) / (2 * e)]; } : null; O.dishAt = dish ? (x, z) => { if (shp.length) { const d = shpAt(x, z); if (d > 0) return 1.4 * d; } const m = dishSeen ? dishSeen[cell(x, z)] : 0; if (!m) return 0; const d = dishNd(x, z, m)[0]; return d < 1 ? 2.4 * (1 - d * d) : 0; } : null; /* the recess at any point, smooth (the picture draws its ply lines from this, finer than the water's 1 mm cells) */
  O.setup(true, bed, board.walls.filter((w) => !w.outer).map((w) => [w.x0, w.x1, w.z0, w.z1]), board.holes, pool.depth > 0.5 ? [{ k: 'water', x: 0, z: 0, r: Math.hypot(board.W, board.H) }] : [], { dry: !(pool.depth > 0.5) }); O.dampOnly = !L && !(pool.depth > 0.5);
  if (fill && !(pool.depth > 0.5)) { let v = 0; for (let n = 0; n < O.N; n++) { if (O.M[n] !== 1) O.D[n] += fill[n]; v += O.D[n]; } O.vol = v; }
  if (pool.depth > 0.5) { for (let n = 0; n < O.N; n++) if (O.D[n] > 0) O.D[n] = pool.depth; } else if (pud.length || shp.length) { O.D.fill(0); if (shp.length) for (let n = 0; n < O.N; n++) if (O.M[n] !== 1 && fill[n] > 0 && shpAt(O.X(n % NXw), O.Z((n / NXw) | 0)) > .01) O.D[n] = fill[n]; for (let j = 0; j < O.NZ; j++) for (let i = 0; i < O.NX; i++) { const x = O.X(i), z = O.Z(j); for (const q of pud) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < 1 && O.M[j * O.NX + i] !== 1) O.D[j * O.NX + i] = Math.max(O.D[j * O.NX + i], 2.4 * (q.r / q.R) ** 2 * (1 - d * d)); } } } /* water out to the radius the level asked for, level in its dish */ /* a poured sheet stands this deep everywhere to begin with */
  O.capK = L ? 0.09 : 0.26; const rain = pool.rain ? (L ? 2.2 : 1) * pool.rain / 1.2 : 0; O.rain = 0; O.rainK = 0; O.raining = rain > 0; O.drained = 0; /* on a layer the rain mostly soaks in: less stands, fed faster */
  O.rebed = ((f) => () => f(bed))(O.rebed);
  O.depthAt = (x, z) => O.depth(x, z);
  let row = 0, dropAcc = 0, ds = 20261230; const dice = () => (ds = (ds * 16807) % 2147483647) / 2147483647; /* the drops' own dice, so a run still repeats exactly */
  O.step = (dt, sx, sz, ball, t) => { O.gx = sx; O.gz = sz; if (L) for (let k = 0; k < 6; k++, row = (row + 1) % O.NZ) for (let i = 0; i < O.NX; i++) O.B[row * O.NX + i] = bed(O.X(i), O.Z(row)); /* the bed follows the layer: six rows a step, the whole board in 0.4 s, so no single step pays for it all */ O.t = t; O.rainK = rain ? Math.min(1, Math.max(0, (t + O.age - 3) / 40)) : 0; O.rain = rain * O.rainK; if (O.dampOnly && O.rainK > 0) { /* the board starts dry; the rain arrives a few seconds in and wets it drop by drop: dark dots that grow in number until they join */
      const cw = board.W / O.NX, T = t + O.age - 3; dropAcc += dt * Math.min(120, 14 + 9 * T); while (dropAcc >= 1) { dropAcc--; const x = (dice() - .5) * board.W, z = (dice() - .5) * board.H, r = 1.3 + 2.2 * dice() * dice(), i0 = Math.floor((x + board.W / 2) / cw), j0 = Math.floor((z + board.H / 2) / cw), k = Math.ceil(r / cw) + 1;
        for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) { const i = i0 + a, j = j0 + b; if (i < 0 || j < 0 || i >= O.NX || j >= O.NZ) continue; const d = Math.hypot(O.X(i) - x, O.Z(j) - z) / r, n = j * O.NX + i; if (d < 1) { const f = (1 - d * d) * (1 - d * d); O.Dp[n] = Math.min(.9, Math.max(O.Dp[n], .8 * f) + .05 * f); } } }
      if (T > 14) { const base = Math.min(.85, (T - 14) / 16 * .85); for (let n = 0; n < O.N; n++) if (O.Dp[n] < base) O.Dp[n] = base; } /* after a quarter of a minute the dots have joined: the whole floor is wet */ } if (L && rain) L.rain = O.rainK; /* a few drops about 3 s into the run, heavier over about 40 s; it soaks the layer at the same pace */ if (ball && ball.contact && !ball.hole) O.push(ball.p.x, ball.p.z, ball.v.x, ball.v.z, ball.r * 1.3); /* the ball shoves the water ahead and aside */ if (O.spills.length > 36) O.spills.length = 0; /* the picture empties this list as it draws the drops; with no picture it is emptied here */ if (dish) { /* robert Dec 30: 'when rolling in then out, there should be a trail of water exiting the puddle': while the ball is still wet (the same b.wet that holds its grip down) it lays a thin film under itself, widest at the puddle's edge and thinning to nothing; the film is real water, too thin to slide on or to be fed by the rain, and it dries in about four seconds */
      const Tr = O.Tr || (O.Tr = new Float32Array(O.N)); if (ball && ball.contact && !ball.hole && ball.wet > 0) { const w = ball.wet, r = ball.r * (.3 + .45 * w), k = Math.ceil(r / (board.W / NXw)), i0 = Math.floor((ball.p.x + board.W / 2) / board.W * NXw), j0 = cell(ball.p.x, ball.p.z) / NXw | 0;
        for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) { const i = i0 + a, j = j0 + b; if (i < 1 || j < 1 || i >= NXw - 1 || j >= NZw - 1) continue; const n = j * NXw + i, d = Math.hypot(O.X(i) - ball.p.x, O.Z(j) - ball.p.z) / r; if (d < 1 && !dish[n] && O.M[n] !== 1) { const f = w * (1 - d * d) * (.75 + .25 * Math.sin(i * 12.9898 + j * 78.233) ); if (f > Tr[n]) Tr[n] = f; O.trOn = 1; } } }
      if (O.trOn) { let any = 0; for (let n = 0; n < O.N; n++) if (Tr[n] > 0) { Tr[n] = Math.max(0, Tr[n] - dt / 4); if (O.D[n] <= .05) O.D[n] = .048 * Math.min(1, Tr[n] * 1.6); any = 1; const tw = Math.min(1, .86 + .14 * Math.min(1, Tr[n] * 1.2)); if (Tr[n] > 0 && O.Wt[n] < tw) O.Wt[n] = tw; } O.trOn = any; } }
    const n0 = O.spills.length; O.tick(dt); for (let i = n0 + 2; i < O.spills.length; i += 4) O.drained += O.spills[i]; };
  O.volume = () => O.vol;
  // a new try in the same weather: the board is as wet as it was and the rain goes on as it was (it did dry in an instant and the rain started over: the bright frame at each retry, benchmark thread Dec 28)
  O.age = 0; O.t = 0; O.get = () => ({ D: O.D.slice(), W: O.Wt.slice(), age: O.age + O.t });
  O.set = (m) => { if (!m || m.D.length !== O.N) return; O.D.set(m.D); O.Wt.set(m.W); if (O.dampOnly) for (let n = 0; n < O.N; n++) O.Dp[n] = Math.min(.9, m.W[n]); /* a new try: the board is as wet as it was */ O.age = m.age; O.tick(0); };
  return O;
}
