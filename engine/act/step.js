// Steps a run with its acts: the acts move first, then the ball, every physics step, with the board's own lean added to
// the hand's tilt (rules/run.js clamps the sum to the 5 degrees a board can tilt, so the hand can always beat a lean).
// Until rules/run.js calls the act slot itself, the page, the bots and the checks all step through here.
import { STEP, tick } from '../rules/run.js';

export function tickActs(run, acts, tx, tz, out) {
  if (acts) { acts.step(STEP); if (out) for (const e of acts.events) out.push(e); tx = (tx || 0) + acts.tilt[0]; tz = (tz || 0) + acts.tilt[1]; }
  tick(run, tx, tz);
}

// dt: real seconds since the last call. Returns the run's events of this call; the acts' events go into `out`.
export function advanceActs(run, acts, dt, tx, tz, out) {
  run.events.length = 0; if (out) out.length = 0;
  run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05));
  while (run.acc >= STEP) { run.acc -= STEP; tickActs(run, acts, tx, tz, out); }
  return run.events;
}
