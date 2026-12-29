// Run 1 on an 18 mm ball (robert Dec 29: "bigger than 16 for the first run. emphasis on the ball, simple gestures").
// The box is 3.6 by 7.8 balls: a board is ONE gesture. Hand-composed set, each proven by the author bot and measured by the crowd.
//   node levelgen/big18.mjs [dir]   -> out/<dir>/level-N.json (default run-18)
import fs from 'fs';
import { author } from './flow.mjs';
import { crowd, medals, difficulty } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';
const W = 65, H = 141.3, X = W / 2, Z = H / 2, BALL = +(process.env.BALL || 18), R = BALL / 2, T = 2.5, HR = 0.53 * BALL, s = BALL / 11.2, r2 = (x) => +x.toFixed(2);
const L = (len, z) => [-X, -X + len, z - T / 2, z + T / 2], Rw = (len, z) => [X - len, X, z - T / 2, z + T / 2], V = (x, z0, z1) => [x - T / 2, x + T / 2, z0, z1]; // shelves from the left and right side, a post
const side = X - 0.3 * BALL - HR, SH = 34, lo = Z - 1.1 * BALL, hi = -Z + 1.15 * BALL; // side: a hole as near a side wall as the rule allows; SH: a shelf that leaves 1.7 balls to pass
const B = [
  ['Drop', [0, lo], [0, hi], [], []],
  ['Across', [-20, lo], [20, hi], [], []],
  ['Swerve', [0, lo], [0, hi], [L(SH, 5)], []],
  ['Round the hole', [0, lo], [0, hi], [], [[0, 0]]],
  ['S', [-18, lo], [18, hi], [Rw(SH, 28), L(SH, -18)], []],
  ['Past the edge', [-18, lo], [18, hi], [], [[side, 28], [-side, -14]]],
  ['Shelf and trap', [0, lo], [0, hi], [L(SH, 22)], [[side, -12]]],
  ['U-turn', [-17, lo], [17, lo], [V(0, -22, Z)], []],
  ['Zigzag', [18, lo], [18, hi], [L(SH, 34), Rw(SH, 0), L(SH, -34)], []],
  ['Squeeze', [0, lo], [0, hi], [L(16, 0)], [[side, 0]]],
  ['U-turn over a hole', [-17, lo], [17, lo], [V(0, -22, Z)], [[0, -Z + 0.3 * BALL + HR]]],
  ['S with traps', [-18, lo], [18, hi], [Rw(SH, 28), L(SH, -18)], [[-side, 46], [side, 4]]],
  ['Three holes', [0, lo], [0, hi], [], [[side, 34], [-side, 0], [side, -34]]],
  ['Hook', [-17, lo], [17, 20], [V(0, -22, Z), Rw(18, -8)], []],
];
const name = process.argv[2] || 'run-18', dir = new URL(`./out/${name}/`, import.meta.url); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); let n = 1;
for (const [title, start, end, walls, holes] of B) { const level = { id: 'b18-' + n, name: title, floor: 'birch', weather: 'dawn', ball: { r: R }, start: start.map(r2), end: [...end.map(r2), r2(HR)], walls: walls.map((w) => w.map(r2)), holes: holes.map((h) => [r2(h[0]), r2(h[1]), r2(HR)]), seed: n, turns: walls.length, play: { road: r2(X - R), gold: r2(W - SH - BALL), gate: r2(W - SH - BALL) } };
  const A = author(level, { pull: s, maxT: 60 }); if (!A.g) { console.log(title, ': NO CLEAN BOT RUN'); continue; }
  const g = A.g, st = Math.max(1, Math.round(g.p.length / 300)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([r2(g.p[i][0]), r2(g.p[i][1]), Math.round(A.pr.v[i])]);
  const C = crowd(level, { n: 60, tries: 10 }); level.medals = medals(C, A.t); const bad = checkLevel(level); if (bad.length) console.log(title, 'format:', bad.join('; '));
  const info = { run: 1, level: n, act: 1, adds: title, target: r2(A.t), author: r2(A.t), vTop: Math.round(A.vTop), bends: walls.length, walls: walls.length, holes: holes.length, ball: BALL, grid: 'hand', lane: r2(W - SH), seed: n, wantFirst: 0.9, log: [], crowd: { n: C.n, tries: 10, finish1: C.finish1, finish3: C.finish3, finishAll: C.finishAll, pct: C.pct, touchFree: C.touchFree, difficulty: difficulty(C), under: {}, curve: [], slowest: 0 } };
  fs.writeFileSync(new URL(`level-${n}.json`, dir), JSON.stringify({ level, info })); console.log(n, title, 'bot', info.author, 's top', info.vTop, 'first', Math.round(C.finish1 * 100) + '%', 'ten', Math.round(C.finishAll * 100) + '%'); n++; }
