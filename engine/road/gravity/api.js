// What a track generator needs from the gravity run, in one place. Nothing here draws.
//   spec: a list of ['s', length, slope], ['t', degrees (>0 turns right), radius, slope], ['gate'].
//         Lengths and radii in mm. slope = mm of drop per 100 mm travelled; negative climbs. Gates cut the track into sectors.
//   The shape is fixed by GR in rules.js: a flat floor 2*GR.W wide, a quarter pipe (radius GR.Rw) at each edge, a kerb to GR.kerb
//   degrees, and a wall to GR.wall degrees on the outside of any bend tighter than 1/GR.wallK (the build sets it from the curvature:
//   the banking is not written in the spec).
//   ['sides', left, right] changes the sides from there on: 'tall' (half pipe wall 270 high, to ride high), 'flat' (an upright board 70 high, no curl:
//   the ball cannot ride it and rubbing along it costs speed), 'kerb', 'wall', or null for the automatic shape. Shapes blend over 500 mm. ['sides', null, null] ends it. Bends ease in over GR.ease mm. Rolling rule: the maze's (5/7 of a push moves the ball).
//   Keep radii >= 600 (well over GR.W + GR.Rw) and the track from passing within 2*(GR.W+GR.Rw)+30 of itself unless 230 mm apart in height.
import { GR, buildTrack, makeGRun, releaseG, gTick, makeGBot } from './rules.js';
export { GR, buildTrack, makeGBot };
export const BOTS = { author: {}, nobody: { none: true }, outside: { inside: -1 }, brakes: { noLean: true, look: 0.9, climb: 74 },
  // a beginner's hand (Mac check, Dec 30): leans a quarter of a second late, only half way, and never brakes. Every track must let it get down.
  sloppy: { noBrake: true, half: 0.5, late: 0.25 } };
// too close to itself? returns the number of offending sample pairs (0 = fine)
export function selfCross(track) { const S = track.S; let n = 0; for (let i = 0; i < S.length; i += 20) for (let j = i + 600; j < S.length; j += 20) if (Math.hypot(S[i].x - S[j].x, S[i].z - S[j].z) < 2 * (GR.W + GR.Rw) + 30 && Math.abs(S[i].y - S[j].y) < 230) n++; return n; }
// One bot rides one track. who: a key of BOTS or an options object for makeGBot. Returns what a generator tunes on.
export function ride(track, who = 'author', maxS = 180) { const run = makeGRun(track), W = typeof who === 'string' ? BOTS[who] : who, bot = makeGBot(track, W), offAt = [], Qd = [], lateN = Math.round((W.late || 0) * 240); releaseG(run); let n = 0;
  while (run.state !== 'won' && n++ < 240 * maxS) { let [l, b] = bot.input(run); const o = run.offs; if (lateN) { Qd.push(l); l = Qd.length > lateN ? Qd.shift() : 0; } l *= W.half ?? 1; gTick(run, l, b); if (run.offs > o) offAt.push(run.offAt * GR.ds); run.fx.length = 0; run.events.length = 0; }
  return { finished: run.state === 'won', time: run.t, splits: run.splits.slice(), top: run.top, offs: run.offs, offAt, air: run.airT, wall: run.wallT, board: run.boardT, highest: run.phiMax * 180 / Math.PI, braking: run.brakeT }; }
// A whole report for a spec: builds it, checks it against itself, rides the four bots.
export function report(spec) { const track = buildTrack(spec), r = { length: track.length, drop: track.drop, gates: track.gates.map((g) => g * GR.ds), selfCross: selfCross(track) }; for (const k of Object.keys(BOTS)) r[k] = ride(track, k); return r; }
