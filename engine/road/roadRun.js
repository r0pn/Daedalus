// One run of the road. The ball, its roll, the tilt's lag and limit, the walls and the holes are the engine's own
// (core/ball.js, core/materials.js, the numbers of rules/run.js): nothing is retuned here. The board is the road instead of the box.
// A fast ball is stepped in finer steps of the same rule so it cannot pass through a wall.
import { G, mat } from '../core/materials.js';
import { makeBall, stepBall } from '../core/ball.js';
import { STEP, TILT_MAX } from '../rules/run.js';
export { STEP, TILT_MAX };
import { makeFlow, flowStep, flowReset } from './flow.js';
const TILT_LAG = 0.052; // rules/run.js

export function makeRoadRun(road) {
  const floor = mat('birch'), S = road.S;
  const board = { floorT: 6, depth: 200, wallH: 12, walls: [], loose: null, ball: { r: 5.6, mat: 'bronze' }, start: { x: S[0].x, z: S[0].z },
    holeAt(x, z) { for (const h of road.holes) if ((x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r) return h; return null; }, heightAt() { return 0; }, matAt() { return floor; } };
  const run = { road, board, near: 0, tHit: -9, hitSp: 0, flow: makeFlow(road), fx: [], ball: null, state: 'ready', t: 0, acc: 0, prog: 0, cp: 0, tilt: { ax: 0, az: 0 }, up: { x: 0, y: 1, z: 0 }, events: [], top: 0, hits: 0, falls: 0, split: null };
  place(run, 0); return run;
}
export function place(run, i) { const s = run.road.S[i]; run.board.start = { x: s.x, z: s.z }; run.ball = makeBall(run.board); run.prog = i; run.near = i; run.tilt.ax = run.tilt.az = 0; }
export function restart(run) { place(run, 0); run.cp = 0; run.t = 0; run.acc = 0; run.top = 0; run.hits = 0; run.falls = 0; run.split = null; run.tHit = -9; flowReset(run.flow); run.fx.length = 0; run.state = 'play'; }
export function respawn(run) { place(run, run.road.cps[run.cp]); run.state = 'play'; }

// wx, wz: wanted tilt in radians in the road's own frame (+x east, +z south)
export function tick(run, wx, wz) {
  const c = (a) => Math.max(-TILT_MAX, Math.min(TILT_MAX, a || 0)), a = 1 - Math.exp(-STEP / TILT_LAG), t = run.tilt, b = run.ball, S = run.road.S;
  t.ax += (c(wx) - t.ax) * a; t.az += (c(wz) - t.az) * a;
  const sx = Math.sin(t.ax), sz = Math.sin(t.az), cy = Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz));
  run.up.x = -sx; run.up.y = cy; run.up.z = -sz;
  if (run.state === 'ready') return;
  const sp = Math.hypot(b.v.x, b.v.z), n = Math.max(1, Math.ceil(sp * STEP / 2.5)), n0 = run.events.length, g = { x: G * sx, y: -G * cy, z: G * sz };
  if (run.road.smooth) for (let i = 0; i < n; i++) stepSmooth(run, g, STEP / n); else for (let i = 0; i < n; i++) { run.board.walls = run.road.near(b.p.x, b.p.z); stepBall(b, run.board, g, STEP / n, run.events); }
  if (run.state !== 'play') return;
  run.t += STEP; if (sp > run.top) run.top = sp;
  let best = 1e18, bi = run.prog; for (let i = Math.max(0, run.prog - 40); i <= Math.min(S.length - 1, run.prog + 80); i++) { const d = (S[i].x - b.p.x) ** 2 + (S[i].z - b.p.z) ** 2; if (d < best) { best = d; bi = i; } } run.prog = bi;
  while (run.cp + 1 < run.road.cps.length && bi >= run.road.cps[run.cp + 1]) run.cp++;
  if (!run.split && S[bi].sec === 'track') run.split = run.t;
  for (let i = n0; i < run.events.length; i++) { const e = run.events[i]; if (e.kind === 'fell') { run.state = 'lost'; run.falls++; } else if (e.kind === 'hit' && e.speed > 25) { run.hits++; run.tHit = run.t; run.hitSp = e.speed; } }
  flowStep(run.flow, run, n0, sp);
  if (bi >= S.length - 12 && run.state === 'play') run.state = 'won';
}
export function advance(run, dt, wx, wz) { run.events.length = 0; run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; tick(run, wx, wz); } return run.events; }

// A road of round bends only: the ball meets each wall as the true curve, not as the grid's 2 mm steps. The engine's ball knows
// walls as rectangles square to its axes, so each step is taken in a frame turned to the road where the ball is: there the two
// walls are two long rectangles at the lane's edges. Same rule, same numbers; only the frame turns.
const WL = { x0: 0, x1: 0, z0: -80, z1: 80, mat: 'birchWall', h: 12 }, WR = { ...WL }, WC = { ...WL }, LW = [WL, WR], LWC = [WL, WR, WC], gl = { x: 0, y: 0, z: 0 };
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function stepSmooth(run, g, dt) { const b = run.ball, S = run.road.S, N = S.length; let bi = run.near, best = 1e18;
  for (let i = Math.max(0, run.near - 14); i <= Math.min(N - 1, run.near + 14); i++) { const d = (S[i].x - b.p.x) ** 2 + (S[i].z - b.p.z) ** 2; if (d < best) { best = d; bi = i; } } run.near = bi;
  const s = S[bi], rx = -s.hz, rz = s.hx, fx = s.hx, fz = s.hz, dx = b.p.x - s.x, dz = b.p.z - s.z, vx = b.v.x, vz = b.v.z, a = Math.atan2(s.hx, -s.hz) / 2, r = [0, Math.sin(a), 0, Math.cos(a)], ri = [0, -r[1], 0, r[3]];
  b.p.x = dx * rx + dz * rz; b.p.z = -(dx * fx + dz * fz); b.v.x = vx * rx + vz * rz; b.v.z = -(vx * fx + vz * fz); gl.x = g.x * rx + g.z * rz; gl.y = g.y; gl.z = -(g.x * fx + g.z * fz); b.q = qm(qm(r, b.q), ri);
  const hw = s.w / 2; WL.x0 = -hw - 40; WL.x1 = -hw; WR.x0 = hw; WR.x1 = hw + 40; let W = LW;
  if (bi < 60) { WC.x0 = -hw - 40; WC.x1 = hw + 40; WC.z0 = bi + hw; WC.z1 = bi + hw + 40; W = LWC; } else if (bi > N - 60) { WC.x0 = -hw - 40; WC.x1 = hw + 40; WC.z1 = -(N - 1 - bi) - hw; WC.z0 = WC.z1 - 40; W = LWC; } // the road's two ends are closed
  run.board.walls = W; stepBall(b, run.board, gl, dt, run.events);
  const px = b.p.x, pz = b.p.z, ux = b.v.x, uz = b.v.z; b.p.x = s.x + px * rx - pz * fx; b.p.z = s.z + px * rz - pz * fz; b.v.x = ux * rx - uz * fx; b.v.z = ux * rz - uz * fz; b.q = qm(qm(ri, b.q), r); }
