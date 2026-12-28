// Hana's "fixed per level": every act that waits for the ball to come near fires instead at the time a bot driving the board as it starts
// came near. Same board, same acts, but the maze keeps its own clock instead of reacting to you.
import { boardLevel, makeActs } from './acts.js';
import { makeRun, start, STEP } from '../rules/run.js';
import { makeBot } from '../rules/bot.js';
import { tickActs } from './step.js';

export function fixedTimes(L, speed = 70) {
  const run = makeRun(boardLevel(L)), acts = makeActs(run, L.acts || [], {}), bot = makeBot(acts.naive(), { speed }), seen = new Map();
  if (!bot) return L.acts;
  start(run); while (run.state === 'play' && run.t < 30) { run.events.length = 0; const [tx, tz] = bot.tilt(run.ball); tickActs(run, acts, tx, tz);
    for (const a of acts.list) if (a.zone && !seen.has(a.i) && Math.hypot(run.ball.p.x - a.zone.x, run.ball.p.z - a.zone.z) < a.zone.r) seen.set(a.i, +run.t.toFixed(2)); }
  return L.acts.map((s, i) => (s.when && s.when.zone ? { ...s, when: { t: seen.has(i) ? seen.get(i) : 0 } } : s));
}
