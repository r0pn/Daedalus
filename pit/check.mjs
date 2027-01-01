// Bot checks for the pit: run with no hands, leaning, digging. Prints times, airs, speeds. Exit 1 on a failed rule.
import { makeRun, resetRun, tick, makeTracks, STEP } from './ball.js';
import { ground, GROUND } from './world.js';
const T = makeTracks();
function ride(name, policy, max = 90) {
  const run = makeRun(T); resetRun(run); let top = 0, mats = {}, n = 0;
  while (run.state === 'play' && run.t < max) { const [l, d] = policy(run); run.lean = l; run.dig = d; tick(run); top = Math.max(top, run.speed); if (n++ % 24 === 0) { const m = GROUND[run.mat].name; mats[m] = (mats[m] || 0) + 1; } }
  const out = { name, done: run.state === 'done', t: +run.t.toFixed(2), top: +top.toFixed(2), airs: run.airs, maxAir: +run.maxAir.toFixed(2), mats, end: [run.p.x.toFixed(2), run.p.y.toFixed(2), run.p.z.toFixed(2)] };
  console.log(JSON.stringify(out)); return out;
}
const none = () => [[0, 0], false];
const orbit = (dir, k = 1) => (run) => { const { x, z } = run.p, r = Math.hypot(x, z) || 1; if (run.t > 6) return [[-x / r, -z / r], false]; return [[(-z / r) * dir * k * 0.8 + (-x / r) * 0.2, (x / r) * dir * k * 0.8 + (-z / r) * 0.2], false]; };
const digger = (run) => [[0, 0], run.speed > 0.8];
const res = [ride('dig always (must hold)', () => [[0, 0], true], 20), ride('untouched', none), ride('orbit cw', orbit(1)), ride('orbit ccw', orbit(-1)), ride('dig above 0.8', digger), ride('dive', (run) => { const { x, z } = run.p, r = Math.hypot(x, z) || 1; return [[-x / r, -z / r], false]; })];
let fail = 0; for (const r of res) if (r.top > 8) { console.log('FAIL speed blew up: ' + r.name + ' ' + r.top); fail++; }
if (res[0].done) { console.log('FAIL dig did not hold the ball'); fail++; } for (const r of res.slice(1)) if (!r.done) { console.log('FAIL not down: ' + r.name); fail++; }
process.exit(fail ? 1 : 0);
