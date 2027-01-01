// Run 5, Mud: the studio's 23 boards (groove/bible/runs/run5-mud-23.md, Jan 1 2027). Rule of the run: keep moving. A ball that stops sinks
// (cover sink: under 40 mm/s for a second it settles and needs 2.5 degrees to break free). One 14 mm ball all run, mud over the whole board.
// Built here: acts 1, 2 and 4 (boards 1-9, 15-19). Not built: 10-14 and 23 (a rut only pays on floor the ball rolls twice, and a board with one
// start and one finish never sends it back: the studio is redrawing them), 20-22 (crust, ruts that stay between tries: not in the engine).
// At 14 mm a hole (14.8 mm across) fills a lane between two shelves, so holes sit in corners and at lane ends, where a ball that overshoots lands.
//   node levelgen/mud.mjs [--part k/n] [--only N] [--rules 1]   -> out/run-5/level-N.json
import { kit, prove, save, say, rules } from './hand.mjs';
import { squeeze } from './flow.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, r2 = (x) => +x.toFixed(2);
const K = kit(14, 4), { X, Z, HR, T, G, side, hx, hz, hzN, fzT, row, L: Lw, Rw, V, BL, BR, BC, TL, fTL, fTR, fBR, fC } = K, KZ = 1 / squeeze(), STUB = 45.5; /* STUB: a shelf 70% across, the gap 1.4 balls */
const light5 = (n) => n <= 8 ? 'drizzle' : n <= 16 ? 'rain' : n <= 22 ? 'clearing' : 'golden'; /* grey wet morning, wet overcast, weak sun, low warm sun (the studio's arc in the engine's names) */
const over = (z) => z - T / 2 - G - HR - 0.1, under = (z) => z + T / 2 + G + HR + 0.1; /* a hole just over or just under a shelf at z */
const bagR = (z, len = 24) => [X - 6, X, r2((z - len / 2) * KZ), r2((z + len / 2) * KZ)]; /* a bag on the right side, stored measures */
// number: [title, start, end, walls, holes, extra level fields]
export const B = {
  1: ['First mud', BL, fTR, [], []],
  2: ['The wide arc', BL, fTR, [Rw(STUB, row(3))], []],
  3: ["Don't stop", BL, fBR, [V(0, row(2), Z)], []],
  4: ['The lurch', BL, fTR, [Rw(36, row(2.5))], []], /* the finish sits in the pocket over the shelf */
  5: ['Lurch into a hole', BL, fBR, [V(0, row(2), Z)], [[hx, -hzN]]], /* the corner straight on from the top of the U: a ball that stalls over the post and lurches along the top wall ends there (beside the post's top it took every simulated try: that is everyone's line) */
  6: ['Two stalls', BR, fTL, [Lw(STUB, row(4.5)), Rw(STUB, row(2.6))], [[7, over(row(2.6))]]], /* inside exit of the second corner, over the upper shelf's end */
  7: ['Brake too hard', BL, fTR, [V(-10, row(2.6), Z)], [[3, row(2.7)]]], /* inside the turn, beside the post's top */
  8: ['Bag in the mud', BR, fTR, [], [[2, row(3)]], { bags: [bagR(row(3))] }], /* the bag sits on the line up the right side, the hole beside it */
  9: ['The mud U', TL, fTR, [V(0, -Z, row(4))], [[0, hz], [hx, row(5)]]],
  10: ['Narrow mud', BL, fTR, [V(-X + 28 + T / 2, row(2.3), Z)], [], { tall: true }], /* a lane two balls wide up the left */
  11: ['False shortcut', BL, fTR, [[-X, -26, row(4.2) - T / 2, row(4.2) + T / 2], [-6.5, 8, row(4.2) - T / 2, row(4.2) + T / 2], Lw(22, row(2.9))], [[-3, row(1.9)]]], /* a door near the start with a shelf right over it: two tight turns, then a hole where the second one throws you; the long way round by the right is open */
  12: ['Wall brake lies', BR, fTL, [Rw(STUB, row(3))], [[-2, under(row(3))]], { tall: true }], /* up the right side you park in the corner under the shelf; along its underside waits the hole. Cross the board before the corner */
  13: ['Dowel slalom', BC, fC, [], [[-hx, row(2.6)], [hx, row(3.6)]], { pegs: [[-4, r2(row(5) * KZ), 1.5], [4, r2(row(4.1) * KZ), 1.5], [-4, r2(row(3.2) * KZ), 1.5], [4, r2(row(2.3) * KZ), 1.5]] }], /* the dowels straddle the middle line, so no straight run passes them */
  14: ['Stall exam', BL, fTR, [V(-X + 28 + T / 2, row(3.2), Z)], [[hx, row(4.2)]], { tall: true, pegs: [[6, r2(row(2.1) * KZ), 1.5], [19, r2(row(2.9) * KZ), 1.5]] }], /* the narrow lane, then a dowel pair to thread on the way home, a hole below for the ball that runs wide */
  15: ['Tall walls', TL, fTR, [V(0, -Z, row(4.6))], [[-hx, hz]], { tall: true }], /* the lane's end: a ball that lurches straight on down the left lane */
  16: ['Dowel gate', BL, fTR, [], [], { pegs: [[-21.5, r2(row(3) * KZ), 1.5], [0, r2(row(3) * KZ), 1.5], [21.5, r2(row(3) * KZ), 1.5]] }], /* two gaps of 1.4 balls */
  17: ['Bags and holes', BC, fC, [[-10, 10, row(3.6) - T / 2, row(3.6) + T / 2]], [[-hx, row(2.2)], [hx, row(2.2)]], { bags: [[-10, 10, r2((row(3.6) + T / 2) * KZ), r2((row(3.6) + T / 2) * KZ + 7)]] }], /* a padded island: park under it, then out round either end, between the holes */
  18: ['Aim the pop', BL, fC, [Lw(24, row(4.8))], [[-18.6, row(4.8) - 26], [18.6, row(4.8) - 26]]], /* the studio, Jan 1: the run's signature. The start is a pocket under a shelf; round its end the ball stalls, and 26 mm on (1.9 balls, inside the measured jump of 1.4 to 2.4) two holes leave a channel 1.6 balls wide, in line with the finish. Point the board down the channel before the mud lets go */
  19: ['Walls and holes exam', TL, fTR, [V(0, -Z, row(4.5))], [[-hx, hz], [0, hz], [hx, hz]], { tall: true, pegs: [[10.5, r2(row(2.8) * KZ), 1.5]] }], /* the U over a row of three holes, then a dowel narrows the lane home */
  23: ['Keep moving', BL, fTR, [[-X, -26, row(4.4) - T / 2, row(4.4) + T / 2], [-6.5, 8, row(4.4) - T / 2, row(4.4) + T / 2], Rw(STUB, row(2.6))], [[-hx, -hzN], [hx, under(row(2.6))]], { bags: [[-4, 20, r2((row(2.6) + T / 2) * KZ), r2((row(2.6) + T / 2) * KZ + 7)]] }], /* short: straight up the left through two doors in line, the corner hole waits for the ball that lurches on; long: round by the right, where a bag under the shelf parks you and the pocket beside it holds a hole */
};
if ((process.argv[1] || '').endsWith('mud.mjs')) for (const [key, [title, start, end, walls, holes, extra = {}]] of Object.entries(B)) { const n = +key, only = +arg('only', 0), [pk, pn] = arg('part', '0/1').split('/').map(Number); if (only ? only !== n : n % pn !== pk) continue;
  const bad = rules(K, start, end, walls, holes); if (arg('rules', 0)) { console.log(n, title, bad.join('; ') || 'ok'); continue; } if (bad.length) throw new Error(`${title}: ${bad.join('; ')}`);
  const J = prove(K, n, [title, start, end, walls, holes], { id: 'r5-' + String(n).padStart(2, '0'), cover: { mat: 'mud', sink: true }, weather: light5(n), ...extra }, { run: 5, n: 20, tries: 3, soft: 3 }); if (!J) { console.log(n, title, ': NO CLEAN BOT RUN'); continue; }
  save('run-5', n, J); say(n, J); }
