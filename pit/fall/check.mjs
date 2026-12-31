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
// no trap anywhere: a ball set down at rest at 300 random places, any old tracks under it, with full tilt away from the summit, must get going
// (Mac found balls caught for good in small cups after the landing)
let traps = 0; { let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 800; i++) { const r = 0.05 + rnd() * (MT.R - 0.6), a = rnd() * 2 * Math.PI, run = makeRun(T);
    run.stage = 'mountain'; run.landed = true; run.p.x = MT.x + Math.sin(a) * r; run.p.z = MT.z - Math.cos(a) * r; run.p.y = 0; run.onGround = false;
    run.lean = [0, 0]; tick(run); run.p.y = Math.min(run.p.y, -11); // settle onto the ground
    const g = {}; for (let k = 0; k < 4; k++) tick(run);
    const x0 = run.p.x, z0 = run.p.z;
    for (let k = 0; k < 240 * 3 && run.stage === 'mountain'; k++) { const dx = run.p.x - MT.x, dz = run.p.z - MT.z, d = Math.hypot(dx, dz) || 1; run.lean = [dx / d, dz / d]; tick(run); }
    if (run.stage === 'mountain' && Math.hypot(run.p.x - x0, run.p.z - z0) < 0.3) { traps++; if (traps < 4) console.log('trap at', run.p.x.toFixed(2), run.p.z.toFixed(2)); } } }
console.log('traps', traps, 'of 800');
let fail = 0; if (traps) { console.log('FAIL the ball can be trapped'); fail++; }
for (const r of res.slice(0, 3)) { if (!r.done) { console.log('FAIL not through: ' + r.name); fail++; } if (r.top > 9) { console.log('FAIL speed blew up: ' + r.name); fail++; } }
if (res[3].done) { console.log('FAIL dig did not hold'); fail++; }
process.exit(fail ? 1 : 0);
