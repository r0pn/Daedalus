// The growing board (robert Dec 29: level 1 is an empty box, every level adds a turn or a hole). One generator for the
// top-down runs: an open box on a lane grid; a "turn" is one straight wall laid on grid lines that bends the way through,
// a "hole" is one hole placed where the crowd's hands stray. Every step is aimed at a clean-run time and proven by the
// author bot; a quick crowd says the board is still passable. No dead-end corridors: one way through, seen from above.
//   gridFor(ball, ratio)        lane grid for a ball: lanes `ratio` balls wide, near square, filling the box
//   blank(G, seed)              the empty box: start in the bottom row, finish in the top row
//   addTurn(S, target)          one more wall, the one whose run time lands nearest the target (seconds)
//   addHole(S, kind, hit)       one more hole of a kind ('over', 'inside', 'lane', 'gate', 'finish', 'any')
//   fill(S, target)             as many walls as it takes to reach a time (a fresh board at the start of an act)
//   toLevel(S, id, name)        level data (levels/check.js format) with the author line and its speed
import { author, makeBoard } from './flow.mjs';
import { route, routeLength } from '../rules/route.js';
import { lines, session, zOf } from './crowd.mjs';
const W = 65, H = 141.3, r2 = (v) => +v.toFixed(2);
export const rng = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;

export function gridFor(ball, ratio = 2.4, holeK = 0.5625, tMin = 0.8, wall = 0) { const t = wall || Math.max(tMin, 3 * ball / 11.2), // wall: a set wall thickness (big balls: thinner than to scale, to leave floor)
  nx = Math.max(2, Math.floor((W + t) / (ball * ratio + t) + 1e-6)), wx = (W - (nx - 1) * t) / nx, nz = Math.max(3, Math.round((H + t) / (wx + t))), wz = (H - (nz - 1) * t) / nz;
  return { nx, nz, t, wx, wz, r: ball / 2, ball, hole: holeK * ball, s: ball / 11.2 }; }
export function blank(G, seed = 1, o = {}) { const rnd = rng((seed * 2654435761) >>> 0), mid = (G.nx - 1) >> 1, col = () => o.centre ? mid : (rnd() * G.nx) | 0; let a = col(), b = col(); if (!o.centre && G.nx > 2 && a === b) b = (b + 1 + ((rnd() * (G.nx - 1)) | 0)) % G.nx;
  return { G, seed, rnd, v: new Uint8Array((G.nx - 1) * G.nz), h: new Uint8Array(G.nx * (G.nz - 1)), start: [a, G.nz - 1], end: [b, 0], holes: [], turns: 0, log: [], A: null }; }
const cx = (G, i) => -W / 2 + i * (G.wx + G.t) + G.wx / 2, cz = (G, j) => -H / 2 + j * (G.wz + G.t) + G.wz / 2;
const vAt = (S, i, j) => i < 0 || i >= S.G.nx - 1 ? 1 : S.v[j * (S.G.nx - 1) + i];   // wall between (i, j) and (i + 1, j); the box side counts as a wall
const hAt = (S, i, j) => j < 0 || j >= S.G.nz - 1 ? 1 : S.h[j * S.G.nx + i];         // wall between (i, j) and (i, j + 1)
const shut = (S, i, j, d) => d === 0 ? vAt(S, i, j) : d === 1 ? vAt(S, i - 1, j) : d === 2 ? hAt(S, i, j) : hAt(S, i, j - 1); // d: 0 +x, 1 -x, 2 +z, 3 -z
const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1];

// The way through on the lane grid: steps plus half a step per turn. Infinity when the finish is cut off. Also says whether every
// cell can still be reached and whether any cell became a dead-end corridor (three shut sides).
function way(S) { const { nx, nz } = S.G, N = nx * nz, cost = new Float64Array(N * 4).fill(Infinity), from = new Int32Array(N * 4).fill(-1), q = []; const s0 = S.start[1] * nx + S.start[0];
  for (let d = 0; d < 4; d++) { cost[s0 * 4 + d] = 0; q.push([0, s0, d]); }
  while (q.length) { let m = 0; for (let k = 1; k < q.length; k++) if (q[k][0] < q[m][0]) m = k; const [c, u, d] = q.splice(m, 1)[0]; if (c > cost[u * 4 + d]) continue; const i = u % nx, j = (u - i) / nx;
    for (let e = 0; e < 4; e++) { if (shut(S, i, j, e)) continue; const a = i + DX[e], b = j + DZ[e], w = b * nx + a, nc = c + 1 + (e === d ? 0 : 0.5); if (nc < cost[w * 4 + e]) { cost[w * 4 + e] = nc; from[w * 4 + e] = u * 4 + d; q.push([nc, w, e]); } } }
  const best = (u) => Math.min(cost[u * 4], cost[u * 4 + 1], cost[u * 4 + 2], cost[u * 4 + 3]), e0 = S.end[1] * nx + S.end[0]; let all = true, dead = false;
  for (let u = 0; u < N; u++) { if (u !== s0 && best(u) === Infinity) all = false; const i = u % nx, j = (u - i) / nx; let n = 0; for (let d = 0; d < 4; d++) n += shut(S, i, j, d) ? 1 : 0; if (n >= 3 && u !== s0 && u !== e0) dead = true; }
  // cells the way does not use and that lie two steps or more off it: a room the road never enters (robert Dec 28: a board takes the whole screen)
  let deep = 0; if (best(e0) < Infinity) { const dist = new Int16Array(N).fill(-1), bq = []; let st = e0 * 4; for (let d = 1; d < 4; d++) if (cost[e0 * 4 + d] < cost[st]) st = e0 * 4 + d;
    for (let g = 0; st >= 0 && g < 4 * N; g++) { const u = st >> 2; if (dist[u] < 0) { dist[u] = 0; bq.push(u); } st = from[st]; } if (dist[s0] < 0) { dist[s0] = 0; bq.push(s0); }
    for (let h = 0; h < bq.length; h++) { const u = bq[h], i = u % nx, j = (u - i) / nx; for (let e = 0; e < 4; e++) { if (shut(S, i, j, e)) continue; const w = (j + DZ[e]) * nx + i + DX[e]; if (dist[w] < 0) { dist[w] = dist[u] + 1; bq.push(w); } } }
    for (let u = 0; u < N; u++) if (dist[u] < 0 || dist[u] >= 2) deep++; }
  return { cost: best(e0), all, dead, deep }; }

// every straight wall that could be laid: [kind 'v'|'h', line index, from, to] over edges that are all still open
function* wallsToTry(S) { const { nx, nz } = S.G;
  for (let i = 0; i < nx - 1; i++) for (let a = 0; a < nz; a++) for (let b = a; b < nz; b++) { if (S.v[b * (nx - 1) + i]) break; yield ['v', i, a, b]; }
  for (let j = 0; j < nz - 1; j++) for (let a = 0; a < nx; a++) for (let b = a; b < nx; b++) { if (S.h[j * nx + b]) break; yield ['h', j, a, b]; } }
const lay = (S, [k, l, a, b], on) => { const nx = S.G.nx; for (let q = a; q <= b; q++) if (k === 'v') S.v[q * (nx - 1) + l] = on; else S.h[l * nx + q] = on; };
// does a wall touch the box side or another wall at one of its ends (a wall standing free in the middle is allowed but less liked)
function tied(S, [k, l, a, b]) { const { nx, nz } = S.G; if (k === 'v') return a === 0 || b === nz - 1 || hAt(S, l, a - 1) || hAt(S, l + 1, a - 1) || hAt(S, l, b) || hAt(S, l + 1, b) || vAt(S, l, a - 1) || vAt(S, l, b + 1);
  return a === 0 || b === nx - 1 || vAt(S, a - 1, l) || vAt(S, a - 1, l + 1) || vAt(S, b, l) || vAt(S, b, l + 1) || hAt(S, a - 1, l) || hAt(S, b + 1, l); }

// Every wall that could be laid now, with the run time it should give. Checked on the lane grid (finish reachable, every cell
// reachable, no dead-end corridor), then measured on the engine's own road (rules/route.js): the real way round, not lane steps.
const roadLen = (S) => { const p = route(makeBoard(toLevel({ ...S, A: null }))); return p ? routeLength(p) : Infinity; };
const gap = (G) => Math.max(1.5, 0.3 * G.ball); // clear floor between a hole's rim and any wall: the rim's rounded edge and ring must never touch a wall (robert Dec 29: walls never cross holes)
const onHole = (S) => { const need = S.G.hole + gap(S.G); for (const w of wallRects(S)) for (const h of S.holes) if (Math.hypot(h[0] - Math.max(w[0], Math.min(w[1], h[0])), h[1] - Math.max(w[2], Math.min(w[3], h[1]))) < need) return true; return false; }; // a wall is never laid over a hole
// how lopsided the walls are: + when most run across the box, - when most run along it (a board of only cross walls is a plain zigzag)
const lean = (S) => { let v = 0, h = 0; for (const x of S.v) v += x; for (const x of S.h) h += x; return (h - v) / Math.max(4, h + v); };
function rank(S, target, gain = 0.6) { const base = way(S), len0 = roadLen(S), kg = S.A.t / Math.max(1, base.cost); let pool = [];
  for (const c of wallsToTry(S)) { lay(S, c, 1); const w = way(S), hit = S.holes.length && onHole(S); lay(S, c, 0); if (w.cost === Infinity || !w.all || w.dead || hit) continue; pool.push({ c, gc: w.cost, idle: Math.max(0, w.deep - base.deep) }); }
  if (pool.length > 400) { const key = (q) => 0.3 * q.idle + (q.gc > base.cost + 0.4 ? Math.abs(kg * q.gc - target) / target : 10 - (q.c[3] - q.c[2]) / 100); pool.sort((a, b) => key(a) - key(b)); pool = pool.slice(0, 120); } // big boards: only the likeliest are measured (walls that lengthen the lane-grid way, then the longest)
  const out = []; for (const q of pool) { lay(S, q.c, 1); const len = roadLen(S); lay(S, q.c, 0); if (len === Infinity || len < len0 + gain * Math.min(S.G.wx, S.G.wz)) continue; out.push({ c: q.c, idle: q.idle, est: S.turns >= 3 ? S.A.t * len / len0 : Math.max(S.A.t * len / len0, len / (145 * S.G.s)) }); } // a walled road rolls at about 145 mm/s for the standard ball (an empty box is quicker: its time says little about the next wall)
  return out; }

export function wallRects(S) { const { nx, nz, wx, wz, t } = S.G, out = [];
  for (let i = 0; i < nx - 1; i++) { let run = null; for (let j = 0; j <= nz; j++) { const on = j < nz && S.v[j * (nx - 1) + i];
    if (on) { const z0 = -H / 2 + j * (wz + t); run = run ? [run[0], z0 + wz] : [z0, z0 + wz]; } else if (run) { const x0 = -W / 2 + i * (wx + t) + wx; out.push([x0, x0 + t, Math.max(-H / 2, run[0] - t), Math.min(H / 2, run[1] + t)]); run = null; } } }
  for (let j = 0; j < nz - 1; j++) { let run = null; for (let i = 0; i <= nx; i++) { const on = i < nx && S.h[j * nx + i];
    if (on) { const x0 = -W / 2 + i * (wx + t); run = run ? [run[0], x0 + wx] : [x0, x0 + wx]; } else if (run) { const z0 = -H / 2 + j * (wz + t) + wz; out.push([Math.max(-W / 2, run[0] - t), Math.min(W / 2, run[1] + t), z0, z0 + t]); run = null; } } }
  return out.map((w) => w.map(r2)); }

export function toLevel(S, id = 'grow', name = 'Board') { const G = S.G, L = { id, name, floor: 'birch', weather: 'dawn', ball: { r: r2(G.r) }, start: [r2(cx(G, S.start[0])), r2(cz(G, S.start[1]))], end: [r2(cx(G, S.end[0])), r2(cz(G, S.end[1])), r2(G.hole)],
    walls: wallRects(S), holes: S.holes.map((h) => [r2(h[0]), r2(h[1]), r2(G.hole)]), seed: S.seed, turns: S.turns, play: { road: r2(Math.max(G.wx, G.wz) - 2 * G.r), gold: r2(Math.min(G.wx, G.wz) - 2 * G.r), gate: r2(Math.min(G.wx, G.wz) - 2 * G.r) } };
  if (S.A && S.A.g) { const g = S.A.g, pr = S.A.pr, step = Math.max(1, Math.round(g.p.length / 400)); L.line = []; for (let i = 0; i < g.p.length; i += step) L.line.push([r2(g.p[i][0]), r2(g.p[i][1]), Math.round(pr.v[i])]); const e = g.p.length - 1; L.line.push([r2(g.p[e][0]), r2(g.p[e][1]), Math.round(pr.v[e])]); }
  return L; }

// the author run of the board as it stands (null if the bot finds no run that touches nothing)
export function prove(S, fast = S.A && S.A.t > 6) { const L = toLevel({ ...S, A: null }), s = S.G.s, a = author(L, fast ? { pull: s, maxT: 120, holes: [3 * s], shorts: [0.3], grips: [0.95, 0.8, 0.65, 0.5] } : { pull: s, maxT: 120 }); return a.g ? a : null; } // long boards: one line shape, fewer paces (the proof costs with the length)
export const bends = (A) => { let s = 0; const g = A.g; for (let i = 1; i < g.p.length; i++) s += Math.abs(g.k[i]) * (g.s[i] - g.s[i - 1]); return Math.round(s / (Math.PI / 2)); };

// One more wall. Candidates are ranked on the lane grid (cheap), then the best few are proven by the author bot.
// target: seconds the clean run should take after the wall; S.A must hold the present author run.
export function addTurn(S, target, o = {}) { let R0 = rank(S, target); if (!R0.length) R0 = rank(S, target, 0.25); /* nothing lengthens the road by half a lane: take a smaller bend */ const cands = R0.map(({ c, est, idle }) => ({ c, est, score: 0.3 * idle + Math.abs(est - target) / target + (tied(S, c) ? 0 : 0.15) + 0.02 * (c[3] - c[2] + 1) + 0.08 * S.rnd() + 0.3 * lean(S) * (c[0] === 'h' ? 1 : -1) }));
  cands.sort((a, b) => a.score - b.score); let best = null; const want = o.want;
  const few = o.tries ?? (S.A.t > 8 ? 3 : 5); let n = 0; for (const cd of cands.slice(0, 2 * few + 2)) { if (n++ >= few && !(best && want != null && Math.abs(best.q.f1 - want) > 0.15)) break; /* a wall that costs far more players than asked: look further down the list */ lay(S, cd.c, 1); const A = prove(S); if (A && A.t > S.A.t * 1.02) { let err = Math.abs(A.t - target) / target, q = null; if (want != null) { const keep = S.A; S.A = A; q = quick(S); S.A = keep; err += 1.5 * Math.abs(q.f1 - want); } if (!best || err < best.err) best = { c: cd.c, A, err, q }; } lay(S, cd.c, 0); if (best && best.err < (S.A.t > 8 ? 0.2 : 0.12)) break; }
  if (!best || (best.q && best.q.f1 < want - 0.2)) return false; /* no wall keeps enough players in: the caller adds a hole instead */ lay(S, best.c, 1); S.A = best.A; S.turns++; if (best.q) S.f1 = best.q.f1; else S.f1 = null; S.log.push({ add: 'turn', wall: best.c, t: r2(best.A.t), target: r2(target), f1: best.q && best.q.f1 }); return true; }

// A fresh board for the start of an act: walls until the clean run reaches the target. Fewest walls first (the biggest step that
// does not overshoot), ranked on the grid, proven by the bot every few walls.
export function fill(S, target, o = {}) { if (!S.A) S.A = prove(S); if (!S.A) return false; let guard = 0, stuck = 0;
  const from = S.turns, most = o.max ?? 1e9; // o.max: at most this many walls (a big ball's fresh board stays light)
  while (S.A.t < target * 0.93 && guard++ < 60 && stuck < 3 && S.turns - from < most) { const batch = []; let len0 = roadLen(S), est = S.A.t; const t0 = S.A.t;
    while (est < target * 0.95 && batch.length < Math.min(most - (S.turns - from), o.batch ?? (est < 6 ? 1 : 6))) { let pick = null; const keep = S.A; S.A = { ...keep, t: est };
      let pool = rank(S, target); if (!pool.length) pool = rank(S, target, 0.25); // nothing left that lengthens the road by most of a lane: take smaller gains
      for (const { c, est: e, idle } of pool) { const over = e > target * 1.08, sc = 0.3 * idle + (over ? 2 + (e - target) / target : (target - e) / target) + (tied(S, c) ? 0 : 0.2) + 0.1 * S.rnd() + 0.3 * lean(S) * (c[0] === 'h' ? 1 : -1); if (!pick || sc < pick.sc) pick = { c, sc, est: e }; }
      S.A = keep; if (!pick) break; lay(S, pick.c, 1); batch.push(pick.c); est = pick.est; }
    if (!batch.length) break; let A = prove(S); while (!A && batch.length) { lay(S, batch.pop(), 0); A = batch.length ? prove(S) : null; } // a wall the bot cannot pass clean comes back out
    if (!A || !batch.length) { stuck++; continue; } if (A.t < t0 * 1.01) stuck++; S.A = A; S.turns += batch.length; for (const c of batch) S.log.push({ add: 'fill', wall: c, t: r2(A.t) }); S.f1 = null; }
  return true; }

// What the hands do on the board as it stands: first tries of a small crowd, as traces (where their balls went).
function traces(S, n = 20) { const L = toLevel(S), LN = lines(L)[0], out = []; if (!LN) return out; for (let i = 0; i < n; i++) { const p = session(L, LN, zOf((i + 0.5) / n), 500 + i, { tries: 1, trace: true, maxT: S.A.t * 5 + 8 }); out.push(p.first.trace); } return out; }
// A small crowd on the board as it stands: the share that finishes on the first try (f1) and within three tries (f3).
export function quick(S, n = 40, tries = 3) { const L = toLevel(S), LN = lines(L)[0]; if (!LN) return { f1: 0, f3: 0 }; let a = 0, b = 0; for (let i = 0; i < n; i++) { const p = session(L, LN, zOf((i + 0.5) / n), 900 + i, { tries, maxT: S.A.t * 5 + 8 }); if (p.firstWin === 1) a++; if (p.firstWin) b++; } return { f1: a / n, f3: b / n }; }

// One more hole. Candidates on a fine grid; each is given what it is (its place relative to the author line) and how often the
// hands' balls would have rolled over it. kind picks the family, hit the share of first tries it should catch; the bot must still
// have a clean run and at least `pass` of the quick crowd must finish within three tries.
function holeCands(S, kind, hit, o = {}) {
  const G = S.G, R = G.r, rh = G.hole, s = G.s, L = toLevel(S), B = makeBoard(L), g = S.A.g, T = traces(S, o.n ?? 20), step = Math.max(1.5, rh * 0.6), cands = [];
  const sx = cx(G, S.start[0]), sz = cz(G, S.start[1]), ex = cx(G, S.end[0]), ez = cz(G, S.end[1]), lane = Math.min(G.wx, G.wz);
  for (let x = -W / 2 + rh + 1; x <= W / 2 - rh - 1; x += step) for (let z = -H / 2 + rh + 1; z <= H / 2 - rh - 1; z += step) {
    let dw = 1e9; for (const w of B.walls) dw = Math.min(dw, Math.hypot(x - Math.max(w.x0, Math.min(w.x1, x)), z - Math.max(w.z0, Math.min(w.z1, z)))); if (dw < rh + gap(G)) continue; // the whole hole on open floor, clear of every wall
    if (Math.hypot(x - sx, z - sz) < rh + 2.6 * R || Math.hypot(x - ex, z - ez) < 2 * rh + 2 * R + 2 * s) continue;
    let near = 1e9; for (const h of S.holes) near = Math.min(near, Math.hypot(x - h[0], z - h[1])); if (near < 2 * rh + 2 * R + 3 * s && near < 1e8 && !(kind === 'gate' && near >= 2 * rh + 2 * R + 2.5 * s)) continue; // a ball can pass between two holes
    let d = 1e9, at = 0; for (let i = 0; i < g.p.length; i++) { const q = Math.hypot(x - g.p[i][0], z - g.p[i][1]); if (q < d) { d = q; at = i; } } const clear = d - rh; // room between the author line and the rim
    if (clear > 1.2 * lane) continue; // nobody goes there: a hole nobody meets is furniture
    let n = 0; for (const tr of T) { for (const p of tr) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < (rh * 0.9) ** 2) { n++; break; } } const got = n / Math.max(1, T.length);
    const kq = Math.abs(g.k[at]) * lane, side = (x - g.p[at][0]) * -g.tz[at] + (z - g.p[at][1]) * g.tx[at], inside = side * g.k[at] > 0, bend = kq > 0.35, free = dw - rh; // free: floor between rim and nearest wall
    let is = 'any'; if (clear < 0.5 * s) is = free >= 2 * R + 3 * s ? 'lane' : 'block'; else if (bend && inside) is = 'inside'; else if (bend) is = 'over'; else if (Math.hypot(x - ex, z - ez) < 2.2 * lane) is = 'finish'; else is = 'side';
    if (is === 'block') continue; if (near < 2 * rh + 2 * R + 6 * s && near < 1e8) is = kind === 'gate' ? 'gate' : is; if (kind === 'finish' && Math.hypot(x - ex, z - ez) < 2.2 * lane) is = 'finish';
    const fam = kind === 'any' || is === kind ? 0 : 1; cands.push({ x, z, is, got, clear, score: fam * 10 + Math.abs(got - hit) * 3 + (is === 'lane' ? 0 : Math.max(0, clear - 4 * s) / lane) + 0.05 * S.rnd() }); }
  return cands; }
// Many holes at once (run 2: holes multiply as the ball shrinks). Batches of holes where the simulated hands' balls actually go
// (in the lanes with room to pass, outside bends, pairs to thread), each batch proven by the bot; a batch the bot or the crowd
// cannot live with is halved. o.pass: the share of a small crowd that must still finish within three tries.
export function addHoles(S, k, o = {}) { const G = S.G, need = 2 * G.hole + 2 * G.r + 3 * G.s, pass = o.pass ?? 0.25, f1min = o.f1min ?? 0, ban = []; let added = 0, fails = 0;
  while (added < k && fails < 8) { const C = holeCands(S, 'any', 0.3, o).filter((c) => (c.is !== 'side' || c.got > 0.02) && ban.every((b) => Math.hypot(b.x - c.x, b.z - c.z) > G.hole)); C.sort((a, b) => (b.got + 0.4 * (b.is === 'lane' || b.is === 'over') + 0.2 * S.rnd()) - (a.got + 0.4 * (a.is === 'lane' || a.is === 'over') + 0.2 * S.rnd()));
    const batch = [], want = Math.min(k - added, o.batch ?? 6); for (const c of C) { if (batch.length >= want) break; if (batch.every((b) => Math.hypot(b.x - c.x, b.z - c.z) >= need)) batch.push(c); }
    if (!batch.length) break; const keep = S.A; let n = batch.length, ok = false;
    while (n > 0 && !ok) { for (let q = 0; q < n; q++) S.holes.push([batch[q].x, batch[q].z]); const A = prove(S); if (A && A.t < keep.t * 1.5 + 1) { S.A = A; const q = quick(S, 24); if (q.f3 >= pass && q.f1 >= f1min) ok = true; } if (!ok) { S.A = keep; S.holes.length -= n; n = n >> 1; } }
    if (!ok) { fails++; ban.push(batch[0]); continue; } added += n; /* the spot that broke the batch is not tried again */ S.f1 = null; S.log.push({ add: 'holes', n, t: r2(S.A.t) }); }
  return added; }
export function addHole(S, kind = 'any', want = 0.8, o = {}) { if (S.f1 == null) S.f1 = quick(S).f1; const hit = Math.max(0.03, S.f1 - want); // want: the share of players who should still finish first try after this hole; hit: what the hole has to catch
  const cands = holeCands(S, kind, hit, o);
  cands.sort((a, b) => a.score - b.score); const pass = o.pass ?? 0.5, K = o.tries ?? (S.A.t > 8 ? 3 : 6), keep = S.A; let tried = 0, best = null;
  for (const c of cands) { if (tried >= K) break; S.holes.push([c.x, c.z]); const A = prove(S); if (A && A.t < keep.t * 1.6 + 1) { tried++; S.A = A; const q = quick(S), err = Math.abs(q.f1 - want) + (q.f3 < pass ? 1 : 0) + (kind !== 'any' && c.is !== kind ? 0.1 : 0); if (!best || err < best.err) best = { c, A, q, err }; S.A = keep; } S.holes.pop(); if (best && best.err < 0.05) break; }
  if (!best) return false; S.holes.push([best.c.x, best.c.z]); S.A = best.A; S.f1 = best.q.f1; S.log.push({ add: 'hole', kind: best.c.is, asked: kind, would: r2(best.c.got), t: r2(best.A.t), f1: best.q.f1, f3: best.q.f3, want: r2(want) }); return true; }
