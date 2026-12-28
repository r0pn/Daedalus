// The record of a run: everything needed to play it again exactly and to judge whether a human played it.
// A run is fixed-step and reads nothing but its level and the tilt of each step, so the same record always gives the
// same result, on any machine. A high score is sent as this record, replayed on the server, and shown as a ghost.
//   level, version   which board, and which version of it (a changed board starts a new table)
//   platform         iphone, deck, switch, pc ... (tables can be split by it)
//   engine           the build that played it (a rule change starts a new table)
//   tilt             the tilt of every step as whole numbers (TILT_Q steps per radian); the run uses these same numbers
//   clock            [step, real milliseconds] at every drawn frame: real time must match game time (slowed play shows here)
//   raw              optional, filled by the input side: the untouched sensor trace, for judging whether a hand made it
import { makeRun, start, tick, STEP } from './run.js';

export const TILT_Q = 20000; // 0.003 degree steps
export const quant = (a) => Math.round((a || 0) * TILT_Q);

export function makeRecord(level, platform, engine) { return { level: level.id, version: level.version || 1, platform, engine, tilt: [], clock: [], raw: null }; }
// play one step from the hand's tilt, and write down exactly what the run was given
export function recordTick(run, rec, tx, tz) { const qx = quant(tx), qz = quant(tz); if (run.state === 'play') rec.tilt.push(qx, qz); tick(run, qx / TILT_Q, qz / TILT_Q); }
export function stamp(run, rec, ms) { if (run.state === 'play') rec.clock.push(rec.tilt.length / 2, Math.round(ms)); }

// play a record again from nothing: the result is the truth, whatever the sender claimed
export function replay(level, rec, aspect) {
  const run = makeRun(level, aspect); start(run);
  for (let i = 0; i < rec.tilt.length && run.state === 'play'; i += 2) tick(run, rec.tilt[i] / TILT_Q, rec.tilt[i + 1] / TILT_Q);
  return { state: run.state, t: Math.round(run.t / STEP) * STEP, steps: Math.round(run.t / STEP), run };
}
// real time against game time: the share of the run's game time that the wall clock agrees with (1 = played at true speed)
export function pace(rec) { const c = rec.clock; if (c.length < 4) return null; const game = (c[c.length - 2] - c[0]) * STEP * 1000, real = c[c.length - 1] - c[1]; return real > 0 ? game / real : null; }
