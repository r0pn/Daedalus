// One run of the road. The ball, its roll, the tilt's lag and limit, the walls and the holes are the engine's own
// (core/ball.js, core/materials.js, the numbers of rules/run.js): nothing is retuned here. The board is the road instead of the box.
// A fast ball is stepped in finer steps of the same rule so it cannot pass through a wall.
import { G, mat } from '../core/materials.js';
import { makeBall, stepBall } from '../core/ball.js';
import { STEP, TILT_MAX } from '../rules/run.js';
export { STEP, TILT_MAX };
const TILT_LAG = 0.052; // rules/run.js

export function makeRoadRun(road) {
  const floor = mat('birch'), S = road.S;
  const board = { floorT: 6, depth: 200, wallH: 12, walls: [], loose: null, ball: { r: 5.6, mat: 'bronze' }, start: { x: S[0].x, z: S[0].z },
    holeAt(x, z) { for (const h of road.holes) if ((x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r) return h; return null; }, heightAt() { return 0; }, matAt() { return floor; } };
  const run = { road, board, ball: null, state: 'ready', t: 0, acc: 0, prog: 0, cp: 0, tilt: { ax: 0, az: 0 }, up: { x: 0, y: 1, z: 0 }, events: [], top: 0, hits: 0, falls: 0, split: null };
  place(run, 0); return run;
}
export function place(run, i) { const s = run.road.S[i]; run.board.start = { x: s.x, z: s.z }; run.ball = makeBall(run.board); run.prog = i; run.tilt.ax = run.tilt.az = 0; }
export function restart(run) { place(run, 0); run.cp = 0; run.t = 0; run.acc = 0; run.top = 0; run.hits = 0; run.falls = 0; run.split = null; run.state = 'play'; }
export function respawn(run) { place(run, run.road.cps[run.cp]); run.state = 'play'; }

// wx, wz: wanted tilt in radians in the road's own frame (+x east, +z south)
export function tick(run, wx, wz) {
  const c = (a) => Math.max(-TILT_MAX, Math.min(TILT_MAX, a || 0)), a = 1 - Math.exp(-STEP / TILT_LAG), t = run.tilt, b = run.ball, S = run.road.S;
  t.ax += (c(wx) - t.ax) * a; t.az += (c(wz) - t.az) * a;
  const sx = Math.sin(t.ax), sz = Math.sin(t.az), cy = Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz));
  run.up.x = -sx; run.up.y = cy; run.up.z = -sz;
  if (run.state === 'ready') return;
  const sp = Math.hypot(b.v.x, b.v.z), n = Math.max(1, Math.ceil(sp * STEP / 2.5)), n0 = run.events.length, g = { x: G * sx, y: -G * cy, z: G * sz };
  for (let i = 0; i < n; i++) { run.board.walls = run.road.near(b.p.x, b.p.z); stepBall(b, run.board, g, STEP / n, run.events); }
  if (run.state !== 'play') return;
  run.t += STEP; if (sp > run.top) run.top = sp;
  let best = 1e18, bi = run.prog; for (let i = Math.max(0, run.prog - 40); i <= Math.min(S.length - 1, run.prog + 80); i++) { const d = (S[i].x - b.p.x) ** 2 + (S[i].z - b.p.z) ** 2; if (d < best) { best = d; bi = i; } } run.prog = bi;
  while (run.cp + 1 < run.road.cps.length && bi >= run.road.cps[run.cp + 1]) run.cp++;
  if (!run.split && S[bi].sec === 'track') run.split = run.t;
  for (let i = n0; i < run.events.length; i++) { const e = run.events[i]; if (e.kind === 'fell') { run.state = 'lost'; run.falls++; } else if (e.kind === 'hit' && e.speed > 25) run.hits++; }
  if (bi >= S.length - 12 && run.state === 'play') run.state = 'won';
}
export function advance(run, dt, wx, wz) { run.events.length = 0; run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; tick(run, wx, wz); } return run.events; }
