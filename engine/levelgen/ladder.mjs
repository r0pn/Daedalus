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
const C0 = +arg('c0', 10), C1 = +arg('c1', 88);
export function gridK(k) { const C = C0 * Math.pow(C1 / C0, (k - 1) / Math.max(1, K - 1)), nx = Math.max(2, Math.round(Math.sqrt(C * W / H))), nz = Math.max(3, Math.round(C / nx)); let ball = 10, t = 3, lx = 0, lz = 0;
  for (let i = 0; i < 30; i++) { t = Math.max(0.6, 3 * ball / 11.2); lx = (W + t) / nx - t; lz = (H + t) / nz - t; ball = Math.min(lx, lz) / R; }
  if (k > 1) ball = Math.min(ball, gridK(k - 1).ball); // the ball never grows back from one level to the next (a new column of lanes would allow it)
  return { nx, nz, t: f2(t), r: f2(ball / 2), hole: f2(6.3 * ball / 11.2), s: ball / 11.2, lane: Math.min(lx, lz), ball, launch: nx <= 2 ? 2 : 3 }; }
function make(k) { const G = gridK(k), s = G.s, t0 = Date.now(), want = k - 1, roads = [];
  for (let seed = 1; seed <= 16; seed++) roads.push(makeRoad(k * 100 + seed, G, 999)); roads.sort((a, b) => b.path.length - a.path.length);
  // long roads need calmer paces in the list of grips: one late corner in a hundred spoils a clean run
  const o = { pull: s, maxT: 150, shorts: [0.3], holes: [3 * s], grips: [1.15, 1.05, 0.95, 0.85, 0.75, 0.6, 0.45, 0.4, 0.35, 0.3, 0.25] }, base = { safeNew: 0, deadHoles: false, gap: 2.2 * s, pockets: false };
  let road = null, L = null, au = null; for (const r of roads.slice(0, 5)) { const L0 = levelFrom(r, r.turns, base), a0 = author(L0.level, { ...o, from: L0.info.centre }); if (a0.out === 'won') { road = r; L = L0; au = a0; break; } }
  if (!road) return { k, fail: 'no clean run on the bare road' };
  // holes sit in the outer corner of a turn (they punish a wide, late turn). Turns are tried in a shuffled order, four at a time;
  // a group the bot cannot pass clean is tried again one by one, so every hole on the board has a proven clean way past it.
  let sd = (k * 2654435761) >>> 0; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296, order = []; for (let i = 1; i <= road.turns; i++) order.push(i); for (let i = order.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  let corner = []; const fits = (set) => { const L2 = levelFrom(road, road.turns, { ...base, cornerHoles: set }); return checkLevel(L2.level).length ? null : L2; }, cand = order.filter((turn) => fits([turn]));
  const tryAdd = (group) => { const set = corner.concat(group), L2 = fits(set); if (!L2) return false; const a2 = author(L2.level, { ...o, from: L2.info.centre }); if (a2.out !== 'won') return false; corner = set; L = L2; au = a2; return true; };
  while (corner.length < want && cand.length && Date.now() - t0 < (+arg('budget', 420)) * 1000) { const group = cand.splice(0, Math.min(4, want - corner.length)); if (!tryAdd(group) && group.length > 1) for (const one of group) { if (corner.length >= want) break; tryAdd([one]); } }
  const level = L.level, small = L.info.cells <= 40, ex = small ? cleanPace(level, 'expert', { pull: s, from: L.info.centre, n: 8, maxT: 150 }) : null, any = small ? cleanPace(level, 'casual', { pull: s, from: L.info.centre, n: 8, maxT: 150, finish: 'any' }) : null;
  const at = Math.ceil(au.t * 100) / 100, gold = Math.max(at * 1.08, ex ? ex.t : at * 1.2), silver = gold * 1.25, bronze = Math.max(silver * 1.4, any ? any.t * 1.15 : 0);
  level.id = `${NAME}-${k}`; level.name = 'Level ' + k; level.turns = road.turns; level.medals = { gold: f2(gold), silver: f2(silver), bronze: f2(bronze), author: at };
  level.line = au.g.p.map((p, i) => [+p[0].toFixed(1), +p[1].toFixed(1), Math.round(au.pr.v[i])]);
  const bad = checkLevel(level);
  return { k, level, report: { id: level.id, ballMm: f2(G.ball), laneMm: f2(G.lane), wallMm: G.t, grid: G.nx + ' x ' + G.nz, cellsUsed: L.info.cells + ' of ' + G.nx * G.nz, turns: road.turns, holes: level.holes.length, holesWanted: want, pockets: L.info.marks.filter((m) => m.kind === 'pocket').length, cornerHoles: corner.length,
    lineMm: Math.round(au.g.len), author: at, ballsPerSecond: f2(au.g.len / au.t / G.ball), medals: level.medals, expertClean: ex && f2(ex.t), formatCheck: bad.length ? bad : 'ok', ms: Date.now() - t0 } }; }
if (!process.argv[1].endsWith("ladder.mjs")) {} else if (process.argv.includes("--grids")) { for (let k = 1; k <= K; k++) { const G = gridK(k); console.log(k, G.nx + 'x' + G.nz, 'ball', G.ball.toFixed(1), 'lane', G.lane.toFixed(1), 'wall', G.t, 'cells', G.nx * G.nz); } }
else if (process.argv.includes('--join')) { const boards = [], rep = []; for (let k = 1; k <= K; k++) { const j = JSON.parse(fs.readFileSync(new URL(`level-${k}.json`, out))); const at = j.level.medals.author, gold = f2(at * 1.25), silver = f2(gold * 1.3), bronze = f2(silver * 1.5); j.report.handGold = j.level.medals.gold; j.level.medals = { gold, silver, bronze, author: at }; j.report.medals = j.level.medals; // one rule for all 23 until real phone times exist; the simulated expert's own clean time stays in the report (handGold)
    boards.push(j.level); rep.push(j.report); }
  const o2 = new URL('./out/', import.meta.url); fs.writeFileSync(new URL(NAME + '.json', o2), JSON.stringify(boards)); fs.writeFileSync(new URL(NAME + '-report.json', o2), JSON.stringify({ made: new Date().toISOString(), ratio: R, levels: rep }, null, 1));
  fs.writeFileSync(new URL(NAME + '.js', o2), `// GENERATED by levelgen/ladder.mjs (${K} levels, lane ${R} balls wide). Do not edit by hand: change the generator and run it again.\nexport const GEN = [\n  ${boards.map((b) => JSON.stringify(b)).join(',\n  ')}\n];\n`); log('joined', boards.length, 'boards ->', NAME); }
else { fs.mkdirSync(out, { recursive: true }); for (let k = +arg('from', 1); k <= +arg('to', K); k++) { const m = make(k); if (m.fail) { log(`level ${k}: ${m.fail}`); continue; } fs.writeFileSync(new URL(`level-${k}.json`, out), JSON.stringify(m));
    const r = m.report; log(`level ${k}: ball ${r.ballMm} lane ${r.laneMm} grid ${r.grid} used ${r.cellsUsed} turns ${r.turns} holes ${r.holes}/${r.holesWanted} (${r.pockets} pockets, ${r.cornerHoles} corner) author ${r.author} s ${r.formatCheck === 'ok' ? 'ok' : r.formatCheck.join(';')} ${r.ms} ms`); } }
