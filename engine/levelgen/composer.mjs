// Composed boards (Dec 29, after robert: "the level generator is a little stupid"): a board is a folded lane, and the lane
// is a sequence of named pieces with a point, so the fast line HAS to go through every one of them:
//   clear   open floor to let the ball run
//   slalom  short rails of holes reaching in from alternate sides: weave
//   gates   holes on both sides of a gap in the middle, each gate narrower than the last: squeeze
//   bend    the fold itself; later levels put holes where an overshoot ends (outside) and where a cut ends (apex)
// The author bot proves a clean run; the crowd gives shares and medals; a crude fun score is kept in the info:
// speed range along the bot's run (fast AND slow), kinds of piece, and a real straight.
//   node levelgen/composer.mjs --run 2 [--from 1 --to 23]   -> out/run-2/level-N.json (then runs.mjs crowd / join)
import fs from 'fs';
import { author } from './flow.mjs';
import { checkLevel } from '../levels/check.js';
import { RUNS } from './runs.mjs';
import { traces, visitMap, survival, addHot, dropPointless, puddlesFor, wideSpots } from './visits.mjs';
const W = 65, H = 141.3, X = W / 2, Z = H / 2, r2 = (x) => +x.toFixed(2), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// What a level of run 2 asks for: ball, lanes, how much of the lane carries pieces, how tight they are.
export function ask2(L) { if (L === 23) return { ...ask2(14), ball: 3, fill: 0, rails: false, apex: false, fast: true, hard: 1 }; /* robert Dec 29: the last board is a variant of 14 with the smallest ball: wide lanes, speed, sneaky holes */
  const u = (L - 1) / 22, ball = r2(18 * Math.pow(3 / 18, u)), along = Math.floor((W + 1) / (4.3 * ball + 1)), flat = along < 2 || (ball <= 7.2 && L % 2 === 1), lanes = Math.max(1, flat ? Math.floor((H + 1) / (4.8 * ball + 1)) : along); /* a ball too big for two lanes along the box gets lanes across it */ /* the ball starts at run 1's 18 mm; flat: the lanes run across the box (more bends, shorter straights); every other level, for a change of shape */
  return { ball, lanes, flat, fill: L === 22 ? 0.95 : 0.25 + 0.65 * u, gap: 2.7 - 0.8 * u, reach: 0.52 + 0.1 * u, pitch: 4.2 - 1.2 * u, rails: L >= 8, apex: L >= 14, cross: L >= 18, hard: u }; } /* 22 is the busy one; from 18 short walls also stand across the lanes */
// What the visit map is asked for: the share of simulated first tries that should survive the holes, and the share of the line under water.
export const NAMES2 = { 12: 'Split', 13: 'Ladder', 14: 'The U', 15: 'Ladder with teeth', 16: 'Hook', 17: 'Five rungs', 18: 'Crossroads', 19: 'Rungs and gaps', 20: 'Thicket', 21: 'Six rungs', 22: 'The busy one', 23: 'Full speed' };
export const more2 = (L) => L === 22 ? 14 : Math.round(2 + 8 * (L - 10) / 13), /* holes added at the hottest free spots: the dial for difficulty (the simulated survival is not calibrated on real hands yet) */ wet2 = (L) => L < 4 ? 0 : 0.06 + 0.27 * (L - 4) / 19;

// Build one board. q: the ask; ease: 0 as asked, each step widens every gap (used when the bot finds no clean run).
export function compose(q, seed, ease = 0) { const W = q.flat ? 141.3 : 65, H = q.flat ? 65 : 141.3, X = W / 2, Z = H / 2; const rnd = rng(seed * 7919 + 13), d = q.ball, R = d / 2, hr = 0.53 * d, t = Math.max(0.8, 2 * d / 11.2), n = q.lanes, w = (W - (n - 1) * t) / n, clr = Math.max(1.5, 0.3 * d);
  const gap = (q.gap + 0.25 * ease) * d, pitch = (q.pitch + 0.3 * ease) * d, mouth = Math.max(w, 3.2 * d), walls = [], holes = [], pieces = [];
  const cxOf = (i) => -X + i * (w + t) + w / 2, up = (i) => i % 2 === 0; // lane i runs up the screen (z falling) when even: the ball starts at the bottom
  for (let i = 0; i < n - 1; i++) { const x = -X + (i + 1) * w + i * t; walls.push(up(i) ? [x, x + t, -Z + mouth, Z] : [x, x + t, -Z, Z - mouth]); } // the fold is open at the far end of lane i
  const put = (x, z) => { if (holes.some((h) => Math.hypot(h[0] - x, h[1] - z) < 2 * hr + Math.min(1.5, 0.4 * d))) return; holes.push([r2(x), r2(z), r2(hr)]); }; /* never two holes into each other (robert on level 15: 'a hole with a bug') */
  // a rail of holes from one side of lane i at height z, reaching `reach` of the lane width; side -1 left, +1 right
  const rail = (i, z, side, reach) => { const c = cxOf(i), edge = c + side * (w / 2), k = Math.max(1, Math.floor((reach - clr - hr + 0.45 * d) / (2 * hr + 0.45 * d) + 0.5)); for (let j = 0; j < k; j++) put(edge - side * (clr + hr + j * (2 * hr + 0.45 * d)), z); return k; };
  for (let i = 0; i < n; i++) { const dirZ = up(i) ? -1 : 1, z0 = up(i) ? Z : -Z, len = H, a = (i === 0 ? 3.5 * d : mouth + 1.2 * d), b = len - (mouth + 1.2 * d) - (i === n - 1 ? 2.5 * d : 0), room = b - a; // along the lane, from its entry end
    const seg = Math.max(1, Math.floor(room / (pitch * 2.1))), segLen = room / seg, jit = () => (rnd() - 0.5) * 0.3 * pitch, at = (sgi, f) => z0 + dirZ * (a + (sgi + f) * segLen) + jit();
    for (let sgi = 0; sgi < seg; sgi++) { const first = i === 0 && sgi === 0, last = i === n - 1 && sgi === seg - 1; let kind = 'clear'; const roll = rnd();
      if (last && q.fill > 0.3) kind = 'gates'; else if (!first && roll < q.fill) kind = pieces.length && pieces[pieces.length - 1].kind === 'slalom' ? (rnd() < 0.7 ? 'gates' : 'slalom') : (rnd() < 0.7 ? 'slalom' : 'gates');
      if (n === 1 && !first && q.fill > 0.26 && kind === 'clear' && sgi % 2 === 1) kind = roll < 0.5 ? 'slalom' : 'gates';
      if (q.cross && kind !== 'clear' && !last && rnd() < 0.35) kind = 'chicane';
      const rows = Math.max(1, Math.min(4, Math.floor(segLen / pitch))); let made = 0;
      if (kind === 'chicane') { let side = rnd() < 0.5 ? -1 : 1; const len = Math.min(0.55 * w, w - gap), m = Math.min(2, rows); for (let k = 0; k < m; k++) { const z = at(sgi, (k + 0.5) / m), x0 = side < 0 ? cxOf(i) - w / 2 : cxOf(i) + w / 2 - len; walls.push([x0, x0 + len, z - t / 2, z + t / 2]); side = -side; made++; } } /* short walls across the lane from alternate sides: walls in two directions (robert, levels 18 to 23) */
      if (kind === 'slalom') { let side = rnd() < 0.5 ? -1 : 1; for (let k = 0; k < rows; k++) { made += rail(i, at(sgi, (k + 0.5) / rows), side, Math.min(w - gap, (q.reach - 0.12 + 0.24 * rnd()) * w)); side = -side; } }
      if (kind === 'gates') { const off = (rnd() - 0.5) * 0.3 * w; for (let k = 0; k < Math.min(3, rows); k++) { const g = gap * (1 - 0.1 * k), z = at(sgi, (k + 0.5) / Math.min(3, rows)), c = cxOf(i) + off * (k % 2 ? -1 : 1), l = c - g / 2 - (cxOf(i) - w / 2), r = cxOf(i) + w / 2 - (c + g / 2); made += rail(i, z, -1, l) + rail(i, z, 1, r); } }
      pieces.push({ kind, lane: i, holes: made }); }
    if (i < n - 1 && q.rails) { const zEnd = up(i) ? -Z : Z, zi = zEnd - dirZ * (clr + hr); put(cxOf(i) - (w / 2 - clr - hr), zi); pieces.push({ kind: 'bend', lane: i, holes: 1 }); // where an overshoot ends
      if (q.apex) { const x = -X + (i + 1) * w + i * t + t / 2, zt = (up(i) ? -Z + mouth : Z - mouth) + dirZ * (clr + hr); put(x, zt); } } } // just past the wall tip: the cut bend
  const sx = cxOf(0), sz = Z - 1.6 * d, last = n - 1, ex = cxOf(last), ez = (up(last) ? -Z : Z) - (up(last) ? -1 : 1) * 1.5 * d;
  for (let k = holes.length - 1; k >= 0; k--) { const h = holes[k]; if (Math.hypot(h[0] - ex, h[1] - ez) < 2 * hr + 4.5 || walls.some((w) => Math.hypot(h[0] - Math.max(w[0], Math.min(w[1], h[0])), h[1] - Math.max(w[2], Math.min(w[3], h[1]))) < hr + clr - 0.05)) holes.splice(k, 1); } /* no hole in the finish ring or against a wall */
  if (q.flat) { const P = ([x, z]) => [r2(z), r2(-x)]; return { id: 'c', name: 'c', floor: 'birch', weather: 'dawn', ball: { r: r2(R) }, start: P([sx, sz]), end: [...P([ex, ez]), r2(hr)], walls: walls.map(([x0, x1, z0, z1]) => [z0, z1, -x1, -x0].map(r2)), holes: holes.map((h) => [...P(h), h[2]]), seed, turns: n - 1, play: { road: r2(w - d), gold: r2(gap - d), gate: r2(gap * 0.8 - d) }, _pieces: pieces }; }
  return { id: 'c', name: 'c', floor: 'birch', weather: 'dawn', ball: { r: r2(R) }, start: [r2(sx), r2(sz)], end: [r2(ex), r2(ez), r2(hr)], walls: walls.map((x) => x.map(r2)), holes, seed, turns: n - 1, play: { road: r2(w - d), gold: r2(gap - d), gate: r2(gap * 0.8 - d) }, _pieces: pieces }; }

// The crude fun score of a proven run, 0 to 10: speed range (a board that is one pace is flat), a real straight, kinds of piece.
export function fun(A, pieces) { const v = Array.from(A.pr.v).filter((x) => x > 1).sort((a, b) => a - b), p = (s) => v[Math.min(v.length - 1, Math.floor(s * v.length))], range = p(0.9) / Math.max(1, p(0.2)), fastShare = v.filter((x) => x > 0.75 * p(0.98)).length / v.length;
  const kinds = new Set(pieces.filter((q) => q.holes || q.kind === 'clear').map((q) => q.kind)).size, score = 10 * (0.45 * Math.min(1, (range - 1) / 1.5) + 0.25 * Math.min(1, fastShare / 0.25) + 0.3 * Math.min(1, (kinds - 1) / 3));
  return { score: r2(score), range: r2(range), fastShare: r2(fastShare), kinds }; }

function make(r, L) { const R = RUNS[r], q = ask2(L), t0 = Date.now(); let best = null;
  for (let ease = 0; ease < 5 && !best; ease++) for (const seed of [L * 31 + 1, L * 31 + 2, L * 31 + 3]) { const level = compose(q, seed, ease), pieces = level._pieces; delete level._pieces; level.weather = R.weather || level.weather; /* made under the run's weather */ const A = author(level, { pull: q.ball / 11.2, maxT: 120 }); if (!A.g) continue; const F = fun(A, pieces); if (!best || F.score > best.F.score) best = { level, A, F, pieces, ease, seed }; }
  if (!best) { console.error(`run ${r} L${L}: no clean bot run`); return; } const { level, F, pieces, ease, seed } = best; let A = best.A;
  level.id = `${R.key}-${String(L).padStart(2, '0')}`; level.name = (r === 2 && NAMES2[L]) || `${R.name} ${L}`; level.seed = seed; const line = () => { const g = A.g, st = Math.max(1, Math.round(g.p.length / 400)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([r2(g.p[i][0]), r2(g.p[i][1]), Math.round(A.pr.v[i])]); }; line();
  // holes by where the simulated balls go: drop the ones nobody would cross, add at the hot spots until the board is as hard as asked; then puddles where the bot brakes
  const s = q.ball / 11.2, prove = (lv) => { const a = author(lv, { pull: s, maxT: 120, holes: [3 * s], shorts: [0.3], grips: [0.95, 0.8, 0.65, 0.5] }); if (a.g) A = a; return !!a.g; }, T = traces(level, 30), M = visitMap(T, level.end[2] * 0.8), near = visitMap(T, level.end[2] + q.ball); /* near: a hole a ball passes within its own width of is a threat worth keeping */
  let dropped = 0, added = 0; if (q.fast) { level.holes = []; for (const [x, z] of wideSpots(level, 8)) { level.holes.push([x, z, level.end[2]]); if (prove(level)) added++; else level.holes.pop(); } } /* the fast one: clean straights, holes only where full speed runs wide */
  else { dropped = dropPointless(level, near); added = addHot(level, M, 0.08, prove, { batch: 4, max: more2(L) }); }
  const alive = r2(survival(level, M)); if (dropped || added) { prove(level); line(); }
  level.puddles = puddlesFor(level, wet2(L), { nearHoles: L >= 12, max: L < 10 ? 1 : L < 17 ? 2 : 3 }); while (level.puddles.length && !prove(level)) level.puddles.pop(); if (level.puddles.length) line(); else delete level.puddles;
  const bad = checkLevel(level); if (bad.length) throw new Error(level.id + ': ' + bad.join('; ')); const count = (k) => pieces.filter((p) => p.kind === k && (p.holes || k === 'clear')).length;
  const adds = `${q.ball} mm · ${level.name}`, made = `${count('slalom')} slalom ${count('gates')} gates ${count('clear')} clear`, info = { run: r, level: L, alive, made, act: 1, adds, target: r2(R.time(L)), author: r2(A.t), vTop: Math.round(A.vTop), bends: q.lanes - 1, walls: level.walls.length, holes: level.holes.length, ball: q.ball, grid: q.lanes + (q.flat ? ' rows' : ' lanes'), lane: r2(((q.flat ? H : W) - (q.lanes - 1)) / q.lanes), seed, wantFirst: r2(R.first(L)), fun: F, ease, log: [] };
  fs.mkdirSync(new URL(`./out/run-${r}/`, import.meta.url), { recursive: true }); fs.writeFileSync(new URL(`./out/run-${r}/level-${L}.json`, import.meta.url), JSON.stringify({ level, info }));
  console.error(`run ${r} L${L} ${adds}: bot ${info.author}s top ${info.vTop} holes ${info.holes} dropped ${dropped} added ${added} alive ${alive} puddles ${(level.puddles || []).length} fun ${F.score} (range ${F.range}, fast ${F.fastShare}, kinds ${F.kinds}) ease ${ease} [${((Date.now() - t0) / 1000).toFixed(0)}s]`); }
if (process.argv[1] && process.argv[1].endsWith('composer.mjs')) { const r = +arg('run', 2); for (let L = +arg('from', 1); L <= +arg('to', 23); L++) make(r, L); }
