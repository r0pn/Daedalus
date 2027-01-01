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
const out = ([x, z], d = 4) => [x - Math.sign(x) * d, z - Math.sign(z) * d]; /* a start d mm out of its corner: a ball that sinks against two sides is a dead stop (the studio, Jan 1) */
const light5 = (n) => n <= 8 ? 'drizzle' : n <= 16 ? 'rain' : n <= 22 ? 'clearing' : 'golden'; /* grey wet morning, wet overcast, weak sun, low warm sun (the studio's arc in the engine's names) */
const over = (z) => z - T / 2 - G - HR - 0.1, under = (z) => z + T / 2 + G + HR + 0.1; /* a hole just over or just under a shelf at z */
const bagR = (z, len = 24) => [X - 6, X, r2((z - len / 2) * KZ), r2((z + len / 2) * KZ)]; /* a bag on the right side, stored measures */
// Kojima's review, Jan 1 (doc Gwa8j5VupBPbEmN4uwHXqg): a board is named after the belief it breaks, in the words the player would say arriving.
// number: [title, start, end, walls, holes, extra level fields]
export const B = {
  1: ['You know this board', BC, fC, [], []], /* run 1's first board, centre to centre. The belief: I have done this a hundred times, gently. Gently now sinks half way */
  2: ['Cut the corner', BL, fTR, [Rw(STUB, row(3))], []],
  3: ['Stop and line up', BL, fBR, [V(0, row(2), Z)], []],
  4: ['Push harder', BL, fTR, [Rw(36, row(2.5))], []], /* the finish sits in the pocket over the shelf */
  5: ['Corners are safe', BL, fBR, [V(0, row(2), Z)], [[hx, -hzN]]], /* the corner straight on from the top of the U: a ball that stalls over the post and lurches along the top wall ends there (beside the post's top it took every simulated try: that is everyone's line) */
  6: ['Take it slowly', out(BR), fTL, [Lw(STUB, row(4.5)), Rw(STUB, row(2.6))], [[7, over(row(2.6))]]], /* inside exit of the second corner, over the upper shelf's end */
  7: ['Brake early', out(BL), fTR, [V(-4, row(2.6), Z)], [[9, row(3.1)]]], /* inside the turn, beside the post's top; the lane is two balls wide so no wall crowds the opening line */
  8: ['Lean on the bag', BR, fTR, [], [[2, row(3)]], { bags: [bagR(row(3))] }], /* the bag sits on the line up the right side, the hole beside it */
  9: ['The U you know', TL, fTR, [V(0, -Z, row(4))], [[0, hz], [hx, row(5)]]],
  10: ['Walls keep you safe', BC, fTR, [V(-14 - T / 2, row(2.6), row(6)), V(14 + T / 2, row(2.6), row(6))], [], { tall: true }], /* the studio: a tall-walled lane two balls wide, standing free in the floor, then out to the finish. Slow down inside and you sink between walls */
  11: ['False shortcut', BL, fTR, [[-X, -26, row(4.2) - T / 2, row(4.2) + T / 2], [-6.5, 8, row(4.2) - T / 2, row(4.2) + T / 2], Lw(22, row(2.9))], [[-3, row(1.9)]]], /* a door near the start with a shelf right over it: two tight turns, then a hole where the second one throws you; the long way round by the right is open */
  12: ['Wall brake lies', BR, fTL, [Rw(STUB, row(3))], [[-2, under(row(3))]], { tall: true }], /* up the right side you park in the corner under the shelf; along its underside waits the hole. Cross the board before the corner */
  13: ['Thread it carefully', BC, fC, [], [[-hx, row(2.6)], [hx, row(3.6)]], { pegs: [[-4, r2(row(5) * KZ), 1.5], [4, r2(row(4.1) * KZ), 1.5], [-4, r2(row(3.2) * KZ), 1.5], [4, r2(row(2.3) * KZ), 1.5]] }], /* the dowels straddle the middle line, so no straight run passes them */
  14: ['Through the door', out(BL), fTR, [[-X, -26, row(4.4) - T / 2, row(4.4) + T / 2], [-3.5, 8, row(4.4) - T / 2, row(4.4) + T / 2], Rw(38, row(2.55))], [[hx, under(row(2.55))]], { tall: true }], /* the false shortcut's door, then a lane two balls high under the top side to the finish; the pocket under the lane's shelf holds a hole for the ball that goes up the right */
  15: ['Follow the lane', BC, fC, [V(0, row(2.9), row(5.6))], [[-hx, -hzN], [hx, -hzN]], { tall: true }], /* the studio: two lanes side by side, not a post to go round. A tall wall stands free in the middle; either lane runs straight at a corner hole, so a ball that stalls inside and lurches on falls, and the finish wants a turn inward at the lane's end */
  16: ['Straight through', out(BL), fTR, [], [[-14.75, row(4.5) - 21], [14.75, row(4.5) - 21]], { pegs: [[-21.5, r2(row(4.5) * KZ), 1.5], [0, r2(row(4.5) * KZ), 1.5], [21.5, r2(row(4.5) * KZ), 1.5]] }], /* two gaps of 1.4 balls, and 1.5 balls behind each a hole behind its outer half: shoot straight through on the outside and you fall, cut to the inside and you pass */
  17: ['Rest here', BC, fC, [[-10, 10, row(3.6) - T / 2, row(3.6) + T / 2]], [[-hx, row(2.2)], [hx, row(2.2)]], { bags: [[-10, 10, r2((row(3.6) + T / 2) * KZ), r2((row(3.6) + T / 2) * KZ + 7)]] }], /* a padded island: park under it, then out round either end, between the holes */
  18: ['Aim the pop', BL, fC, [Lw(24, row(4.8))], [[-18.6, row(4.8) - 26], [18.6, row(4.8) - 26]], { pegs: [[-12.7, r2((row(4.8) - 12) * KZ), 1.5], [12.7, r2((row(4.8) - 12) * KZ), 1.5]] }], /* two dowels 1.6 balls apart mark the channel's mouth (the studio: the aim must read as a gate) */ /* the studio, Jan 1: the run's signature. The start is a pocket under a shelf; round its end the ball stalls, and 26 mm on (1.9 balls, inside the measured jump of 1.4 to 2.4) two holes leave a channel 1.6 balls wide, in line with the finish. Point the board down the channel before the mud lets go */
  19: ['The long way is safe', BL, fTR, [[-X, -26, row(4.2) - T / 2, row(4.2) + T / 2], [-3.5, 8, row(4.2) - T / 2, row(4.2) + T / 2], Lw(22, row(2.9))], [[hx, row(4.9)], [hx - 9, row(3.2)]], { tall: true }], /* the act's exam betrays what board 11 taught. Same door, same shelf over it, but here the door is honest and the long way round by the right is the trap: two holes stand where a ball that stalls on the climb and lurches on will land */
  23: ['The bog', out(BR), fTL, [Lw(42, row(4.5)), Rw(42, row(2.6))], [], { cover: { mat: 'mud', sink: true, deep: 0.8, firm: [[-28, 26, 30, 44], [-28, -14, -6, 44], [-28, 28, -14, 0], [14, 28, -42, 0], [-28, 28, -42, -29]].map(([x0, x1, z0, z1]) => [x0, x1, r2(z0 * KZ), r2(z1 * KZ)]) } }], /* Kojima, Jan 1: the run's picture. Deep mud over the whole board and one firm line, drier and lighter, that follows the S round both shelves. No holes (Hana: sinking costs time, never the run). The firm line is where you may stop; cutting a corner across the deep is quicker, and a stall there sinks the ball to the rim */
};
if ((process.argv[1] || '').endsWith('mud.mjs')) for (const [key, [title, start, end, walls, holes, extra = {}]] of Object.entries(B)) { const n = +key, only = +arg('only', 0), [pk, pn] = arg('part', '0/1').split('/').map(Number); if (only ? only !== n : n % pn !== pk) continue;
  const bad = rules(K, start, end, walls, holes); if (arg('rules', 0)) { console.log(n, title, bad.join('; ') || 'ok'); continue; } if (bad.length) throw new Error(`${title}: ${bad.join('; ')}`);
  const J = prove(K, n, [title, start, end, walls, holes], { id: 'r5-' + String(n).padStart(2, '0'), cover: { mat: 'mud', sink: true }, weather: light5(n), ...extra }, { run: 5, n: 20, tries: 3, soft: 3 }); if (!J) { console.log(n, title, ': NO CLEAN BOT RUN'); continue; }
  save('run-5', n, J); say(n, J); }
