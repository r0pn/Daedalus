// Leg 1 bot checks: every hand gets from the maze, through the dark, onto the mountain and off its edge; digging holds the ball.
import { makeRun, tick, makeTracks } from './roll.js';
import { HOLE, MT, GROUND } from './world.js';
const T = makeTracks();
function ride(name, pol, max = 120) {
  const run = makeRun(T); let top = 0, mts = {}, n = 0, stages = [];
  while (run.state !== 'done' && run.t < max) { const [l, d] = pol(run); run.lean = l; run.dig = d; tick(run); if (!stages.length || stages[stages.length - 1].split('@')[0] !== run.stage) stages.push(run.stage + '@' + run.t.toFixed(1)); if (run.stage === 'mountain' && run.landed) { top = Math.max(top, run.speed); if (n++ % 24 === 0) { const m = run.onGround ? GROUND[run.mat].name : 'air'; mts[m] = (mts[m] || 0) + 1; } } }
  const out = { name, done: run.state === 'done', t: +run.t.toFixed(1), mountain: +run.mtT.toFixed(1), top: +top.toFixed(2), airs: run.airs, stages: stages.join(' '), mts };
  console.log(JSON.stringify(out)); T.keep(); return out;
}
const toHole = (run) => { const dx = HOLE.x - run.p.x, dz = HOLE.z - run.p.z, d = Math.hypot(dx, dz) || 1; return [dx / d * 0.6, dz / d * 0.6]; };
const onBoard = (f) => (run) => run.stage === 'board' ? [toHole(run), false] : f(run);
const out = (run) => { const dx = run.p.x - MT.x, dz = run.p.z - MT.z, r = Math.hypot(dx, dz) || 1; return [dx, dz, r]; };
const res = [
  ride('untouched', () => [[0, 0], false]),
  ride('straight down', onBoard((run) => { const [dx, dz, r] = out(run); return [[dx / r, dz / r], false]; })),
  ride('around (orbit 20 s)', onBoard((run) => { const [dx, dz, r] = out(run); if (run.mtT > 20) return [[dx / r, dz / r], false]; return [[-dz / r * 0.9 + dx / r * 0.2, dx / r * 0.9 + dz / r * 0.2], false]; }), 160),
  ride('dig on the mountain (must hold)', onBoard(() => [[0, 0], true]), 40),
];
let fail = 0;
for (const r of res.slice(0, 3)) { if (!r.done) { console.log('FAIL not through: ' + r.name); fail++; } if (r.top > 9) { console.log('FAIL speed blew up: ' + r.name); fail++; } }
if (res[3].done) { console.log('FAIL dig did not hold'); fail++; }
process.exit(fail ? 1 : 0);
