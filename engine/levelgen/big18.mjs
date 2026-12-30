// Run 1 on an 18 mm ball (robert Dec 29: "bigger than 16 for the first run. emphasis on the ball, simple gestures").
// The box is 3.6 by 7.8 balls: a board is ONE gesture. Hand-composed set, each proven by the author bot and measured by the crowd.
//   node levelgen/big18.mjs [dir]   -> out/<dir>/level-N.json (default run-18)
import fs from 'fs';
import { kit, prove, save, say, outDir } from './hand.mjs';
const K = kit(+(process.env.BALL || 18)), { BALL, HR, Z, G, T, SH, RING, side, cx, cz, hx, hz, L, Rw, V, BL, BR, TL, fTL, fTR, fBR, fC, row } = K, U = [cx / Math.hypot(cx, cz), -cz / Math.hypot(cx, cz)]; /* U: the direction from the bottom-left corner through the centre */
// The designers' list (groove/bible/run1-18mm-levels-1229.md, Kojima + Miyamoto lenses): 18 gestures in three acts, then five remixes that join two taught ones.
const B = [
  ['Rail', BL, fTL, [], []],
  ['Diagonal', BL, fTR, [], []],
  ['Swerve', BL, fTL, [L(SH, row(4))], []],
  ['S', BL, fTR, [L(40, row(5)), Rw(40, row(3))], []], /* robert Dec 29: start under the lower stub, finish over the upper one, so both must be rounded; the stubs reach past the middle (1.4 balls left to pass) so the ball swings fully across twice */
  ['Round the hole', BL, fTR, [], [[0, 0]]],
  ['R1 Broken rail', BL, fTL, [], [[-hx, 0]]],
  ['Corners lie', [0, cz], [0, -hz + 2 * HR + RING], [], [[-hx, -hz], [0, -hz], [hx, -hz]]], /* three holes along the top, the finish one ring short of them: arrive fast and you are gone */
  ['Shelf', BL, fC, [L(SH, row(6))], [[side, row(4)]]],
  ['R2 Swerve into the lie', BL, fTL, [L(SH, row(4))], [[hx, -hz]]],
  ['U-turn', BL, fBR, [V(0, row(2), Z)], []],
  ['Zigzag', BL, fTL, [L(SH, row(6)), Rw(SH, row(4)), L(SH, row(2))], []],
  ['Squeeze', BL, fTL, [L(19, 0)], [[hx, 0]]], /* up the left side, out to the gap in the middle and back: not the diagonal again */
  ['R3 Squeezed U', BL, fBR, [V(0, -Z + 1.6 * BALL + 2 * HR + G, Z)], [[0, -Z + 1.6 * BALL + HR]]],
  ['U-turn over a hole', BL, fBR, [V(0, -22, Z)], [[0, -hz]]],
  ['Slalom', BR, fTL, [], [[-side, row(5)], [side, row(3.5)], [-side, row(2) + 12]]],
  ['Bank', BR, [-side, -hz + 2], [L(30, -36)], []],
  ['R4 Slalom to the bank', BR, [-side, -hz + 2], [L(30, -36)], [[side, row(5)], [-side, row(3) + 4]]],
  ['The door', BL, fTR, [L(18, 0), Rw(18, 0)], [[0, row(2) + 5]]], /* two stubs leave a door of 1.6 balls; the hole waits straight behind it */
  ['Stop in the open', BL, [0, 0], [], [[U[0] * (2 * HR + RING), U[1] * (2 * HR + RING)]]], /* the finish in the middle of nothing, a hole one ring behind it on your line: brake or fall */
  ['Pocket', BR, [side, 16], [Rw(SH, 34)], [[side, row(2) + 6]]], /* a hole above the pocket takes the ball that comes round too fast */
  ['R5 Pocket at the hairpin', TL, [side, 26 - T / 2 - RING - HR], [V(0, -Z, 0), Rw(18, 26)], [[hx, 26 + T / 2 + 1.5 + HR]]], /* round the wall end and up into the pocket on its shelf; miss it and the hole under the shelf is next */
  ['Long way round', TL, fTR, [V(0, -Z, 22)], [[-hx, hz - 18], [hx, hz - 18]]],
  ['Exam', BL, fTR, [L(SH, row(5)), Rw(SH, row(3))], [[hx, hz], [-hx, 0], [-hx, -hz]]],
];
const name = process.argv[2] || 'run-18'; fs.rmSync(outDir(name), { recursive: true, force: true }); let n = 1;
for (const b of B) { const J = prove(K, n, b, { id: 'b18-' + n }); if (!J) { console.log(b[0], ': NO CLEAN BOT RUN'); continue; } save(name, n, J); say(n, J); n++; }
