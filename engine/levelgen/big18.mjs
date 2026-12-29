// Run 1 on an 18 mm ball (robert Dec 29: "bigger than 16 for the first run. emphasis on the ball, simple gestures").
// The box is 3.6 by 7.8 balls: a board is ONE gesture. Hand-composed set, each proven by the author bot and measured by the crowd.
//   node levelgen/big18.mjs [dir]   -> out/<dir>/level-N.json (default run-18)
import fs from 'fs';
import { author } from './flow.mjs';
import { crowd, medals, difficulty } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';
const W = 65, H = 141.3, X = W / 2, Z = H / 2, BALL = +(process.env.BALL || 18), R = BALL / 2, T = 2.5, HR = 0.53 * BALL, s = BALL / 11.2, r2 = (x) => +x.toFixed(2);
const L = (len, z) => [-X, -X + len, z - T / 2, z + T / 2], Rw = (len, z) => [X - len, X, z - T / 2, z + T / 2], V = (x, z0, z1) => [x - T / 2, x + T / 2, z0, z1]; // shelves from the left and right side, a post
const side = X - 0.3 * BALL - HR, SH = 34, G = 2; // side: a hole beside a side wall with 0.3 ball of floor; SH: a stub that leaves 1.7 balls to pass; G: floor between a corner hole and the box
const cx = X - R - 1, cz = Z - R - 1, BL = [-cx, cz], BR = [cx, cz], TL = [-cx, -cz], hx = X - G - HR, hz = Z - G - HR; // ball parked in a corner; a hole in a corner
const fTL = [-side, -hz - 0 + (0.3 * BALL - G)], fTR = [side, fTL[1]], fBR = [side, -fTL[1]], fC = [0, fTL[1]], row = (k) => -60 + (k - 1) * 20; // finish holes; rows 1 (top) to 7 (bottom)
// The designers' list (groove/bible/run1-18mm-levels-1229.md, Kojima + Miyamoto lenses): 18 gestures in three acts, then five remixes that join two taught ones.
const B = [
  ['Diagonal', BL, fTR, [], []],
  ['Rail', BL, fTL, [], []],
  ['Swerve', BL, fTL, [L(SH, row(4))], []],
  ['S', BR, fTL, [L(SH, row(5)), Rw(SH, row(3))], []],
  ['Round the hole', BL, fTR, [], [[0, 0]]],
  ['R1 Broken rail', BL, fTL, [], [[-hx, 0]]],
  ['Corners lie', [0, cz], [0, fC[1] + 22], [], [[-hx, -hz], [hx, -hz]]],
  ['Shelf', BL, fC, [L(SH, row(6))], [[side, row(4)]]],
  ['R2 Swerve into the lie', BL, fTL, [L(SH, row(4))], [[hx, -hz]]],
  ['U-turn', BL, fBR, [V(0, row(2), Z)], []],
  ['Zigzag', BL, fTR, [L(SH, row(6)), Rw(SH, row(4)), L(SH, row(2))], []],
  ['Squeeze', BL, fTR, [L(19, 0)], [[hx, 0]]],
  ['R3 Squeezed U', BL, fBR, [V(0, -Z + 1.6 * BALL + 2 * HR + G, Z)], [[0, -Z + 1.6 * BALL + HR]]],
  ['U-turn over a hole', BL, fBR, [V(0, -22, Z)], [[0, -hz]]],
  ['Slalom', BR, fTL, [], [[-side, row(5)], [side, row(3.5)], [-side, row(2) + 12]]],
  ['Bank', BR, [-side, -hz + 2], [L(30, -36)], []],
  ['R4 Slalom to the bank', BR, [-side, -hz + 2], [L(30, -36)], [[side, row(5)], [-side, row(3) + 4]]],
  ['Hairpin hole', TL, fTR, [V(0, -Z, 22)], [[0, 22 + G + HR + 4]]],
  ['Brake at the corner', BL, [-hx + Math.sqrt((2 * HR + 4) ** 2 - (hz + fC[1]) ** 2), fC[1]], [], [[-hx, -hz]]],
  ['Pocket', BR, [side, 16], [Rw(SH, 34)], []],
  ['R5 Pocket at the hairpin', TL, [side, 38.5], [V(0, -Z, 22), Rw(SH - 4, 16)], [[hx, hz]]],
  ['Long way round', TL, fTR, [V(0, -Z, 22)], [[-hx, hz - 18], [hx, hz - 18]]],
  ['Exam', BL, fTR, [L(SH, row(5)), Rw(SH, row(3))], [[hx, hz], [-hx, 0], [-hx, -hz]]],
];
const name = process.argv[2] || 'run-18', dir = new URL(`./out/${name}/`, import.meta.url); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); let n = 1;
for (const [title, start, end, walls, holes] of B) { const level = { id: 'b18-' + n, name: title, floor: 'birch', weather: 'dawn', ball: { r: R }, start: start.map(r2), end: [...end.map(r2), r2(HR)], walls: walls.map((w) => w.map(r2)), holes: holes.map((h) => [r2(h[0]), r2(h[1]), r2(HR)]), seed: n, turns: walls.length, play: { road: r2(X - R), gold: r2(W - SH - BALL), gate: r2(W - SH - BALL) } };
  const A = author(level, { pull: s, maxT: 60 }); if (!A.g) { console.log(title, ': NO CLEAN BOT RUN'); continue; }
  const g = A.g, st = Math.max(1, Math.round(g.p.length / 300)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([r2(g.p[i][0]), r2(g.p[i][1]), Math.round(A.pr.v[i])]);
  const C = crowd(level, { n: 60, tries: 10 }); level.medals = medals(C, A.t); const bad = checkLevel(level); if (bad.length) console.log(title, 'format:', bad.join('; '));
  const info = { run: 1, level: n, act: 1, adds: title, target: r2(A.t), author: r2(A.t), vTop: Math.round(A.vTop), bends: walls.length, walls: walls.length, holes: holes.length, ball: BALL, grid: 'hand', lane: r2(W - SH), seed: n, wantFirst: 0.9, log: [], crowd: { n: C.n, tries: 10, finish1: C.finish1, finish3: C.finish3, finishAll: C.finishAll, pct: C.pct, touchFree: C.touchFree, difficulty: difficulty(C), under: {}, curve: [], slowest: 0 } };
  fs.writeFileSync(new URL(`level-${n}.json`, dir), JSON.stringify({ level, info })); console.log(n, title, 'bot', info.author, 's top', info.vTop, 'first', Math.round(C.finish1 * 100) + '%', 'ten', Math.round(C.finishAll * 100) + '%'); n++; }
