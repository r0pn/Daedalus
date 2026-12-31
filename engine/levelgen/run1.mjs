// Run 1: 23 one-gesture boards at 18 mm, hand-composed on the board as shown (hand.mjs), after robert's first-release notes of Dec 30.
// Strategy (a Kojima lens and a Trackmania lens):
//   - one new thing per board, readable at a glance; the next board twists the one before (a hole where the wall was, the same turn with a trap);
//   - every board is a time attack: there is a safe line and a tighter, quicker one past a hole or a wall end; the medals reward the tight one;
//   - nothing is a trick of the picture: no hole beside the finish, no hole or ring near a wall, the finish clear of the header;
//   - the last board is the first one again, lined with holes: it looks the easiest and needs the steadiest hand.
//   node levelgen/run1.mjs [--only N] [--out run-1]   -> out/run-1/level-N.json
import { kit, prove, save, say, rules } from './hand.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const K = kit(18), { X, Z, SH, HR, side, hx, hz, hzN, fzT, L, Rw, V, BL, BR, BC, TL, fTL, fTR, fBR, fC, row } = K, DOOR = 27, post = (top) => V(0, top, Z); /* DOOR: a gap of a ball and a half; post: a wall up the middle from the bottom */
export const B = [
  ['Straight', BC, fC, [], []],
  ['Diagonal', BL, fTR, [], []],
  ['Swerve', BL, fTL, [L(SH, row(4))], []],
  ['S', BL, fTR, [L(SH, row(5)), Rw(SH, row(3))], []],
  ['Round the hole', BC, fC, [], [[0, 6]]],
  ['The door', BL, fTL, [L((2 * X - DOOR) / 2, 4), Rw((2 * X - DOOR) / 2, 4)], []], /* two stubs face each other: line up with the gap (robert: the old 6 was 3 again) */
  ['Shelf', BL, fTR, [L(SH, row(6))], [[hx, -3]]],
  ['U-turn', BL, fBR, [post(-Z + 31)], []],
  ['Esses', BL, fTR, [L(26, 26), Rw(26, 4), L(26, -18)], []], /* three short stubs from alternate sides: no straight way through, a quick left-right-left */
  ['Squeeze', BL, fTL, [L(19, 0)], [[hx - 5, 0]]], /* between the stub's end and a hole (robert: the hole more to the left) */
  ['Squeezed U', BL, fBR, [post(-7.5)], [[0, -7.5 - K.CLEAR - HR]]], /* a hole stands on the post: the turn goes over it (robert: the hole a bit higher) */
  ['U-turn over a hole', BL, fBR, [post(-4)], [[0, -35]]], /* the same turn, the hole now hangs from the top: the turn goes under it (robert: a bit lower) */
  ['Between two holes', BL, fTR, [], [[5, 18], [-11, -8]]], /* the diagonal of board 2 with a hole on each side of it (at 18 mm one hole cannot shut a side: holes flank a line, walls bend it) */
  ['Bank', BR, fTL, [L(SH, -12)], [[hx - 0.6, -hzN + 0.6]]], /* up the right side and left along the top; the corner straight ahead is a hole (robert: the old one was too easy) */
  ['Holes on the bank', BR, fTL, [L(SH, -12)], [[hx, 14], [12, -hzN]]], /* robert Dec 31: 'too easy. holes don't bother.' Now they sit on the bank itself: one on the right side, one on the top wall, so the ball has to leave the wall twice */
  ['Door and hole', BL, fTL, [L((2 * X - DOOR) / 2, 4), Rw((2 * X - DOOR) / 2, 4)], [[9, -12]]], /* straight on through the door is a hole */
  ['Pocket', BR, [side, 10 - K.T / 2 - 5 - HR], [Rw(SH, 10)], [[-hx + 6, -hzN + 12]]], /* the finish rests on a shelf: come in slowly; too fast up the left ends in the corner */
  ['Long way round', TL, fTR, [V(0, -Z, 14)], [[-hx, hz - 1.6], [hx, hz - 1.6]]],
  ['Late apex', BL, fTR, [Rw(28.5, row(3))], []], /* a stub from the right hangs over the fast diagonal: turn in late, round its end (the studio's Trackmania lens) */
  ['Door, then shelf', BL, fTR, [L((2 * X - DOOR) / 2, 18), Rw((2 * X - DOOR) / 2, 18), Rw(SH, -10)], [[-hx + 0.6, -hzN + 0.6]]], /* through the door, left round the shelf, right to the finish; straight on is the corner hole */
  ['Two doors and a corner', BR, fTL, [L(6, 18), Rw(2 * X - 6 - DOOR, 18), L(2 * X - 6 - DOOR, -10), Rw(6, -10)], [[hx - 2.1, -hzN + 2.1]]], /* the first door on the left, the second on the right; straight on through the second is a hole */
  ['Exam', BL, fTR, [L(SH, row(5)), Rw(SH, row(3))], [[-hx, -33.5], [hx, hz]]],
  ['The straight', BC, fC, [], [[-8.6, 24], [hx, 24], [-hx, -4], [8.6, -4]]], /* robert Dec 31: 'stagger a bit more the zigzag ... you can solve it by going straight'. Two gates now, one open 1 to 8 mm right of the middle, the next 1 to 8 mm left: no straight line passes both. Four holes, not six: drawn on the day holes had to keep 7 mm apart, when a third pair did not fit; kept, the two gates are the board */ /* board 1 again, between six holes: it looks the easiest (robert: 'seem super easy but the path is hard, maybe no wall') */
];
if (process.argv[1].endsWith('run1.mjs')) { const only = +arg('only', 0), out = arg('out', 'run-1'); if (arg('rules', 0)) { B.forEach(([t, s, e, w, h], i) => { const bad = rules(K, s, e, w, h); if (bad.length) console.log(i + 1, t, ':', bad.join('; ')); }); process.exit(0); }
  B.forEach((b, i) => { const n = i + 1; if (only && only !== n) return; const J = prove(K, n, b, { id: 'r1-' + String(n).padStart(2, '0') }, { run: 1, n: 40 }); if (!J) { console.log(n, b[0], ': NO CLEAN BOT RUN'); return; } save(out, n, J); say(n, J); }); }
