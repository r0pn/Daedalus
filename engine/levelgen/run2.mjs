// Run 2, "Smaller": the ball shrinks on every board, from run 1's 18 mm to 3 mm, in the same box. Nothing else is new: no weather,
// no puddles (robert Dec 30: one theme per run; rain is run 3). Boards 1 to 11 are drawn by hand, 12 to 23 are drawn from shapes
// (spiral, rooms, doors, boxes in boxes, stairs, islands) so that no two look alike and the straights grow long enough for speed
// (robert: 'from b13 more diversity', 'more speed from b13 to 23', 'b14 looks like Backrooms'). On the drawn shapes the holes come
// from where balls go: the outside of the bot's bends first, then the busiest free spots of the simulated first tries (visits.mjs).
//   node levelgen/run2.mjs [--only N] [--rules 1]   -> out/run-2/level-N.json
import { kit, prove, save, say, rules, holeGap } from './hand.mjs';
import { traces, visitMap, addHot, wideSpots, free } from './visits.mjs';
import { squeeze } from './flow.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, r2 = (x) => +x.toFixed(2);
export const ball2 = (L) => r2(18 * Math.pow(3 / 18, (L - 1) / 22)); /* 18, 16.6, 15.3 ... 3.25, 3 mm: the same step down on every board */
export const light2 = (L) => L <= 6 ? 'noon' : L <= 13 ? 'afternoon' : 'golden'; /* the studio: a gradual afternoon; the engine thread: with tall walls stop at golden (sun at 32 degrees), dusk blacks out the lanes */
export const sun2 = (L) => L === 1 ? 35 : Math.round((Math.imul(L * 2654435761 >>> 0, 40503) >>> 8) % 360 - 180); /* robert Dec 30: 'the sun can rotate randomly per board'. Fixed by the board number, so every player gets the same light; board 1 keeps the sun of run 1 */
const far = (K) => K.W - 1.7 * K.BALL, over = (K, z) => z - K.T / 2 - Math.max(0.3 * K.BALL, K.FIN) - K.HR; /* far: a stub that leaves 1.7 balls to pass; over: a finish resting just above a wall at height z */
const H = (K, x0, x1, z) => [x0, x1, z - K.T / 2, z + K.T / 2], V = (K, x, z0, z1) => [x - K.T / 2, x + K.T / 2, z0, z1];

// A wall wound inward from the bottom left, lanes w wide, `legs` pieces long. The ball starts bottom left and rides round into the middle.
function spiral(K, w, legs) { const { X, Z, T } = K, P = [[-X + w + T / 2, Z]], st = w + T; let l = -X, r = X, t = -Z, b = Z;
  for (let i = 1; i <= legs; i++) { const j = Math.floor((i - 1) / 4), d = i % 4, xl = -X + st * j + w + T / 2, xr = X - st * j - w - T / 2, zt = -Z + st * j + w + T / 2, zb = Z - st * j - w - T / 2;
    if (d === 1) { P.push([xl, zt]); l = xl + T / 2; } else if (d === 2) { P.push([xr, zt]); t = zt + T / 2; } else if (d === 3) { P.push([xr, zb]); r = xr - T / 2; } else { P.push([xl + st, zb]); b = zb - T / 2; } }
  const walls = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i]; walls.push([Math.min(a[0], c[0]) - T / 2, Math.max(a[0], c[0]) + T / 2, Math.max(-Z, Math.min(a[1], c[1]) - T / 2), Math.min(Z, Math.max(a[1], c[1]) + T / 2)]); }
  const m = K.FIN + K.HR + 0.5, low = legs % 4 === 1 || legs % 4 === 2; /* the ball comes into the middle at the top: the finish waits at its bottom, and the other way round */
  return [K.BL, [(l + r) / 2, low ? b - m : t + m], walls, []]; }
// Full walls across the box at the heights zs, each with one door (centre xs[i], width d).
const doors = (K, zs, xs, d) => zs.flatMap((z, i) => [xs[i] - d / 2 > -K.X + 0.1 ? H(K, -K.X, xs[i] - d / 2, z) : null, xs[i] + d / 2 < K.X - 0.1 ? H(K, xs[i] + d / 2, K.X, z) : null].filter(Boolean));
// A post from z0 to z1 with one door (centre zc, width d).
const post = (K, x, z0, z1, zc, d) => [V(K, x, z0, zc - d / 2), V(K, x, zc + d / 2, z1)].filter((w) => w[3] - w[2] > 0.1);
// Boxes inside boxes, lanes w wide; each has one door in the middle of its top or bottom side, turn by turn. The finish is in the last one.
function nest(K, w, n, d) { const { X, Z, T } = K, walls = []; let fz = 0;
  for (let i = 1; i <= n; i++) { const o = i * w + (i - 0.5) * T, x0 = -X + o, x1 = X - o, z0 = -Z + o, z1 = Z - o, top = i % 2 === 1;
    const xa = x0 - T / 2, xb = x1 + T / 2; walls.push(V(K, x0, z0 - T / 2, z1 + T / 2), V(K, x1, z0 - T / 2, z1 + T / 2), top ? H(K, xa, xb, z1) : H(K, xa, xb, z0), ...(top ? [H(K, xa, -d / 2, z0), H(K, d / 2, xb, z0)] : [H(K, xa, -d / 2, z1), H(K, d / 2, xb, z1)]));
    fz = top ? z1 - T / 2 - K.FIN - K.HR - 0.5 : z0 + T / 2 + K.FIN + K.HR + 0.5; } /* the finish at the far end from the last door */
  return [K.BL, [0, fz], walls.filter((q) => q[1] - q[0] > 0.1), []]; }
// A corridor w wide that climbs from the bottom left to the top right in n steps.
const mirror = ([st, en, walls, holes]) => [[-st[0], st[1]], [-en[0], en[1]], walls.map((q) => [-q[1], -q[0], q[2], q[3]]), holes.map((h) => [-h[0], h[1]])];
// gap: on that step the floor wall stops 2.4 balls short and a hole waits just below the opening (the studio, Dec 30: a twist, not a copy).
function stairs(K, w, n, gap = -1) { const { X, Z, T } = K, dx = (2 * X - w) / n, dz = (2 * Z - w) / n, walls = [], holes = [];
  for (let i = 0; i < n; i++) { const xa = -X + i * dx, za = Z - i * dz, zc = za - dz; /* step i: up from (xa, za) to zc, then right by dx */
    const xe = Math.min(X, xa + dx + w + T), cut = i === gap ? 2.4 * K.BALL : 0; walls.push(V(K, xa + w + T / 2, zc + w, i ? za + w + T : Z)); walls.push(H(K, xa + w, xe - cut, zc + w + T / 2)); if (cut) holes.push([xe - T - cut / 2, zc + w + T + K.CLEAR + K.HR + 0.6 * K.BALL]);
    if (i < n - 1) { walls.push(H(K, i ? xa - T : -X, xa + dx, zc - T / 2)); walls.push(V(K, xa + dx - T / 2, zc - dz, zc)); } }
  return [K.BL, K.fTR, walls.filter((q) => q[1] - q[0] > 0.1 && q[3] - q[2] > 0.1), holes]; }
// Short stubs standing free, across and along turn by turn, staggered: nothing to follow, the line has to be chosen.
function chicanes(K) { const { X, Z, BALL } = K, len = 3.4 * BALL, rows = Math.floor((2 * Z - 5 * BALL) / (3.4 * BALL)), dz = (2 * Z - 5 * BALL) / rows, walls = [];
  for (let r = 0; r < rows; r++) { const z = Z - 3.2 * BALL - r * dz; if (r % 2 === 0) for (const x of [-0.62, 0.04, 0.7].map((f) => (f - (r % 4 ? 0.3 : 0)) * X)) { if (x - len / 2 > -X + BALL && x + len / 2 < X - BALL) walls.push(H(K, x - len / 2, x + len / 2, z)); }
    else for (const x of [-0.5, 0.18, 0.72].map((f) => (f - (r % 4 === 1 ? 0 : 0.25)) * X)) walls.push(V(K, x, z - len / 3, z + len / 3)); }
  return [K.BL, K.fTR, walls.filter((q) => Math.hypot(q[1] - K.fTR[0] < 0 ? K.fTR[0] - q[1] : 0, q[2] - K.fTR[1] > 0 ? q[2] - K.fTR[1] : 0) > K.FIN + K.HR + 1), []]; }
// Blocks standing free on the floor, given in shares of the half box (x -1..1, z -1..1): more than one way through.
const blocks = (K, list) => list.map(([x0, x1, z0, z1]) => [x0 * K.X, x1 * K.X, z0 * K.Z, z1 * K.Z]);

// [title, board(K) -> [start, end, walls, holes], holes from the visit map: { wide, hot } or nothing]
export const B = [
  ['Straight, padded', (K) => [K.BC, K.fC, [], []]], /* robert Dec 30: run 1's first board again, with an impact bag on each side wall beside the finish */
  ['Not the corner', (K) => [[0, K.cz], [8, over(K, K.row(3))], [K.Rw(far(K), K.row(3))], []]],
  ['Two wrong corners', (K) => [[0, K.cz], [0, over(K, K.row(3.4))], [K.Rw(far(K), K.row(3.4))], [[K.hx, -K.hzN], [K.hx, K.row(3.4) + K.T / 2 + K.G + K.HR + 0.1]]]], /* robert Dec 31: 'a bit non sense. position of hole 2 is mediocre' (it was in the top left). Both wrong corners are now on the shelf's side: the pocket under it, where a ball sent up the right dead-ends, and the corner over it, past the finish */
  ['Zig and zag', (K) => [K.BR, K.fC, [K.Rw(far(K), K.row(6.3)), K.L(far(K), K.row(4.6))], [[K.side, K.row(2.1)]]]], /* straight above the gap: a ball sent up the right side without bending falls in */
  ['Zig, zag and a trap', (K) => [K.BR, K.fC, [K.Rw(far(K), K.row(6.3)), K.L(far(K), K.row(4.6))], [[K.side, K.row(2.1)], [2, K.row(3.6)]]]],
  ['The long U', (K) => [K.TL, K.fTR, [K.V(0, -K.Z, 22)], [[-K.hx, K.hz - 14], [K.hx, K.hz - 14]]]],
  ['Three shelves', (K) => [K.BL, K.fTL, [K.L(K.W - 2.1 * K.BALL, K.row(6)), K.Rw(K.W - 2.1 * K.BALL, K.row(4.3)), K.L(K.W - 2.1 * K.BALL, K.row(2.6))], [[K.hx, K.row(5.15)], [-K.hx, K.row(3.45)]]]],
  ['First spiral', (K) => spiral(K, 1.85 * K.BALL, 3), { wide: 2 }], /* robert: 7 and 8 were twins. The spiral shows the box growing round the ball */
  ['Pool', (K) => [K.BL, K.fTR, [], [[-K.side + 4, K.row(3)], [0, K.row(4)], [K.side - 4, K.row(5.2)], [0, K.row(2)], [-K.side + 9, K.row(5.6)], [K.side - 5, K.row(2.7)], [K.hx, K.row(3.95)]]]], /* robert Dec 31: 'can be solved rolling on the right side. add a hole': the seventh sits on the right wall */ /* robert: too easy. Two more holes, on the two banked lines that were left */
  ['Three lanes', (K) => [K.BL, K.fTR, [K.V(-K.X / 3, -30, K.Z), K.V(K.X / 3, -K.Z, 30)], [[0, -K.hzN], [K.hx, K.hz]]]],
  ['Three lanes back', (K) => [K.BR, K.fTL, [K.V(K.X / 3, -30, K.Z), K.V(-K.X / 3, -K.Z, 30)], [[0, -K.hzN], [-K.hx, K.hz], [-3, -12], [3, 14]]]],
  ['Four rooms', (K) => { const d = 2.6 * K.BALL, T = K.T; return [K.BL, [T / 2 + K.FIN + K.HR + 1, K.fzB], [V(K, 0, -K.Z + d, K.Z), H(K, -K.X, -T / 2 - d, 0), H(K, T / 2, K.X - d, 0)], []]; }, { wide: 3, hot: 0.8 }],
  ['Spiral', (K) => spiral(K, 2.4 * K.BALL, 4), { wide: 3, hot: 0.75 }], /* lanes of 2.4 balls: room for a hole on the outside of a bend */
  ['Five doors', (K) => { const d = 2.6 * K.BALL, x = K.X - d / 2; return [K.BL, K.fTL, doors(K, [32, 14, -2, -14, -30], [x, -x * 0.2, x * 0.7, -x, x * 0.3], d), []]; }, { wide: 5, hot: 0.72 }], /* uneven on purpose: a long run, two quick doors, a long run */
  ['Islands', (K) => [K.BL, K.fTR, blocks(K, [[-1, -0.3, 0.42, 0.56], [0.1, 0.42, 0.14, 0.78], [0.62, 1, -0.08, 0.06], [-0.56, -0.2, -0.42, 0.12], [-0.02, 0.56, -0.58, -0.44], [-1, -0.44, -0.8, -0.68]]), []], { wide: 6, hot: 0.6 }],
  ['Boxes in boxes', (K) => nest(K, 1.9 * K.BALL, 2, 2.2 * K.BALL), { wide: 6, hot: 0.68 }],
  ['Stairs', (K) => stairs(K, 2.6 * K.BALL, 4), { wide: 2 }],
  ['Tight spiral', (K) => spiral(K, 2.4 * K.BALL, 8), { wide: 5 }],
  ['Six rooms', (K) => { const d = 2.6 * K.BALL, z = K.Z / 3, x = K.X - d / 2; return [K.BL, [K.X / 2, K.fzT], [...post(K, 0, z, K.Z, (z + K.Z) / 2, d), ...post(K, 0, -z, z, 0, d), ...post(K, 0, -K.Z, -z, (-z - K.Z) / 2 + 3, d), ...doors(K, [z], [x], d).map((q) => [Math.max(q[0], 0), q[1], q[2], q[3]]).filter((q) => q[1] > q[0]), H(K, -K.X, 0, z), ...doors(K, [-z], [-x], d).map((q) => [q[0], Math.min(q[1], 0), q[2], q[3]]).filter((q) => q[1] > q[0]), H(K, 0, K.X, -z)], []]; }, { wide: 8, hot: 0.6 }],
  ['Chicane field', (K) => chicanes(K), { wide: 5 }], /* the studio: boxes in boxes four times was the same idea */
  ['Stairs back, with a gap', (K) => mirror(stairs(K, 2.4 * K.BALL, 6, 3)), { wide: 10, hot: 0.6 }],
  ['The busy one', (K) => { const a = K.X / 3, l = 0.5 * (2 * a - K.T); return [K.BL, K.fTR, [K.V(-a, -K.Z + 3.2 * K.BALL, K.Z), K.V(a, -K.Z, K.Z - 3.2 * K.BALL), H(K, -K.X, -K.X + l, 14), H(K, a - K.T / 2 - l, a, -8), H(K, a, a + K.T / 2 + l, 22)], []]; }, { wide: 6, scatter: 30, seed: 8 } /* seed 8: with the header strip closed to holes the board's own seed left half the simulated players unable to finish in ten tries */], /* robert: 'wtf', keep. Three wide lanes sown with holes */
  ['Full speed', (K) => [K.BL, K.fBR, [K.V(0, -K.Z + 9 * K.BALL, K.Z)], []], { wide: 12 }], /* robert: more holes. One wall, two long straights: every hole stands where speed carries the ball */
];
// Holes from where balls go: first the outside of the bot's bends, then the busiest free spots until the simulated first tries fall to `hot`.
// Sow a whole board: free spots on a staggered lattice a ball can thread, the ones nearest the bot's line first, proven five at a time.
function fill(level, ok, n) { const hr = level.end[2], Bd = 2 * level.ball.r, sq = squeeze(), st = 2 * hr + 2.2 * Bd, c = []; let row = 0, put = 0;
  for (let z = -70; z <= 70; z += st / sq * 0.87, row++) for (let x = -32.5 + (row % 2) * st / 2; x <= 32.5; x += st) { if (!free(level, x, z, hr)) continue; let d = 1e9; for (const q of level.line) d = Math.min(d, Math.hypot(q[0] - x, (q[1] - z) * sq)); c.push([r2(x), r2(z), d]); }
  c.sort((a, b) => a[2] - b[2]); for (let i = 0; i < c.length && put < n; i += 5) { const lot = c.slice(i, i + 5).filter((q) => free(level, q[0], q[1], hr)); for (const q of lot) level.holes.push([q[0], q[1], hr]); if (ok()) put += lot.length; else for (const q of lot) level.holes.pop(); }
  return put; }
// Sow a board unevenly (the studio, Dec 30: 'clusters and gaps, no rows or columns'): random free spots within three balls of the line,
// each keeping its own distance from the others (1.2 to 3.2 balls of floor), proven five at a time. The seed is the board's, so it is the same every time.
function scatter(level, ok, n, seed = level.seed) { const hr = level.end[2], Bd = 2 * level.ball.r, sq = squeeze(), c = []; let a = (seed * 2654435761) >>> 0, put = 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 4000 && c.length < 3 * n; i++) { const x = r2((rnd() * 2 - 1) * 32.5), z = r2((rnd() * 2 - 1) * 70.65), room = Math.max(2 * hr + (1.2 + 2 * rnd() * rnd()) * Bd, 2 * hr + holeGap(Bd) + 0.1); if (!free(level, x, z, hr) || c.some((q) => Math.hypot(q[0] - x, (q[1] - z) * sq) < Math.min(room, q[2]))) continue;
    if (level.line.some((q) => Math.hypot(q[0] - x, (q[1] - z) * sq) < 3 * Bd)) c.push([x, z, room]); }
  for (let i = 0; i < c.length && put < n; i += 5) { const lot = c.slice(i, i + 5).filter((q) => free(level, q[0], q[1], hr)); for (const q of lot) level.holes.push([q[0], q[1], hr]); if (ok()) put += lot.length; else for (const q of lot) level.holes.pop(); }
  return put; }
let sown = ''; /* what the last board was sown with, for the log */
const sow = (o) => (level, ok) => { const hr = level.end[2]; let wide = 0;
  for (const [x, z] of wideSpots(level, o.wide || 0)) { level.holes.push([x, z, hr]); if (ok()) wide++; else level.holes.pop(); }
  if (o.fill) wide += fill(level, ok, o.fill); if (o.scatter) wide += scatter(level, ok, o.scatter, o.seed);
  let hot = 0; if (o.hot) { const T = traces(level, 30); if (T) hot = addHot(level, visitMap(T, hr * 0.8), o.hot, () => ok(), { batch: 3, max: o.max ?? 10 }); } const sq = squeeze(), B2 = 2 * level.ball.r, n0 = level.holes.length; level.holes = level.holes.filter((h) => level.line.some((q) => Math.hypot(q[0] - h[0], (q[1] - h[1]) * sq) < 2 * B2 + hr)); if (level.holes.length < n0) ok(); /* a hole more than two balls off the line threatens nobody (review.mjs calls it idle) */
  const kept = []; for (const h of level.holes) if (kept.every((g) => Math.hypot(g[0] - h[0], (g[1] - h[1]) * sq) >= 2 * hr + holeGap(B2) + 0.05)) kept.push(h); const close = level.holes.length - kept.length; if (close) { level.holes = kept; ok(); } /* every sower ends here: no two holes nearer than the kit's hole gap, the earlier one stays (the board's own holes come first) */
  sown = `${wide} wide, ${hot} busy, ${n0 - level.holes.length - close} idle and ${close} too close dropped`; };
const BAGS = (K, e) => { const far = r2(e[0] + K.HR + 2 + 16), near = r2(e[0] + K.HR + 2), top = -70.65; return [[-far, -near, top, r2(top + 8)], [near, far, top, r2(top + 8)]]; }; /* robert Dec 31: 'change position of the bags': on the top wall, one each side of the finish hole (stored measures; they were on the side walls) */
if ((process.argv[1] || '').endsWith('run2.mjs')) B.forEach(([title, make, holes], i) => { const L = i + 1, only = +arg('only', 0); if (only && only !== L) return; const K = kit(ball2(L)), board = make(K);
  if (arg('rules', 0)) { console.log(L, title, rules(K, ...board).join('; ') || 'ok'); return; } const t0 = Date.now(), big = L >= 12;
  const J = prove(K, L, [title, ...board], { id: 'r2-' + String(L).padStart(2, '0'), tall: true, /* robert Dec 30: the walls keep their height as the ball shrinks */ weather: light2(L), sun: sun2(L), ...(L === 1 ? { bags: BAGS(K, board[1]) } : {}), ...(L >= 10 ? { guide: 'none' } : {}) }, { run: 2, n: big ? 30 : 60, tries: big ? 5 : 10, rework: holes ? sow(holes) : null }); if (!J) { console.log(L, title, ': NO CLEAN BOT RUN'); return; }
  J.info.adds = `${K.BALL} mm · ${title}`; save('run-2', L, J); say(L, J); console.log('   holes', J.level.holes.length, sown || '', Math.round((Date.now() - t0) / 1000) + ' s'); });
