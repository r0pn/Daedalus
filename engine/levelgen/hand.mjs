// Hand-composed boards (run 1 at 18 mm, run 3 on its grounds): the kit of places and pieces a designer's sketch is written in
// (columns left / centre / right, rows 1 at the top to 7 at the bottom, corners, stubs, posts), and the step that proves a board:
// the author bot must run it clean on its own ground, the simulated crowd measures it, the level check must pass.
import fs from 'fs';
import { author } from './flow.mjs';
import { crowd, medals, difficulty } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';
const W = 65, H = 141.3, X = W / 2, Z = H / 2, T = 2.5, G = 2, SH = 34, RING = 4.5, GAP = 1.5, r2 = (x) => +x.toFixed(2); /* T wall thickness; G floor between a corner hole and the box; SH a stub that leaves 31 mm to pass; RING floor kept between the finish and any hole (its painted ring is 3.1 mm wide); GAP floor between two holes */

// Everything that depends on the ball's size (BALL = diameter, mm).
export function kit(BALL, park = 1) { const R = BALL / 2, HR = 0.53 * BALL, side = X - 0.3 * BALL - HR, cx = X - R - park, cz = Z - R - park, /* park: floor between a ball parked in a corner and the two sides (a loose layer needs room: the ball's own ring of pushed mud would lean it on the wall) */ hx = X - G - HR, hz = Z - G - HR, fz = -hz + (0.3 * BALL - G);
  return { BALL, R, HR, X, Z, T, G, SH, RING, W, side, cx, cz, hx, hz, /* side: a hole beside a side wall with 0.3 ball of floor; cx, cz: a ball parked in a corner; hx, hz: a hole in a corner */
    L: (len, z) => [-X, -X + len, z - T / 2, z + T / 2], Rw: (len, z) => [X - len, X, z - T / 2, z + T / 2], V: (x, z0, z1) => [x - T / 2, x + T / 2, z0, z1], /* shelves from the left and the right side, a post */
    BL: [-cx, cz], BR: [cx, cz], TL: [-cx, -cz], TR: [cx, -cz], fTL: [-side, fz], fTR: [side, fz], fBR: [side, -fz], fBL: [-side, -fz], fC: [0, fz], row: (k) => -60 + (k - 1) * 20 }; }

// One board: [title, start, end, walls, holes] on kit K, with the level's own fields (id, floor, weather, cover ...) in `own`.
// Returns { level, info } proven and measured, or null when the bot finds no clean run.
export function prove(K, n, [title, start, end, walls, holes], own, opt = {}) {
  const level = { id: own.id, name: title, floor: 'birch', weather: 'dawn', ...own, ball: { r: K.R }, start: start.map(r2), end: [...end.map(r2), r2(K.HR)], walls: walls.map((w) => w.map(r2)), holes: holes.map((h) => [r2(h[0]), r2(h[1]), r2(K.HR)]), seed: n, turns: walls.length, play: { road: r2(X - K.R), gold: r2(W - SH - K.BALL), gate: r2(W - SH - K.BALL) } };
  for (const [i, h] of level.holes.entries()) { if (Math.hypot(h[0] - level.end[0], h[1] - level.end[1]) - h[2] - level.end[2] < RING - 0.01) throw new Error(`${title}: a hole stands inside the finish ring`); /* robert Dec 29 on run 1 level 21: 'a bug' */
    for (const g of level.holes.slice(i + 1)) if (Math.hypot(h[0] - g[0], h[1] - g[1]) - h[2] - g[2] < GAP - 0.01) throw new Error(`${title}: two holes closer than ${GAP} mm`); }
  for (const [i, a] of level.walls.entries()) for (const b of level.walls.slice(i + 1)) { const d = Math.hypot(Math.max(0, a[0] - b[1], b[0] - a[1]), Math.max(0, a[2] - b[3], b[2] - a[3])); if (d > 0.01 && d < K.BALL) throw new Error(`${title}: two walls leave a slit of ${r2(d)} mm`); } /* walls touch or leave a ball's width */
  const ride = () => author(level, { pull: K.BALL / 11.2, maxT: 60, soft: opt.soft }), line = (A) => { const g = A.g, st = Math.max(1, Math.round(g.p.length / 300)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([r2(g.p[i][0]), r2(g.p[i][1]), Math.round(A.pr.v[i])]); };
  let A = ride(); if (!A.g) return null; line(A);
  if (opt.dress) for (const undo of opt.dress(level)) { const A2 = ride(); if (A2.g) { A = A2; line(A); break; } undo(); } /* dress: things laid on the proven line (puddles); it yields ways to take them back, one per failed proof */
  if (opt.rework) { opt.rework(level, () => { const a = ride(); if (a.g) A = a; return !!a.g; }); line(A); } /* rework: the board changes its own holes, each change proven by the ride it is handed */
  const C = crowd(level, { n: opt.n ?? 60, tries: opt.tries ?? 10 }); level.medals = medals(C, A.t); const bad = checkLevel(level); if (bad.length) throw new Error(`${title}: ${bad.join('; ')}`);
  const info = { run: opt.run ?? 1, level: n, act: 1, adds: title, target: r2(A.t), author: r2(A.t), vTop: Math.round(A.vTop), bends: walls.length, walls: walls.length, holes: holes.length, ball: K.BALL, grid: 'hand', lane: r2(W - SH), seed: n, wantFirst: 0.9, log: [], crowd: { n: C.n, tries: C.tries, finish1: C.finish1, finish3: C.finish3, finishAll: C.finishAll, pct: C.pct, touchFree: C.touchFree, difficulty: difficulty(C), under: {}, curve: [1, 2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((p) => [p, Number.isFinite(C.best[Math.floor(p / 100 * C.n)]) ? r2(C.best[Math.floor(p / 100 * C.n)]) : null]), slowest: 0 } }; /* curve: best time by player percentile, read by the page's result card */
  return { level, info }; }

export const outDir = (name) => new URL(`./out/${name}/`, import.meta.url);
export function save(name, n, J) { fs.mkdirSync(outDir(name), { recursive: true }); fs.writeFileSync(new URL(`level-${n}.json`, outDir(name)), JSON.stringify(J)); }
export const say = (n, J) => console.log(n, J.info.adds, 'bot', J.info.author, 's top', J.info.vTop, 'first', Math.round(J.info.crowd.finish1 * 100) + '%', 'ten', Math.round(J.info.crowd.finishAll * 100) + '%');
