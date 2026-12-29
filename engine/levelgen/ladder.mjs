// The ladder (robert Dec 28): K levels from a big ball to a small one. Every board is one road that covers the whole box (no
// dead-end branches: the player sees the maze from above), lanes a fixed number of balls wide, level 1 has only the finish hole
// and each level adds one hole (run-off pockets first, then outer-corner holes), every board proven by the author bot.
//   node levelgen/ladder.mjs --levels 23 --from 1 --to 23 [--ratio 2.4] [--name set-b]   (writes out/<name>/level-N.json)
//   node levelgen/ladder.mjs --levels 23 --join --name set-b                               (writes out/<name>.json / .js / -report.json)
import fs from 'fs'; import { makeRoad, levelFrom } from './road.mjs'; import { author, cleanPace } from './flow.mjs'; import { checkLevel } from '../levels/check.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, K = +arg('levels', 23), R = +arg('ratio', 2.4), NAME = arg('name', 'set-b'), NX0 = +arg('nx0', 2), NX1 = +arg('nx1', 8);
const W = 65, H = 141.3, out = new URL(`./out/${NAME}/`, import.meta.url), f2 = (x) => +x.toFixed(2), log = (...a) => console.error(...a);
// Cells grow evenly from C0 to C1 (run time follows the cell count: about 0.27 s a cell), lanes stay near square, the ball is the
// narrower lane divided by R. So every level has its own size: a slightly smaller ball and a slightly longer road than the one before.
const C0 = +arg('c0', 12), C1 = +arg('c1', 150); // measured Dec 28 with the engine's pull rule: about 0.22 s of clean run per cell, so 12 cells = 3 s and 150 cells = 33 s
const memo = new Map();
export function gridK(k) { if (memo.has(k)) return memo.get(k); const prev = k > 1 ? gridK(k - 1) : null, C = C0 * Math.pow(C1 / C0, (k - 1) / Math.max(1, K - 1)), nx = Math.max(2, Math.round(Math.sqrt(C * W / H))); let nz = Math.max(3, Math.round(C / nx));
  if (prev) while (nx * nz <= prev.nx * prev.nz) nz++; // every level is a bigger maze than the one before: no two levels share a grid
  let ball = 10, t = 3, lx = 0, lz = 0; for (let i = 0; i < 30; i++) { t = Math.max(0.6, 3 * ball / 11.2); lx = (W + t) / nx - t; lz = (H + t) / nz - t; ball = Math.min(lx, lz) / R; }
  if (prev) ball = Math.min(ball, prev.ball); // the ball never grows back from one level to the next (a new column of lanes would allow it)
  const G = { nx, nz, t: f2(t), r: f2(ball / 2), hole: f2(6.3 * ball / 11.2), s: ball / 11.2, lane: Math.min(lx, lz), ball, launch: nx <= 2 ? 2 : 3 }; memo.set(k, G); return G; }
const sigOf = (road) => road.grid.nx + 'x' + road.grid.nz + ':' + road.path.map((c) => c.join('.')).join(' ');
function shapeOf(road) { const tA = road.tAt; let long = 0, hair = 0, prev = 0; for (let i = 0; i <= tA.length; i++) { const run = (i < tA.length ? tA[i] : road.path.length - 1) - prev; if (run >= 3) long++; if (run === 1 && i > 0 && i < tA.length) hair++; prev = i < tA.length ? tA[i] : prev; }
  let h = 0, v = 0, rl = 1; const p = road.path; for (let i = 2; i <= p.length; i++) { const same = i < p.length && (p[i][0] - p[i - 1][0] === p[i - 1][0] - p[i - 2][0]) && (p[i][1] - p[i - 1][1] === p[i - 1][1] - p[i - 2][1]); if (same) rl++; else { if (rl >= 2) { if (p[i - 1][0] !== p[i - 2][0]) h += rl; else v += rl; } rl = 1; } }
  return { long, hair, h: +(h / p.length).toFixed(2), v: +(v / p.length).toFixed(2) }; } // h, v: share of the road in runs of 3 cells or more across / along the box
function make(k) { const G = gridK(k), s = G.s, t0 = Date.now(), want = k - 1, cells = G.nx * G.nz, budget = (+arg('budget', 420)) * 1000;
  let sd = (k * 2654435761) >>> 0; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  // the road: its own for every level (never one an earlier level used), covering the box, and by turns one with long straights
  // (odd levels) or one with tight back-to-back turns (even levels), so neighbouring levels do not share a shape
  const used = new Set(); for (let j = 1; j < k; j++) { try { used.add(JSON.parse(fs.readFileSync(new URL(`level-${j}.json`, out))).sig); } catch (e) { /* not made yet */ } }
  let roads = []; for (let seed = 1; seed <= 120; seed++) { const r = makeRoad(k * 100 + seed, G, 999), sig = sigOf(r); if (used.has(sig) || roads.some((q) => q.sig === sig)) continue; const sh = shapeOf(r); roads.push({ r, sig, cover: r.path.length / cells, sh }); }
  const top = Math.max(...roads.map((q) => q.cover)); roads = roads.filter((q) => q.cover >= Math.max(0.86, top - 0.1) || q.cover === top);
  // three families in turn, so neighbours never share a form: long runs across the box, long runs along it, and a balance of both
  for (const q of roads) q.score = 4 * q.cover + 2 * (k % 3 === 0 ? q.sh.h - 0.5 * q.sh.v : k % 3 === 1 ? q.sh.v - 0.5 * q.sh.h : 2 * Math.min(q.sh.h, q.sh.v)) + 0.1 * rnd(); roads.sort((a, b) => b.score - a.score);
  // long roads need calmer paces in the list of grips: one late corner in a hundred spoils a clean run
  const o = { pull: s, maxT: 150, shorts: [0.3], holes: [3 * s], grips: [1.15, 1.05, 0.95, 0.85, 0.75, 0.6, 0.45, 0.4, 0.35, 0.3, 0.25] }, base = { safeNew: 0, deadHoles: false, gap: 2.2 * s, pockets: false };
  let road = null, sig = null, L = null, au = null; for (const q of roads.slice(0, 6)) { const L0 = levelFrom(q.r, q.r.turns, base), a0 = author(L0.level, { ...o, from: L0.info.centre }); if (a0.out === 'won') { road = q.r; sig = q.sig; L = L0; au = a0; break; } }
  if (!road) return { k, fail: 'no clean run on the bare road' };
  // holes, one per turn at most, placed where they cost something: first the turns that end the longest straights. Each is tried
  // as an overshoot hole (straight ahead), then on the wide side, then in the far corner; kept only if the bot still runs clean.
  const turns = []; for (let i = 1; i <= road.turns; i++) turns.push({ turn: i, run: road.tAt[i - 1] - (i > 1 ? road.tAt[i - 2] : 0), tie: rnd() }); turns.sort((a, b) => b.run - a.run || a.tie - b.tie);
  let corner = []; const build = (set) => { const L2 = levelFrom(road, road.turns, { ...base, cornerHoles: set }); return checkLevel(L2.level).length ? null : L2; };
  const tryAdd = (group) => { const set = corner.concat(group), L2 = build(set); if (!L2) return false; const a2 = author(L2.level, { ...o, from: L2.info.centre }); if (a2.out !== 'won') return false; corner = set; L = L2; au = a2; return true; };
  // The mix follows the level: always at least one overshoot hole (at the end of the longest straight: it teaches braking), their
  // share growing from a quarter to 60% over the set; about a third on the wide side; the rest in far corners.
  const nOver = want ? Math.max(1, Math.round(want * (0.25 + 0.35 * (k - 1) / Math.max(1, K - 1)))) : 0, nWide = Math.round(want * 0.35);
  // proven four at a time (one bot run for the group); a group the bot cannot pass clean is tried again hole by hole
  const place = (kinds, upTo) => { const free = turns.filter((tn) => !corner.some((c) => c[0] === tn.turn)); while (free.length && corner.length < upTo && Date.now() - t0 < budget) { const grp = free.splice(0, Math.min(4, upTo - corner.length));
      if (grp.length > 1 && tryAdd(grp.map((tn) => [tn.turn, kinds[0]]))) continue; for (const tn of grp) { if (corner.length >= upTo) break; for (const kind of kinds) if (tryAdd([[tn.turn, kind]])) break; } } };
  if (k <= 8) { place(['over', 'wide'], want); place(['outer'], want); } // the first levels teach the rule: every hole waits at the end of a straight, the longest first
  else { place(['over'], nOver); place(['wide'], Math.min(want, nOver + nWide)); place(['outer', 'wide'], want); place(['over'], want); }
  // a hand, not only the bot: the simulated expert must get through clean at least once in four tries at some pace. If not, the
  // dearest holes are moved to the cheap far corner, a third at a time, until a hand run exists.
  const hand = () => cleanPace(L.level, 'expert', { pull: s, from: L.info.centre, n: 4, share: 0.25, maxT: 150 }); let ex = hand(), eased = 0;
  for (let round = 0; !ex && round < 3 && Date.now() - t0 < budget * 1.5; round++) { const dear = corner.filter((c) => c[1] !== 'outer'), n = Math.ceil(dear.length / (3 - round)); if (!n) break; const keepC = corner, keepL = L, keepA = au;
    const set = corner.map((c) => dear.indexOf(c) >= 0 && dear.indexOf(c) < n ? [c[0], 'outer'] : c), L2 = build(set), a2 = L2 && author(L2.level, { ...o, from: L2.info.centre });
    if (a2 && a2.out === 'won') { corner = set; L = L2; au = a2; eased += n; ex = hand(); } else { corner = keepC; L = keepL; au = keepA; break; } }
  const level = L.level, any = L.info.cells <= 40 ? cleanPace(level, 'casual', { pull: s, from: L.info.centre, n: 8, maxT: 150, finish: 'any' }) : null;
  const at = Math.ceil(au.t * 100) / 100, gold = ex ? Math.max(at * 1.08, ex.t) : at * 1.25, silver = gold * 1.3, bronze = Math.max(silver * 1.5, any ? any.t * 1.15 : 0);
  level.id = `${NAME}-${k}`; level.name = 'Level ' + k; level.turns = road.turns; level.medals = { gold: f2(gold), silver: f2(silver), bronze: f2(bronze), author: at };
  level.line = au.g.p.map((p, i) => [+p[0].toFixed(1), +p[1].toFixed(1), Math.round(au.pr.v[i])]);
  const bad = checkLevel(level), kinds = {}; for (const c of corner) kinds[c[1]] = (kinds[c[1]] || 0) + 1;
  return { k, sig, level, report: { id: level.id, ballMm: f2(G.ball), laneMm: f2(G.lane), wallMm: G.t, grid: G.nx + ' x ' + G.nz, cellsUsed: L.info.cells + ' of ' + cells, turns: road.turns, shape: shapeOf(road), holes: level.holes.length, holesWanted: want, holeKinds: kinds, easedForHand: eased,
    lineMm: Math.round(au.g.len), author: at, ballsPerSecond: f2(au.g.len / au.t / G.ball), medals: level.medals, handClean: ex ? { t: f2(ex.t), rate: ex.rate } : null, formatCheck: bad.length ? bad : 'ok', ms: Date.now() - t0 } }; }
if (!process.argv[1].endsWith("ladder.mjs")) {} else if (process.argv.includes("--grids")) { for (let k = 1; k <= K; k++) { const G = gridK(k); console.log(k, G.nx + 'x' + G.nz, 'ball', G.ball.toFixed(1), 'lane', G.lane.toFixed(1), 'wall', G.t, 'cells', G.nx * G.nz); } }
else if (process.argv.includes('--join')) { const boards = [], rep = []; for (let k = 1; k <= K; k++) { const j = JSON.parse(fs.readFileSync(new URL(`level-${k}.json`, out)));     boards.push(j.level); rep.push(j.report); }
  const o2 = new URL('./out/', import.meta.url); fs.writeFileSync(new URL(NAME + '.json', o2), JSON.stringify(boards)); fs.writeFileSync(new URL(NAME + '-report.json', o2), JSON.stringify({ made: new Date().toISOString(), ratio: R, levels: rep }, null, 1));
  fs.writeFileSync(new URL(NAME + '.js', o2), `// GENERATED by levelgen/ladder.mjs (${K} levels, lane ${R} balls wide). Do not edit by hand: change the generator and run it again.\nexport const GEN = [\n  ${boards.map((b) => JSON.stringify(b)).join(',\n  ')}\n];\n`); log('joined', boards.length, 'boards ->', NAME); }
else { fs.mkdirSync(out, { recursive: true }); for (let k = +arg('from', 1); k <= +arg('to', K); k++) { const m = make(k); if (m.fail) { log(`level ${k}: ${m.fail}`); continue; } fs.writeFileSync(new URL(`level-${k}.json`, out), JSON.stringify(m));
    const r = m.report; log(`level ${k}: ball ${r.ballMm} grid ${r.grid} used ${r.cellsUsed} turns ${r.turns} long ${r.shape.long} hair ${r.shape.hair} h ${r.shape.h} v ${r.shape.v} holes ${r.holes}/${r.holesWanted} ${JSON.stringify(r.holeKinds)} eased ${r.easedForHand} author ${r.author} s hand ${r.handClean ? r.handClean.t : 'none'} ${r.formatCheck === 'ok' ? 'ok' : r.formatCheck.join(';')} ${r.ms} ms`); } }
