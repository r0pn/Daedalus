// Run 1 on an 18 mm ball (robert Dec 29: "bigger than 16 for the first run. emphasis on the ball, simple gestures").
// The box is 3.6 by 7.8 balls: a board is ONE gesture. Hand-composed set, each proven by the author bot and measured by the crowd.
//   node levelgen/big18.mjs [dir]   -> out/<dir>/level-N.json (default run-18)
import fs from 'fs';
import { kit, prove, save, say, outDir } from './hand.mjs';
const K = kit(+(process.env.BALL || 18)), { BALL, HR, Z, G, SH, side, cz, hx, hz, L, Rw, V, BL, BR, TL, fTL, fTR, fBR, fC, row } = K;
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
const name = process.argv[2] || 'run-18'; fs.rmSync(outDir(name), { recursive: true, force: true }); let n = 1;
for (const b of B) { const J = prove(K, n, b, { id: 'b18-' + n }); if (!J) { console.log(b[0], ': NO CLEAN BOT RUN'); continue; } save(name, n, J); say(n, J); n++; }
