// Bots for the last level, run without a screen: node last/bot.mjs
// Each drives cell by cell with the same tilt a player has. They say how hard the level is, they do not prove fun.
import { makeGame, begin, step, RULE } from './game.js';
import { CX, CZ, FLOORS, cellX, cellZ } from './maze.js';
import { STEP, TILT_MAX } from '../rules/run.js';
const env = typeof process !== 'undefined' ? process.env : {}, cfg = JSON.parse(env.CFG || '{}'), quiet = env.Q;
function show(G) { G.M.floors.forEach((fl, f) => { console.log('floor', f, fl.holes.map((h) => `${h.kind}@${h.i % CX},${Math.floor(h.i / CX)} below=${G.M.floors[f + 1].goal[h.i]}`).join('  '), 'thin walls', fl.weak.length, f === FLOORS - 1 ? 'exit ' + G.M.EXIT % CX + ',' + Math.floor(G.M.EXIT / CX) : '', 'from start', fl.goal[0]);
    for (let r = 0; r < CZ; r++) { let a = '', b = ''; for (let c = 0; c < CX; c++) { const i = r * CX + c, k = (x, y) => Math.min(x, y) + '|' + Math.max(x, y), hl = fl.holes.find((h) => h.i === i); a += '+' + (r > 0 && fl.open.has(k(i - CX, i)) ? '  ' : r > 0 && fl.thin.has(k(i - CX, i)) ? '..' : '--'); b += (c > 0 && fl.open.has(k(i - 1, i)) ? ' ' : c > 0 && fl.thin.has(k(i - 1, i)) ? ':' : '|') + (hl ? hl.kind[0].toUpperCase() + ' ' : f === FLOORS - 1 && i === G.M.EXIT ? 'X ' : '  '); } console.log(a + '+\n' + b + '|'); } }); }
// dist to a set of target cells over the open maze
function dist(G, f, targets) { const fl = G.M.floors[f], d = new Array(CX * CZ).fill(Infinity), q = []; for (const [i, v] of targets) { d[i] = v; q.push(i); } for (let h = 0; h < q.length; h++) { q.sort((a, b) => d[a] - d[b]); const i = q[h]; for (const j of G.M.nbrs(fl.open, i)) if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } return d; }
// a pilot: given the game now, the tilt it wants. plan(G, f) gives each cell's distance to where it is heading on floor f.
export function makePilot(plan, k = 1) { let maps = {}, of = null;
  return (G) => { if (of !== G) { maps = {}; of = G; } const f = G.f, fl = G.floors[f], b = G.ball(), zs = fl.board.zs;
    if (!maps[f]) maps[f] = plan(G, f);
    const g = maps[f], c = Math.max(0, Math.min(CX - 1, Math.floor((b.p.x + 32.5) / (65 / CX)))), r = Math.max(0, Math.min(CZ - 1, Math.floor((b.p.z / zs + 70.65) / (141.3 / CZ)))), i = r * CX + c; let best = i;
    for (const j of G.M.nbrs(G.M.floors[f].open, i)) if (g[j] < g[best]) best = j;
    const tx0 = cellX(best), tz0 = cellZ(best) * zs, cx = cellX(i), cz = cellZ(i) * zs; let ax, az;
    if (best === i) { ax = (tx0 - b.p.x) / 3; az = (tz0 - b.p.z) / 3; } else if (tx0 !== cx) { ax = Math.sign(tx0 - cx); az = (cz - b.p.z) / 2.5; } else { az = Math.sign(tz0 - cz); ax = (cx - b.p.x) / 2.5; }
    let nxt = best; for (const j of G.M.nbrs(G.M.floors[f].open, best)) if (g[j] < g[nxt]) nxt = j; const straight = best !== i && nxt !== best && (nxt - best) === (best - i);   // brake before a bend
    const m = Math.max(1, Math.hypot(ax, az)), top = (straight ? 150 : 85) * k, wx = ax / m * top, wz = az / m * top, gain = 0.004; let ex = (wx - b.v.x) * gain, ez = (wz - b.v.z) * gain; const mm = Math.hypot(ex, ez), lim = TILT_MAX * k; if (mm > lim) { ex *= lim / mm; ez *= lim / mm; }
    return [ex, ez]; }; }
export function drive(name, plan, k = 1, maxT = 150, opt = cfg) {
  const G = makeGame(undefined, opt); begin(G); const log = [], pilot = makePilot(plan, k); let maxCover = 0;
  while (G.t < maxT && G.state !== 'dead' && G.state !== 'out') { const [ex, ez] = pilot(G);
    for (const e of step(G, ex, ez)) if (['drop', 'floor', 'buried', 'out', 'wallfall', 'lost'].includes(e.kind)) log.push(e.kind + (e.hole ? ':' + e.hole : '') + '@' + G.t.toFixed(1));
    if (G.state === 'play') maxCover = Math.max(maxCover, G.cover); }
  if (!quiet) console.log(name.padEnd(34), G.state.padEnd(5), G.t.toFixed(1).padStart(5), 'floor', G.f, 'deepest sand', maxCover.toFixed(2), log.join(' '));
  return G;
}
export const best = (G, f) => G.M.floors[f].goal;
export const toKind = (kind) => (G, f) => { if (f === FLOORS - 1) return best(G, f); const h = G.M.floors[f].holes.find((h) => h.kind === kind) || G.M.floors[f].holes.find((h) => h.kind !== 'trap'); return dist(G, f, [[h.i, 0]]); };
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('bot.mjs')) { const t0 = Date.now(); show(makeGame());
  drive('knows the way', best); drive('knows the way, 85% hand', best, 0.85); drive('knows the way, 70% hand', best, 0.7); drive('knows the way, 55% hand', best, 0.55);
  drive('always the long hole', toKind('long')); drive('always the short hole', toKind('short')); drive('into the trap', toKind('trap'));
  drive('stands still', () => new Array(CX * CZ).fill(0), 0.01); console.log('rules', JSON.stringify({ ...RULE, ...cfg }), (Date.now() - t0) / 1000 + ' s'); }
