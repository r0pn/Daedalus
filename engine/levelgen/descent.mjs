// The branching descent, one playable route of ten boards (robert Jan 1 2027: 'start building as you said'). Hand composed: two exits from
// board 3 on, the ball smaller on every board, this route alternating holes side and walls side. Design: the doc 'Daedalus: the branching descent'.
//   node levelgen/descent.mjs           writes out/descent.js (data only, checked)
//   node levelgen/descent.mjs prove N   proves board N (0 to 9): the author bot to each exit and 40 simulated hands, under both pull rules
// Measures here are the board as shown (65 x 104 mm); stored z is stretched for the engine, as in hand.mjs.
import fs from 'fs';
import { author, squeeze } from './flow.mjs'; import { crowd } from './crowd.mjs'; import { checkLevel } from '../levels/check.js';
const KZ = 1 / squeeze(), X = 32.5, Z = 52, r2 = (x) => +x.toFixed(2);
const H = (x0, x1, z, t = 2.5) => [x0, x1, z - t / 2, z + t / 2], V = (x, z0, z1, t = 2.5) => [x - t / 2, x + t / 2, z0, z1]; // a wall across, a wall down
// name, ball mm, start, exits [left (the holes side), right (the walls side)], and the pieces
export const B = [
  { name: 'Tilt', ball: 36, start: [0, -28], exits: [[0, 27]], sky: ['dawn', 60] },
  { name: 'The hole', ball: 27, start: [13, -35], exits: [[13, 33]], holes: [[13.5, -2]], sky: ['dawn', 45] },
  { name: 'The shelf', ball: 21, start: [-20, -37], exits: [[-17, 37], [17.5, 32]], walls: [H(-X, 5, -4)], sky: ['noon', 30] },
  { name: 'Two on the line', ball: 16, start: [22, -40], exits: [[-20, 40], [21, 40]], holes: [[21, -8], [-3, 15]], sky: ['noon', 0] },
  { name: 'Front door, back door', ball: 12, start: [0, -43], exits: [[-23, 42], [23, 42]], walls: [H(-X, -7.5, -14), H(7.5, 16, -14)], holes: [[0, 3], [-5, 27], [23, 16]], sky: ['afternoon', -25] },
  { name: 'The push', ball: 9, start: [-22, -46], exits: [[-2, -22], [20, -40]], walls: [V(-11, -Z, 27)], holes: [[-22, 45]], turbo: [[-28, -16, -24, 6, 90], [15, 25, -12, 16, -90]], sky: ['golden', -40] },
  { name: 'Three rooms', ball: 7, start: [-27, -46], exits: [[-26, 44], [26, 44]], walls: [H(-X, 5, -20, 2), H(16, X, -20, 2), H(-X, -21, 14, 2), H(-10, X, 14, 2)], holes: [[-8, -34], [24, -28], [10.5, 5], [-27, 6], [-15.5, 31], [9, 36]], pegs: [[1, -12, 1.8], [-8, -5, 1.8], [-15, -13, 1.8]], turbo: [[-12, 2, 5, 12, 180]], sky: ['golden', -55] },
  { name: 'The long run', ball: 5.2, start: [-22, -47], exits: [[17, 36], [27.5, 46]], walls: [V(-11, -Z, 36, 2), V(11, -36, Z, 2)], holes: [[-22, 47.5], [0, -47.5]], turbo: [[-27, -17, -20, 12, 90], [17, 27, -28, 0, 90]], sky: ['dusk', -70] },
  { name: 'The busy floor', ball: 4, start: [-27, -47], exits: [[-25, 46], [25, 46]], walls: [H(-X, 18, -33, 1.6), H(-18, X, -12, 1.6), H(-X, 18, 9, 1.6), H(-18, X, 30, 1.6), V(2, -12.8, -3, 1.6), V(-3, 20, 30.8, 1.6)], holes: [[-6, -42], [12, -46], [28, -28], [6, -24], [-27, -7], [12, -1], [28, 14], [-14, 15], [0, 43], [-28, 26]], pegs: [[-8, -19, 1.4], [20, -5, 1.4], [8, 17, 1.4]], wax: [[-4, -27, 5.5], [-12, 3, 4.5]], turbo: [[-4, 8, -51, -48.5, 0]], sky: ['sunset', -85] },
  { name: 'Daylight', ball: 3, start: [-27, -47], exits: [[0, 20]], day: true, walls: [H(-X, 18, -38, 1.2), V(18, -38.6, 36.6, 1.2), H(-18, 18.6, 36, 1.2), V(-18, -22, 36.6, 1.2), H(-18.6, 7, -8, 1.2)], holes: [[28.5, -48], [28.5, 48], [-28.5, 48], [-28.5, -33], [12.5, 6]], wax: [[0, 44, 6]], turbo: [[21, 29, -16, 12, 90]], sky: ['dusk', 180] },
];
export function level(n) { const b = B[n], hr = r2(0.53 * b.ball), h = ([x, z], r = hr) => [r2(x), r2(z * KZ), r], L = { id: 'd1-' + n, name: b.name, floor: 'birch', weather: b.sky[0], sun: b.sky[1], guide: 'none', damage: 'light', ball: { r: b.ball / 2 }, start: h(b.start).slice(0, 2), end: h(b.exits[0]), walls: (b.walls || []).map((w) => [w[0], w[1], r2(w[2] * KZ), r2(w[3] * KZ)]), holes: (b.holes || []).map((o) => h(o)) };
  if (b.exits[1]) L.end2 = h(b.exits[1]); if (b.pegs) L.pegs = b.pegs.map(([x, z, r]) => [x, r2(z * KZ), r]); if (b.wax) L.wax = b.wax.map(([x, z, r]) => [x, r2(z * KZ), r]); if (b.turbo) L.turbo = b.turbo.map((t) => [t[0], t[1], r2(t[2] * KZ), r2(t[3] * KZ), t[4]]); if (b.day) L.day = true; return L; }
const one = (L, e) => { const o = { ...L, holes: L.holes.slice() }; delete o.end2; if (L.end2) { o.holes.push(e ? L.end : L.end2); if (e) o.end = L.end2; } return o; }; // the board played for one exit: the other counts as a hole
if (process.argv[1] && process.argv[1].endsWith('descent.mjs')) { const N = process.argv[3];
  if (process.argv[2] === 'prove') { const L = level(+N), bad = checkLevel(L); if (bad.length) { console.log(N, 'CHECK:', bad.join('; ')); process.exit(1); } const S = B[N].ball / 11.2;
    for (const e of L.end2 ? [0, 1] : [0]) for (const pull of [1, 0.5]) { const P = { ...one(L, e), pull }, t0 = Date.now(), A = author(P, { pull: S, maxT: 40, holes: [Math.max(1, 2 * S)], shorts: [0.3], grips: [0.9, 0.7, 0.5, 0.35, 0.25] }), C = crowd(P, { n: 24, tries: 3, maxT: 40 });
      console.log(N, B[N].name, '| exit', e ? 'right' : 'left ', '| pull', pull, '| bot', A.g ? A.t.toFixed(2) + ' s top ' + Math.round(A.vTop) : 'NONE ' + JSON.stringify(A.tries || A.out).slice(0, 200), '| hands first', C && Math.round(C.finish1 * 100) + '% of three ' + Math.round(C.finish3 * 100) + '% median ' + C.pct.p50, '|', ((Date.now() - t0) / 1000).toFixed(0) + ' s'); } }
  else { const all = B.map((_, n) => level(n)); let bad = 0; all.forEach((L) => { const c = checkLevel(L); if (c.length) { bad++; console.log(L.id, L.name, c.join('; ')); } }); if (!bad) { fs.writeFileSync(new URL('./out/descent.js', import.meta.url), '// Written by levelgen/descent.mjs: one route of the branching descent. Data only.\nexport const DESCENT = ' + JSON.stringify(all) + ';\n'); console.log('written'); } } }
