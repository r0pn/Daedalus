// Hand-composed boards (run 1 at 18 mm, run 3 on its grounds): the kit of places and pieces a designer's sketch is written in
// (columns left / centre / right, rows 1 at the top to 7 at the bottom, corners, stubs, posts), and the step that proves a board:
// the author bot must run it clean on its own ground, the simulated crowd measures it, the level check must pass.
import fs from 'fs';
import { author, BOXW, BOXH, squeeze } from './flow.mjs';
import { crowd, medals, difficulty } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';
const W = BOXW, KZ = 1 / squeeze(), H = BOXH / KZ, X = W / 2, Z = H / 2, SH = 34, HUD = 8, r2 = (x) => +x.toFixed(2);
/* All measures here are the board as every screen shows it, W x H = 65 x 104 mm (core/board.js SHAPE); what is stored is stretched along z (x KZ) for the engine, which squeezes it again.
   T wall thickness; G floor between a corner hole and the box; SH a stub that leaves 31 mm to pass; RING floor kept between the finish hole and any other hole (its painted ring reaches 4 mm out);
   GAP floor between two holes; CLEAR floor between a hole and any wall or side (hole lips are drawn wider than the hole); HUD the strip under the page header at the top, kept free of the finish.
   These measures are for a ball of 11.2 mm and more; under that they shrink with the ball down to 0.4 (the engine draws the finish ring and the lips the same way: view/boardView.js). */
export const scale = (BALL) => Math.max(0.4, Math.min(1, BALL / 11.2));

export const holeGap = (BALL) => 2.5 * scale(BALL); /* mm of floor between two holes, as shown. A fixed 7 mm stood here for some hours on Dec 31 (the game's wear lips met between close holes); the lip now scales with the hole and its neighbours (view/lipWidth.js), so the gap is a matter of play again */
export const NORTH = 7; /* mm of floor kept free of holes at the north end, as shown: the game's header covers the rim and about 2.5 mm of floor on a 402 x 655 screen, and a hole or its painted number must stay 4 mm clear of it (release thread, Dec 30) */
// Everything that depends on the ball's size (BALL = diameter, mm).
export function kit(BALL, park = 1) { const k = scale(BALL), T = 2.5 * k, RING = 5.5 * k, GAP = holeGap(BALL), CLEAR = Math.max(1.5, 0.3 * BALL), G = CLEAR, /* robert Dec 30: 'the holes needs always to be a bit away from walls'. A third of a ball of floor between any hole and any wall or side (5.4 mm at 18 mm), never under 1.5 mm */ FIN = 5 * k, R = BALL / 2, HR = 0.53 * BALL, side = X - Math.max(0.3 * BALL, FIN) - HR, cx = X - R - park, cz = Z - R - park, /* park: floor between a ball parked in a corner and the two sides (a loose layer needs room: the ball's own ring of pushed mud would lean it on the wall) */ hx = X - G - HR, hz = Z - G - HR, hzN = Z - Math.max(G, NORTH) - HR, fzT = -Z + HUD + 1 + HR, fzB = Z - Math.max(0.3 * BALL, FIN) - HR; /* 5 mm: room for the painted ring */
  return { BALL, R, HR, X, Z, H, T, G, SH, RING, GAP, CLEAR, FIN, W, side, cx, cz, hx, hz, hzN, fzT, fzB, /* side: a hole beside a side wall with 0.3 ball of floor; cx, cz: a ball parked in a corner; hx, hz: a hole in a corner (-hzN at the top: clear of the header); fzT, fzB: a finish at the top (under the header strip) and at the bottom */
    L: (len, z) => [-X, -X + len, z - T / 2, z + T / 2], Rw: (len, z) => [X - len, X, z - T / 2, z + T / 2], V: (x, z0, z1) => [x - T / 2, x + T / 2, z0, z1], /* shelves from the left and the right side, a post */
    BL: [-cx, cz], BR: [cx, cz], BC: [0, cz], TL: [-cx, -cz], TR: [cx, -cz], fTL: [-side, fzT], fTR: [side, fzT], fBR: [side, fzB], fBL: [-side, fzB], fC: [0, fzT], row: (k) => -Z + 8.5 + (k - 1) * (H - 17) / 6 }; } /* rows 1 (top) to 7 (bottom) */

// The rules a hand board must keep, measured on the board as shown (65 x 104 mm). Returns the list of broken ones.
export function rules(K, start, end, walls, holes) { const bad = [], { HR, RING, GAP, CLEAR, FIN } = K, mm = (x) => +x.toFixed(1), toWall = (x, z, w) => Math.hypot(x - Math.max(w[0], Math.min(w[1], x)), z - Math.max(w[2], Math.min(w[3], z))), toBox = (x, z) => Math.min(X - Math.abs(x), Z - Math.abs(z));
  for (const [i, h] of holes.entries()) { if (h[1] + Z - HR < NORTH - 0.01) bad.push(`hole ${i + 1} is ${mm(h[1] + Z - HR)} mm from the north end: under the header`);
    if (Math.hypot(h[0] - end[0], h[1] - end[1]) - 2 * HR < RING - 0.01) bad.push(`hole ${i + 1} stands in the finish ring`);
    for (const g of holes.slice(i + 1)) if (Math.hypot(h[0] - g[0], h[1] - g[1]) - 2 * HR < GAP - 0.01) bad.push(`hole ${i + 1} is closer than ${mm(GAP)} mm to another hole`);
    if (toBox(h[0], h[1]) - HR < CLEAR - 0.01) bad.push(`hole ${i + 1} is closer than ${mm(CLEAR)} mm to the box side`); for (const w of walls) if (toWall(h[0], h[1], w) - HR < CLEAR - 0.01) bad.push(`hole ${i + 1} is closer than ${mm(CLEAR)} mm to a wall`); }
  for (const w of walls) if (toWall(end[0], end[1], w) - HR < FIN - 0.01) bad.push('a wall crosses the finish ring'); if (X - Math.abs(end[0]) - HR < FIN - 0.01 || Z - end[1] - HR < FIN - 0.01) bad.push('the finish ring runs into the box side'); if (end[1] + Z - HR < HUD + 1 - 0.01) bad.push('the finish sits under the page header');
  for (const [i, a] of walls.entries()) for (const b of walls.slice(i + 1)) { const d = Math.hypot(Math.max(0, a[0] - b[1], b[0] - a[1]), Math.max(0, a[2] - b[3], b[2] - a[3])); if (d > 0.01 && d < K.BALL) bad.push(`two walls leave a slit of ${r2(d)} mm`); } /* walls touch or leave a ball's width */
  return bad; }

// One board: [title, start, end, walls, holes] on kit K, with the level's own fields (id, floor, weather, cover ...) in `own`.
// Returns { level, info } proven and measured, or null when the bot finds no clean run.
export function prove(K, n, [title, start, end, walls, holes], own, opt = {}) { const bad0 = rules(K, start, end, walls, holes); if (bad0.length) throw new Error(`${title}: ${bad0.join('; ')}`);
  const sz = (z) => r2(z * KZ), level = { id: own.id, name: title, floor: 'birch', weather: 'dawn', ...own, ball: { r: K.R }, start: [r2(start[0]), sz(start[1])], end: [r2(end[0]), sz(end[1]), r2(K.HR)], walls: walls.map((w) => [r2(w[0]), r2(w[1]), sz(w[2]), sz(w[3])]), holes: holes.map((h) => [r2(h[0]), sz(h[1]), r2(K.HR)]), seed: n, turns: walls.length, play: { road: r2(X - K.R), gold: r2(W - SH - K.BALL), gate: r2(W - SH - K.BALL) } };
  const ride = () => author(level, { pull: K.BALL / 11.2, maxT: 60, soft: opt.soft, ...(opt.grips ? { grips: opt.grips } : {}) }), /* grips: how much of the floor's grip the bot plans with, tried in turn (a wet board needs a careful plan) */ line = (A) => { const g = A.g, st = Math.max(1, Math.round(g.p.length / 300)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([r2(g.p[i][0]), sz(g.p[i][1]), Math.round(A.pr.v[i])]); }; /* the bot rides the squeezed board: its line goes back to stored measures */
  let A = ride(); if (!A.g) return null; line(A);
  if (opt.dress) for (const undo of opt.dress(level)) { const A2 = ride(); if (A2.g) { A = A2; line(A); break; } undo(); } /* dress: things laid on the proven line (puddles); it yields ways to take them back, one per failed proof */
  if (opt.rework) { opt.rework(level, () => { const a = ride(); if (a.g) A = a; return !!a.g; }); line(A); }
  if (opt.rework) { const bad1 = rules(K, start, end, walls, level.holes.map((h) => [h[0], h[1] / KZ])); if (bad1.length) throw new Error(`${title} after its holes were placed: ${bad1.join('; ')}`); } /* holes a rework placed keep the same rules */ /* rework: the board changes its own holes, each change proven by the ride it is handed */
  const C = crowd(level, { n: opt.n ?? 60, tries: opt.tries ?? 10 }); level.medals = medals(C, A.t); const bad = checkLevel(level); if (bad.length) throw new Error(`${title}: ${bad.join('; ')}`);
  const info = { run: opt.run ?? 1, level: n, act: 1, adds: title, target: r2(A.t), author: r2(A.t), vTop: Math.round(A.vTop), bends: walls.length, walls: walls.length, holes: holes.length, ball: K.BALL, grid: 'hand', lane: r2(W - SH), seed: n, wantFirst: 0.9, log: [], crowd: { n: C.n, tries: C.tries, finish1: C.finish1, finish3: C.finish3, finishAll: C.finishAll, pct: C.pct, touchFree: C.touchFree, difficulty: difficulty(C), under: {}, curve: [1, 2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((p) => [p, Number.isFinite(C.best[Math.floor(p / 100 * C.n)]) ? r2(C.best[Math.floor(p / 100 * C.n)]) : null]), slowest: 0 } }; /* curve: best time by player percentile, read by the page's result card */
  return { level, info }; }

export const outDir = (name) => new URL(`./out/${name}/`, import.meta.url);
export function save(name, n, J) { fs.mkdirSync(outDir(name), { recursive: true }); fs.writeFileSync(new URL(`level-${n}.json`, outDir(name)), JSON.stringify(J)); }
export const say = (n, J) => console.log(n, J.info.adds, 'bot', J.info.author, 's top', J.info.vTop, 'first', Math.round(J.info.crowd.finish1 * 100) + '%', 'ten', Math.round(J.info.crowd.finishAll * 100) + '%');
