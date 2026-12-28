// The ghost: a record played again without a screen. Because a run reads nothing but its level and the tilt numbers, the
// replay is the truth: it gives the ball's path for the picture, the split times, and whether the record still finishes
// under today's rules (a rule change makes old records stale, and they are set aside, never shown wrong). Runs in node.
import { makeRun, start, tick, STEP } from '../rules/run.js';
import { makeRecord, recordTick, TILT_Q } from '../rules/record.js';
import { makeBot } from '../rules/bot.js';
import { makeCourse, makeTracker } from './course.js';

export const GHOST_HZ = 30, EVERY = Math.round(1 / STEP / GHOST_HZ); // one ghost point every 8 steps

// path: Float32Array x,y,z per point and the ball's turn (quaternion) so the ghost rolls; t of point i = i * EVERY * STEP
function sampler() { const a = []; return { a, put(b) { a.push(b.p.x, b.p.y, b.p.z, b.q[0], b.q[1], b.q[2], b.q[3]); }, done() { return new Float32Array(a); } }; }

export function ghostOf(level, rec, aspect) {
  const run = makeRun(level, aspect), course = makeCourse(run.board), tr = makeTracker(course), S = sampler(); start(run);
  S.put(run.ball);
  for (let i = 0; i < rec.tilt.length && run.state === 'play'; i += 2) { tick(run, rec.tilt[i] / TILT_Q, rec.tilt[i + 1] / TILT_Q); tr.step(run.ball.p.x, run.ball.p.z, run.t); if ((i / 2 + 1) % EVERY === 0) S.put(run.ball); }
  for (let k = 0; k < 6; k++) { for (let j = 0; j < EVERY; j++) tick(run, 0, 0); S.put(run.ball); } /* the drop into the cup */
  return { state: run.state, t: +(Math.round(run.t / STEP) * STEP).toFixed(4), splits: tr.times.slice(), path: S.done() };
}
// where the ghost is at time t: position and turn, eased between points
export function ghostAt(g, t, out) {
  const n = g.path.length / 7, f = Math.max(0, t / (EVERY * STEP)), i = Math.min(n - 2, Math.floor(f)), k = Math.min(1, f - i), P = g.path, a = i * 7, b = a + 7;
  for (let j = 0; j < 7; j++) out[j] = P[a + j] + (P[b + j] - P[a + j]) * k;
  const l = Math.hypot(out[3], out[4], out[5], out[6]) || 1; for (let j = 3; j < 7; j++) out[j] /= l; return out;
}

// the author: the bot's clean run, as a real record (so it is a ghost like any other). Fastest bot pace that touches no
// wall; if none does, the fastest that finishes. Same rules, same board: always fresh for today's build.
export function authorRun(level, aspect, opt = {}) {
  let fallback = null;
  for (const speed of opt.speeds || [160, 130, 100, 70]) {
    const run = makeRun(level, aspect), bot = makeBot(run.board, { speed }); if (!bot) return null;
    const rec = makeRecord(level, 'bot', opt.engine || 'author'); start(run); let touches = 0;
    while (run.state === 'play' && run.t < 60) { run.events.length = 0; const [tx, tz] = bot.tilt(run.ball); recordTick(run, rec, tx, tz); for (const e of run.events) if (e.kind === 'hit') touches++; }
    if (run.state !== 'won') continue; rec.t = +(Math.round(run.t / STEP) * STEP).toFixed(4); rec.touches = touches; rec.who = 'author';
    if (touches === 0) return rec; if (!fallback) fallback = rec;
  }
  return fallback;
}
