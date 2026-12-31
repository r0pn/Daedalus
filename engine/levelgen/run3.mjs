// Run 3, the weather run: the designers' 23 boards (groove/bible/run3-levels-1230.md), built on what the engine has today:
// one ground over the whole board (mud, sand or snow as a layer, ice as the floor, snow on ice), and a weather recipe.
// What the sketch asks and the engine lacks is written beside each board as `gap`, and listed on the sheet.
//   node levelgen/run3.mjs [--part k/n] [--only N]   -> out/run-3/level-N.json
import { traces, visitMap, addHot } from './visits.mjs';
import { kit, prove, save, say } from './hand.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const MUD = { K: kit(14, 4), own: { cover: { mat: 'mud' }, weather: 'clearing' } }, SAND = { K: kit(13, 4), own: { cover: { mat: 'sand' }, weather: 'sand' } }, ICE = { K: kit(12), own: { floor: 'ice', weather: 'dusk' } },
  SNOW = { K: kit(10, 4), own: { cover: { mat: 'snow' }, weather: 'snow' } };
// [ground, title, board(K) -> [start, end, walls, holes], gap]
// Holes from the drift on the board's own ground (the studio, Dec 30): simulated first tries ride the board without holes, and the holes go
// where a good share of them strays (never on the line everyone takes). As many holes as the design had, at least one. Each is proven by the bot.
function drift(level, ok) { const want = Math.max(1, level.holes.length), old = level.holes, T = traces(level, 16); if (!T) return; const M = visitMap(T, level.end[2] * 0.8); level.holes = [];
  if (!addHot(level, M, 0.05, ok, { max: want })) { level.holes = old; ok(); } }
export const B = [
  [MUD, 'Meet the mud', (K) => [K.BL, K.fTR, [], []], ''],
  [MUD, 'Sinking', (K) => [K.BL, K.fTR, [K.Rw(K.SH, K.row(4))], []], 'mud is one depth everywhere: the corner pocket is not deeper'],
  [MUD, 'Dry stripe', (K) => [K.BL, K.fTL, [], [[0, K.row(3)]]], 'no crust: the false stripe is a plain hole at its end; no chalk token'],
  [MUD, 'Mud and wood', (K) => [K.BL, K.fTR, [], [[K.side, K.row(6)], [-K.side, K.row(4)]]], 'no ground patches: mud covers the whole board; no chalk token'],
  [MUD, 'Mud exam', (K) => [K.TL, K.fTR, [K.V(-8, -K.Z, 22)], [[K.hx, K.row(3)], [K.hx, K.row(5)]]], 'mud is one depth everywhere'],
  [SAND, 'Meet the sand', (K) => [K.BL, K.fTR, [], []], ''],
  [SAND, 'The pile', (K) => [K.BL, [0, K.row(2)], [], []], 'the finish is not in a dip'],
  [SAND, 'Wind lines', (K) => [K.BL, K.fTR, [], [[K.side, K.row(3)]]], 'no ripples and no deep patch: a hole stands where the deep patch is; no lid token'],
  [SAND, 'Sand and wood', (K) => [K.BL, K.fTR, [K.V(-6, K.row(3), K.Z)], [[0, -K.hzN], [K.side, K.row(3) + 6], [8, K.row(5)]]], 'no ground patches: sand covers the whole board; no lid token'],
  [SAND, 'Sand exam', (K) => [K.BL, K.fTL, [K.L(K.SH, K.row(5)), K.Rw(K.SH, K.row(3))], []], ''],
  [ICE, 'Meet the ice', (K) => [K.BL, K.fTR, [], []], ''],
  [ICE, 'No brakes', (K) => [K.BL, [0, K.row(3)], [], [[K.side, K.row(2)], [-K.side, K.row(2)]]], ''],
  [ICE, 'Black ice', (K) => [K.BR, K.fTR, [], [[K.side, K.row(3)]]], 'one kind of ice only: no frost patch that grips; no grit token'],
  [ICE, 'Ice and wood', (K) => [K.BL, K.fBR, [K.V(0, K.row(2.5), K.Z)], [[-K.hx, -K.hzN], [K.hx, -K.hzN]]], 'no ground patches: the whole floor is ice'],
  [ICE, 'Ice exam (pool)', (K) => [K.BL, K.fTR, [], [[-K.side + 4, K.row(3)], [0, K.row(4)], [K.side - 4, K.row(5)]]], ''],
  [SNOW, 'Meet the snow', (K) => [K.BL, K.fTR, [], []], ''],
  [SNOW, 'Too big', (K) => [K.BL, K.fBR, [K.V(0, K.row(2), K.Z), K.Rw(12, K.row(5))], []], 'a snowed-up ball still fits the finish'],
  [SNOW, 'Swept path', (K) => [[0, K.cz], K.fC, [], [[0, K.row(4)]]], /* one hole on the straight line (two left 10% of simulated first tries) */ 'no swept line and no buried holes: the holes on the straight line are in plain sight; no salt token'],
  [SNOW, 'Snow and ice', (K) => [K.BL, K.fTR, [], [[-K.hx, -K.hzN], [2, -K.hzN]]], 'the engine takes no layer on an iced floor: snow on wood, no slide'],
  [SNOW, 'Snow exam', (K) => [K.BL, K.fTL, [K.L(K.SH, K.row(6)), K.Rw(K.SH, K.row(4)), K.L(K.SH, K.row(2.5))], [[K.hx, K.row(5)], [-K.hx, K.row(3.4)]]], 'a snowed-up ball still fits the finish'], /* Dec 30: top shelf and its hole lowered, the finish ring and the hole keep their floor */
  [{ K: kit(12), own: { floor: 'ice', weather: 'dawn' } }, 'Frozen ruts', (K) => [K.BL, K.fTR, [], [[0, K.row(2.5)], [0, K.row(4)], [0, K.row(5.5)]]], 'no ruts: plain ice with the holes down the middle'],
  [SNOW, 'Thaw', (K) => [K.BL, K.fTL, [K.L(24, K.row(6)), K.Rw(24, K.row(2)), [-9, 9, K.row(4) - K.T / 2, K.row(4) + K.T / 2]], [[K.hx, K.row(5)], [-K.hx, K.row(3) + 4], [K.hx, -K.hzN], [K.hx, K.row(6.6)], [0, K.row(5)]]], 'one layer only: snow without the mud under it'],
  [SNOW, 'The day', (K) => [K.BL, K.fTR, [K.L(K.SH, K.row(5.5)), K.Rw(K.SH, K.row(3))], [[K.hx, K.row(4.5)], [-K.hx, K.row(2)], [0, K.row(6.5)]]], 'no quarters of four grounds and no weather that follows the ball: snow over the whole board'],
];
const [pk, pn] = arg('part', '0/1').split('/').map(Number), only = +arg('only', 0);
const KEEP = [1, 6, 16, 7, 10]; /* boards whose holes stay as drawn: the three 'meet the ground' boards have none; on The pile and Sand exam a drift hole left 10% and 30% of simulated players finishing (45% and 25% the night before, when the files were put back by hand: now the rule is here) */
if ((process.argv[1] || '').endsWith('run3.mjs')) B.forEach(([Gd, name, make, gap], i) => { const title = gap ? name + ' (stand-in)' : name; /* a board whose design the engine cannot build yet says so in its name */ const n = i + 1; if (only ? n !== only : i % pn !== pk) return; const t0 = Date.now(), slow = !!Gd.own.cover;
  const J = prove(Gd.K, n, [title, ...make(Gd.K)], { id: 'r3-' + String(n).padStart(2, '0'), ...Gd.own }, { run: 3, n: slow ? 20 : 60, tries: slow ? 3 : 10, soft: 3, rework: Gd.own.cover && !KEEP.includes(n) ? drift : null }); if (!J) { console.log(n, title, ': NO CLEAN BOT RUN'); return; }
  save('run-ground', n, J); say(n, J); console.error(n, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); });
