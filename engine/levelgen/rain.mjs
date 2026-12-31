// Run 3, "Rain": one ball (11 mm), old boards with worn recesses that hold water. The studio's one rule (groove/bible/run2-rain-design-1230.md):
// "water keeps what you bring and takes your hands away": inside a puddle the tilt has a third of its bite and the speed is kept, so a ball
// that enters straight gets free speed and a ball that enters turning slides wide. Measured Dec 30: with a third of the grip nobody, bot or
// simulated hand, gets through a puddle that lies inside a tight turn (the studio's rule since: no puddle inside a gap under 2.5 balls). So in open bends the puddle lies in the bend (boards 2 to 4, 12), and
// where the turn is a gap of two balls the puddle lies on the straight before it: speed comes free, the braking is gone, and what waits
// where the slide ends is the board: first only a wall, then a hole.
// A recess is a cluster of overlapping circles in level.puddles (the engine thread, Dec 30: circles that touch are one worn patch with one
// uneven outline; water stops at walls; each centre on the side it is meant for, 1 mm clear of walls, 3 mm clear of a hole's edge).
//   node levelgen/rain.mjs [--only N] [--rules 1]   -> out/run-3/level-N.json
import { kit, prove, save, say, rules } from './hand.mjs';
import { squeeze } from './flow.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, r2 = (x) => +x.toFixed(2);
export const BALL3 = 11, K = kit(BALL3), far = K.W - 1.7 * BALL3, SHAPES = { o: [[0, 0, 1], [0.7, 0.35, 0.7], [-0.5, 0.6, 0.6]], x: [[-0.9, 0, 0.8], [0, 0.15, 1], [0.95, -0.1, 0.75]], z: [[0, -0.9, 0.8], [0.15, 0, 1], [-0.1, 0.95, 0.75]] };
// One worn patch round (x, z), about r across in shape o, long across the box in x, long along it in z; flip mirrors it.
const pond = (x, z, r, kind = 'o', flip = 1) => SHAPES[kind].map(([dx, dz, s]) => [x + flip * dx * r, z + dz * r, Math.max(2, r * s)]);
export const light3 = (L) => L <= 6 ? 'drizzle' : L <= 16 ? 'rain' : L <= 22 ? 'storm' : 'clearing'; /* the storm's arc over the run (the studio) */
// What a puddle must keep, on the board as shown. Returns the broken rules.
export function wetRules(K, start, end, walls, holes, ponds) { const bad = [], toWall = (x, z, w) => Math.hypot(x - Math.max(w[0], Math.min(w[1], x)), z - Math.max(w[2], Math.min(w[3], z)));
  for (const [i, p] of ponds.entries()) { if (p[2] < 2 || p[2] > 30) bad.push(`puddle circle ${i + 1}: radius ${r2(p[2])}`); if (Math.abs(p[0]) > K.X - 1 || Math.abs(p[1]) > K.Z - 1) bad.push(`puddle circle ${i + 1} centre outside the box`);
    for (const w of walls) if (toWall(p[0], p[1], w) < 1) bad.push(`puddle circle ${i + 1} centre on or against a wall`); for (const [j, h] of holes.entries()) if (Math.hypot(p[0] - h[0], p[1] - h[1]) - K.HR < 3) bad.push(`puddle circle ${i + 1} centre within 3 mm of hole ${j + 1}: it drains`);
    if (Math.hypot(p[0] - start[0], p[1] - start[1]) < p[2] + K.R + 2) bad.push(`puddle circle ${i + 1} under the start`); if (Math.hypot(p[0] - end[0], p[1] - end[1]) < p[2] + K.HR + 4) bad.push(`puddle circle ${i + 1} on the finish`);
    const lip = Math.min(3.2, 0.5 * K.HR); if (Math.abs(p[0]) + p[2] > K.X - 0.4 || Math.abs(p[1]) + p[2] > K.Z - 0.4) bad.push(`puddle circle ${i + 1} is cut by the box`);
    for (const w of walls) if (toWall(p[0], p[1], w) < p[2] + 0.4) bad.push(`puddle circle ${i + 1} is cut by a wall`); for (const [j, h] of holes.entries()) if (Math.hypot(p[0] - h[0], p[1] - h[1]) < p[2] + K.HR + lip + 1.95) bad.push(`puddle circle ${i + 1} is within 2 mm of hole ${j + 1} or its lip`); }
  return bad; }
// Every puddle circle whole on the floor (release thread, Dec 31: on the live board 19 a puddle overlapped a hole and another was cut straight by a wall).
// A circle that would cross the box, a wall, or come within 2 mm of a hole's wear lip is pushed clear; if there is no room it shrinks, and under 2 mm it goes.
export function fit(K, walls, holes, ponds) { const lip = Math.min(3.2, 0.5 * K.HR), out = [];
  for (let [x, z, r] of ponds) { const room = () => { let m = Math.min(K.X - Math.abs(x), K.Z - Math.abs(z)) - 0.5; for (const w of walls) m = Math.min(m, Math.hypot(x - Math.max(w[0], Math.min(w[1], x)), z - Math.max(w[2], Math.min(w[3], z))) - 0.5); for (const h of holes) m = Math.min(m, Math.hypot(x - h[0], z - h[1]) - K.HR - lip - 2); return m; };
    for (let k = 0; k < 12 && room() < r; k++) { x = Math.max(-K.X + r + 0.5, Math.min(K.X - r - 0.5, x)); z = Math.max(-K.Z + r + 0.5, Math.min(K.Z - r - 0.5, z));
      for (const w of walls) { const px = Math.max(w[0], Math.min(w[1], x)), pz = Math.max(w[2], Math.min(w[3], z)), d = Math.hypot(x - px, z - pz); if (d < r + 0.5) { if (d > 0.01) { x += (x - px) / d * (r + 0.5 - d); z += (z - pz) / d * (r + 0.5 - d); } else z += r + 0.5; } }
      for (const h of holes) { const d = Math.hypot(x - h[0], z - h[1]), need = r + K.HR + lip + 2; if (d < need && d > 0.01) { x += (x - h[0]) / d * (need - d); z += (z - h[1]) / d * (need - d); } } }
    r = Math.min(r, room()); if (r >= 2) out.push([x, z, r]); }
  return out; }
const { X, Z, HR, side, hx, hz, hzN, cz, fzT, fzB, row, L: Lw, Rw, V, BL, BR, BC, TL, fTL, fTR, fBR, fC, SH } = K, DOOR = 22, A = 9.6; /* A: lane walls that leave the side lanes wide enough for a finish and its ring */
const door = (z, xc) => [[-X, xc - DOOR / 2, z - K.T / 2, z + K.T / 2], [xc + DOOR / 2, X, z - K.T / 2, z + K.T / 2]];
// [title, start, end, walls, holes, ponds]
export const under = (n) => row(n) + K.T / 2 + K.G + HR + 0.1; /* a hole tucked into the corner under the wall at row n: it takes the ball that overshoots the turn, not the one that makes it (traced Dec 30: a hole in the middle of the lane just past a gap took 9 of 12 simulated first tries, dry) */
const B = [
  ['First water', BC, fC, [], [], pond(0, 6, 11, 'z')], /* straight through: the slide costs nothing */
  ['Slide to the wall', BL, fTL, [Lw(far, row(4))], [], pond(X - 11, row(4) + 3, 9, 'o', -1)], /* the pond lies in the turn: slide wide and you only meet the right wall */
  ['Slide to the hole', BL, fTL, [Lw(far, row(4))], [[hx, -hzN]], pond(X - 11, row(4) + 3, 9, 'o', -1)], /* the same turn; now the slide ends in the corner hole */
  ['Corner pond', BL, fBR, [V(0, -8, Z)], [], pond(-X + 12, -Z + 13, 10, 'o')], /* water gathers in the top corner of the U: cut through it and you bank off two walls */
  ['Wet S', BL, fTR, [Lw(far, row(5)), Rw(far, row(3))], [[hx, under(3)]], [...pond(4, row(5) + 10, 4.7, 'x'), ...pond(-2, row(4), 4.7, 'x')]],
  ['The fast lane', BL, fTR, [V(0, -24, 30)], [[side - 2 * HR - 6.5, fzT + 2]], pond(X / 2 + 1, 2, 12, 'z')], /* dry lane on the left, a river on the right: the river is quicker and will not let you aim at the finish */
  ['Pond under the shelf', [0, cz], [6, row(3) - K.T / 2 - 5 - HR], [Rw(far, row(3))], [[-hx, -hzN]], pond(-16, row(3) - 11, 4.5, 'x')], /* the gap is under water: carry the turn or slide up into the corner hole */
  ['Wet door', BL, fTR, door(4, -4), [[-hx, -18]], pond(-4, 13, 8, 'x')], /* the pond lies before the door: line up first, steer after */
  ['Long U, wet end', TL, fTR, [V(0, -Z, 22)], [[-hx, hz - 4], [hx, hz - 4]], pond(1, Z - 14, 10, 'x')], /* the bottom of the U is a pond between two corner holes */
  ['Three shelves in the rain', BL, fTL, [Lw(K.W - 2.1 * BALL3, row(6)), Rw(K.W - 2.1 * BALL3, row(4.3)), Lw(K.W - 2.1 * BALL3, row(2.6))], [[hx, under(4.3)], [-hx, under(2.6)]], [...pond(4, row(6) + 11, 4.0, 'x'), ...pond(-4, row(3.45), 4.0, 'x')]],
  ['Stepping stones', BL, fTR, [], [[-8, 20], [10, -2], [-12, -24]], [...pond(-18, 4, 9, 'o'), ...pond(16, 22, 9, 'x'), ...pond(3, -26, 8, 'o', -1)]], /* no walls: dry floor between ponds and holes */
  ['Corner pond, corner hole', BL, fBR, [V(0, -8, Z)], [[hx, -hzN]], pond(-X + 12, -Z + 13, 10, 'o')], /* board 4 with the far corner open */
  ['Wet S, two holes', BL, fTR, [Lw(far, row(5)), Rw(far, row(3))], [[hx, under(3)], [-hx, -hzN]], [...pond(4, row(5) + 10, 7, 'x'), ...pond(-2, row(4), 7, 'x')]],
  ['The river', BR, fTL, [V(0, -24, 30)], [[-side + 2 * HR + 6.5, fzT + 2], [-hx, hz]], [...pond(-X / 2 - 1, 14, 10, 'z'), ...pond(-X / 2 + 1, -8, 9, 'z')]], /* the fast lane mirrored, longer, with the dry lane's corner open too */
  ['Two wet doors', BL, fTR, [...door(22, 8), ...door(-12, -8)], [[hx - 2, 4], [-hx, -28]], [...pond(8, 31, 7, 'x'), ...pond(-8, -3, 7, 'x')]],
  ['Long U, flooded', TL, fTR, [V(0, -Z, 22)], [[-hx, hz - 4], [hx, hz - 4], [0, Z - 9.5]], pond(X / 2 + 2, 2, 9, 'z')], /* water up the second leg: free speed to a finish you cannot brake for */
  ['Three lanes, wet turns', BL, [21.6, fzT], [V(-A, -26, Z), V(A, -Z, 26)], [[-hx, -hzN], [hx, hz]], [...pond(-21, 0, 6, 'z'), ...pond(0, 0, 5, 'z')]], /* the lane walls end 4 mm sooner: with the turn only 30 mm deep the ball had a 1 mm strip between the wall end and the corner hole */
  ['Storm shelves', BR, fTR, [Rw(K.W - 2.1 * BALL3, row(6)), Lw(K.W - 2.1 * BALL3, row(4.3)), Rw(K.W - 2.1 * BALL3, row(2.6))], [[-hx, under(4.3)], [hx, under(2.6)], [-hx, -hzN]], [...pond(-4, row(6) + 11, 4.0, 'x'), ...pond(4, row(5.15), 4.0, 'x'), ...pond(-4, row(3.45), 4.0, 'x')]],
  ['Stones in the storm', BR, fTL, [], [[8, 20], [-10, -2], [12, -24], [-hx, -19], [22, -6]], [...pond(18, 4, 9, 'o', -1), ...pond(-12, 12, 8, 'x'), ...pond(-3, -26, 8, 'o'), ...pond(4, -10, 6, 'o')]],
  ['Two puddles, one line', BR, fTR, [[-13.5, 5, row(3) - K.T / 2, row(3) + K.T / 2]], [[-hx, -hzN]], [...pond(X / 2 + 3, 14, 9, 'z'), ...pond(19, -22, 5, 'o', -1)]], /* the studio: straight up the right side is short and wet twice, and ends at the top wall if you cannot stop; the dry way goes round by the left gap */
  ['Door, pond, shelf', BL, fTR, [...door(20, -8), Rw(SH, -12)], [[-hx + 3, -hzN + 3], [12, 0]], [...pond(-8, 29, 7, 'x'), ...pond(-12, -10, 9, 'o')]],
  ['Lightning', TL, [21.6, fzB], [V(-A, -Z, 26), V(A, -26, Z)], [[-hx, hz], [hx, -hzN]], [...pond(-21, -4, 6, 'z'), ...pond(0, 0, 5, 'z'), ...pond(21, -14, 5, 'z')]], /* down, up, down: both turns under water, a hole in every corner the slide can end in */
  ['After the rain', BL, fTR, [Lw(far, row(5)), Rw(far, row(3))], [[hx, under(3)], [-hx, -hzN], [-hx, row(5) - K.T / 2 - K.G - HR - 0.1]], [...pond(4, row(5) + 10, 7, 'x'), ...pond(-2, row(4), 7, 'x'), ...pond(-10, row(1.6), 6, 'x')]], /* the exam: the wet S with a hole in its middle and a pond before the finish */
];
if ((process.argv[1] || '').endsWith('rain.mjs')) B.forEach(([title, start, end, walls, holes, ponds], i) => { const L = i + 1, only = +arg('only', 0); const [pk, pn] = arg('part', '0/1').split('/').map(Number); if (only ? only !== L : i % pn !== pk) return; ponds = fit(K, walls, holes, ponds); const bad = [...rules(K, start, end, walls, holes), ...wetRules(K, start, end, walls, holes, ponds)];
  if (arg('rules', 0)) { console.log(L, title, bad.join('; ') || 'ok'); return; } if (bad.length) throw new Error(`${title}: ${bad.join('; ')}`); const kz = 1 / squeeze(), wx = light3(L);
  const J = prove(K, L, [title, start, end, walls, holes], { id: 'r3-' + String(L).padStart(2, '0'), weather: wx, puddles: ponds.map((p) => [r2(p[0]), r2(p[1] * kz), r2(p[2])]), ...(L >= 10 ? { guide: 'none' } : {}) }, { run: 3, n: 30, tries: 5, grips: [1.05, 0.85, 0.65, 0.45, 0.33, 0.25, 0.18] } /* the bot does not know where the water lies: on a wet board it plans the whole ride with less grip until one run is clean */); if (!J) { console.log(L, title, ': NO CLEAN BOT RUN'); return; }
  J.info.adds = title; J.info.light = wx; save('run-3', L, J); say(L, J); });
