// Run 2, levels 1 to 9, hand-composed after robert's notes of Dec 29 (levels 10 to 23 are composed by composer.mjs).
// The ball starts at run 1's 18 mm and shrinks every level (composer.mjs ask2); the boards breathe with it.
// Puddles go on the bot's own braking points from level 4 (visits.mjs), one per board here.
//   node levelgen/run2.mjs [--only N]   -> out/run-2/level-N.json
import { kit, prove, save, say } from './hand.mjs';
import { ask2, wet2 } from './composer.mjs';
import { puddlesFor } from './visits.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
// [title, board(K) -> [start, end, walls, holes]]; a stub here leaves 1.7 balls to pass: far(K) is its length
const far = (K) => K.W - 1.7 * K.BALL, over = (K, z) => z - K.T / 2 - 0.3 * K.BALL - K.HR; /* over: a finish resting just above a wall at height z */
export const B = [
  ['The shelf', (K) => [[0, K.cz], K.fTR, [K.Rw(far(K), K.row(3))], []]], /* the bag hangs under the shelf, where the first straight roll hits (runs.mjs) */
  ['Not the corner', (K) => [[0, K.cz], [8, over(K, K.row(3))], [K.Rw(far(K), K.row(3))], []]], /* robert: the exit not in the corner, so that following the wall does not find it */
  ['Two wrong corners', (K) => [[0, K.cz], [8, over(K, K.row(3))], [K.Rw(far(K), K.row(3))], [[K.hx, -K.hz], [K.hx, K.row(3) + K.T / 2 + K.G + K.HR]]]], /* a hole in each corner a wall-follower ends in */
  ['Zig and zag', (K) => [K.BR, K.fC, [K.Rw(far(K), K.row(6.4)), K.L(far(K), K.row(5.2))], [[0.6 * K.side, K.row(2.2)]]]],
  ['Zig, zag and a trap', (K) => [K.BR, K.fC, [K.Rw(far(K), K.row(6.4)), K.L(far(K), K.row(5.2))], [[0.6 * K.side, K.row(2.2)], [2, K.row(3.6)]]]], /* robert: the new hole further left, where it bothers */
  ['The long U', (K) => [K.TL, K.fTR, [K.V(0, -K.Z, 22)], [[-K.hx, K.hz - 14], [K.hx, K.hz - 14]]]], /* his favourite of run 1, on a smaller ball: the old board 6 added nothing */
  ['Three shelves', (K) => [K.BL, K.fTL, [K.L(far(K), K.row(6)), K.Rw(far(K), K.row(4)), K.L(far(K), K.row(2))], [[K.hx, K.row(5)], [-K.hx, K.row(3)]]]], /* a hole in each dead corner: overshoot a shelf and you are in it */
  ['Three shelves, one more corner', (K) => [K.BL, K.fTL, [K.L(far(K), K.row(6)), K.Rw(far(K), K.row(4)), K.L(far(K), K.row(2))], [[K.hx, K.row(5)], [-K.hx, K.row(3)], [K.hx, -K.hz]]]],
  ['Pool', (K) => [K.BL, K.fTR, [], [[-K.side + 4, K.row(3)], [0, K.row(4)], [K.side - 4, K.row(5)], [0, K.row(2)]]]], /* holes across every straight line: bank off a wall (robert liked that on the old 15) */
  ['Three lanes', (K) => [K.BL, K.fTR, [K.V(-K.X / 3, -30, K.Z), K.V(K.X / 3, -K.Z, 30)], [[0, -K.hz], [K.hx, K.hz]]]], /* up, down, up: a hole in each corner the turn throws you at */
  ['Three lanes back', (K) => [K.BR, K.fTL, [K.V(K.X / 3, -30, K.Z), K.V(-K.X / 3, -K.Z, 30)], [[0, -K.hz], [-K.hx, K.hz], [-4, -12], [4, 14]]]], /* mirrored, with two holes to weave past in the middle lane */
];
function* wet(level, L) { for (const clear of [2, 1, 0.5]) { level.puddles = puddlesFor(level, wet2(L), { max: 1, clear }); if (level.puddles.length) yield () => level.puddles.pop(); } delete level.puddles; } /* nearer the holes only when nothing else fits */
if (process.argv[1].endsWith('run2.mjs')) B.forEach(([title, make], i) => { const L = i + 1, only = +arg('only', 0); if (only && only !== L) return; const K = kit(ask2(L).ball);
  const J = prove(K, L, [title, ...make(K)], { id: 'r2-' + String(L).padStart(2, '0'), weather: 'rain' }, { run: 2, dress: L >= 4 ? (lv) => wet(lv, L) : null }); if (!J) { console.log(L, title, ': NO CLEAN BOT RUN'); return; }
  J.info.adds = `${K.BALL} mm · ${title}`; save('run-2', L, J); say(L, J); console.log('   puddles', JSON.stringify(J.level.puddles || [])); });
