// Live ball size: the radius is a value every system reads each step (ball physics, the tilt's pull, the loose layer,
// the ball's picture), so changing size is changing one number, smoothly, in play, on any board.
// Rules only. The run keeps the change in run.size; stepSize moves it on with the physics step.
import { mat } from '../core/materials.js';

export const SIZE_TIME = 0.6;  // seconds a size change takes (fast enough to read as one event, slow enough to see)

export function setSize(run, r, time = SIZE_TIME) {
  const b = run.ball; if (!b || !(r > 0)) return;
  run.size = { from: b.r, to: r, t: 0, time: Math.max(1e-6, time) };
}

export function stepSize(run, dt) {
  const s = run.size, b = run.ball; if (!s || !b) return;
  s.t = Math.min(s.time, s.t + dt); const u = s.t / s.time, e = u * u * (3 - 2 * u), r0 = b.r;
  b.r = s.from + (s.to - s.from) * e; b.mass = mat(b.mat).density * 4 / 3 * Math.PI * b.r ** 3; // a ball 10x smaller is 1000x lighter
  // resting on the ground, the ball grows up out of it and shrinks down onto it (no jump, no dive)
  if (b.contact && !b.hole) b.p.y += b.r - r0;
  if (b.r < r0) { const f = b.r / r0; b.v.x *= f; b.v.z *= f; } // shrinking keeps the speed in ball sizes per second, so the tiny ball is still yours to steer; growing gives no free speed
  if (s.t >= s.time) { run.board.ball.r = b.r; run.size = null; } // the road finder and the next drop read the board's radius
}
