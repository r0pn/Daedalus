// The last level: several floors, one ball, and sand that comes down after it. Rules only, no drawing; runs in node.
// Each floor is an ordinary run of the engine (rules/run.js): the same ball, the same walls, the same tilt.
// What this file adds: the sand on each floor (last/sand.js), the cracks in the ceiling that follow the ball,
// the fall from floor to floor, walls that fail (last/walls.js), burial, and the way out.
import { makeRun, start, tick, STEP } from '../rules/run.js';
import { makeMazes, FLOORS, WEAK_H, CX, cellX, cellZ } from './maze.js';
import { makeSand } from './sand.js';
import { stepWalls, stepPieces } from './walls.js';

export const RULE = {
  lag: [1.2, 1.1, 1.0, 0.9, 0.8],   // the ceiling cracks where the ball was this many seconds ago, by floor ...
  tighten: 0.2,        // ... less this much for every second spent on the floor, down to nothing: linger and it opens over your head
  every: 0.5,         // a new crack this often
  rate: [450, 500, 550, 600, 650],   // mm3 a second through one crack, by floor
  dur: 12,             // seconds a crack pours
  grace: 1.2,          // seconds of quiet at the very start, and after each landing
  bury: 1.25,          // buried when the sand round the ball stands this many ball radii deep ...
  hold: 0.3,           // ... for this long
  drag: 9,             // slowing in sand, per second, per ball radius of depth
  glue: 26,            // what a thin wall can take (mm2: difference of the squares of the sand depth on its two sides)
};

export function makeGame(aspect, opt = {}) {
  const R = { ...RULE, ...opt }, M = makeMazes(opt.seed), G = { R, M, floors: [], f: 0, t: 0, n: 0, state: 'ready', events: [], deaths: 0, trail: [], lastCrack: 0, quiet: R.grace, deep: 0, cover: 0, fallT: 0, floorT: 0 };
  M.floors.forEach((fl, f) => { const run = makeRun(fl.level, aspect), board = run.board, zs = board.zs;
    board.walls.forEach((w, i) => { if (i >= fl.nStrong && !w.outer) { w.weak = true; w.h = WEAK_H; } });
    const sand = makeSand(board, { keepEnd: f === FLOORS - 1 }), floorMat = board.matAt.bind(board), slow = {};
    // the ball stays on the wood and ploughs through the sand: the deeper, the slower
    board.matAt = (x, z, ball) => { const F = floorMat(x, z, ball); if (!ball) return F; const d = sand.cover(x, z, ball.r) / ball.r; if (d < 0.08) return F; Object.assign(slow, F); slow.roll = F.roll + 0.012 * Math.min(1, d); slow.drag = (F.drag || 0) + R.drag * d; return slow; };
    G.floors.push({ f, run, board, sand, pieces: [], holes: fl.holes.map((h) => ({ ...h, x: cellX(h.i), z: cellZ(h.i) * zs })), kindAt(hole) { const k = this.holes.find((h) => Math.abs(h.x - hole.x) + Math.abs(h.z - hole.z) < 1); return k ? k.kind : 'exit'; } }); });
  G.ball = () => G.floors[G.f].run.ball;
  return G;
}
export function begin(G) { if (G.state === 'ready') { G.state = 'play'; start(G.floors[0].run); } }

// one fixed step (STEP seconds). tx, tz: wanted tilt in radians.
export function step(G, tx, tz) {
  G.events.length = 0; const F = G.floors[G.f], run = F.run, R = G.R;
  run.events.length = 0; tick(run, tx, tz); for (const e of run.events) G.events.push(e);
  if (G.state === 'dead' || G.state === 'out' || G.state === 'ready') { if (G.state !== 'ready') G.endT += STEP; return G.events; }
  G.t += STEP; G.n++; const b = run.ball, sx = -run.up.x / run.up.y, sz = -run.up.z / run.up.y;
  // the fall: any hole of an upper floor drops the ball onto the floor below, right under it
  if (G.state === 'fall') { G.fallT += STEP; if (G.fallT > 0.16) { const k = F.kindAt(b.hole); G.f++; const N = G.floors[G.f], nb = N.run.ball; start(N.run); nb.p.x = b.hole.x; nb.p.z = b.hole.z; nb.p.y = 26; nb.v.x = b.v.x * 0.3; nb.v.z = b.v.z * 0.3; nb.v.y = -120; nb.contact = false; nb.q = b.q;
      N.run.tilt.ax = run.tilt.ax; N.run.tilt.az = run.tilt.az; G.state = 'play'; G.trail.length = 0; G.quiet = R.grace; G.floorT = 0; G.events.push({ kind: 'floor', f: G.f, hole: k }); } }
  else if (run.state !== 'play') { if (G.f === FLOORS - 1 && run.state === 'won') { G.state = 'out'; G.endT = 0; G.events.push({ kind: 'out', t: G.t }); } else if (G.f < FLOORS - 1) { G.state = 'fall'; G.fallT = 0; G.events.push({ kind: 'drop', hole: F.kindAt(b.hole) }); } else { G.state = 'dead'; G.endT = 0; G.deaths++; G.events.push({ kind: 'lost' }); } }
  if (G.n % 4 === 0) {                               // the sand moves at 60 a second, like every other layer in the engine
    const dt = 4 * STEP;
    // cracks: the ceiling lets go where the ball was a moment ago. Stand still and it lets go on you.
    if (G.state === 'play') { G.trail.push([b.p.x, b.p.z]); G.quiet -= dt; G.floorT += dt; if (G.quiet <= 0 && G.t - G.lastCrack >= R.every) { const lag = Math.max(0, R.lag[G.f] - R.tighten * G.floorT), i = Math.max(0, G.trail.length - 1 - Math.round(lag / dt)), [x, z] = G.trail[i]; G.lastCrack = G.t;
        F.sand.pours.push({ x, z, rate: R.rate[G.f], dur: R.dur, t: 0, r: 1.6 }); G.events.push({ kind: 'crack', x, z, f: G.f }); } }
    for (let f = Math.max(0, G.f - 1); f <= Math.min(FLOORS - 1, G.f + 1); f++) {   // the floor above still drains onto this one; floors further up are left as they lie
      const fl = G.floors[f]; fl.sand.step(dt, f === G.f ? sx : 0, f === G.f ? sz : 0);
      if (f < FLOORS - 1) fl.board.holes.forEach((o, n) => { const v = fl.sand.drained[n]; if (v > 0) { G.floors[f + 1].sand.add(o.x, o.z, v, 1.8); o.pour = 1; } else o.pour = 0; });   // what a hole swallows lands under it
      stepWalls(G, fl); stepPieces(G, fl, dt, f === G.f ? sx : 0, f === G.f ? sz : 0); }
    // burial
    if (G.state === 'play') { G.cover = F.sand.cover(b.p.x, b.p.z, b.r) / b.r; G.deep = G.cover >= R.bury && !b.hole ? G.deep + dt : Math.max(0, G.deep - dt);
      if (G.deep >= R.hold) { G.state = 'dead'; G.endT = 0; G.deaths++; run.state = 'lost'; b.v.x = b.v.z = 0; G.events.push({ kind: 'buried', f: G.f }); } }
  }
  return G.events;
}
