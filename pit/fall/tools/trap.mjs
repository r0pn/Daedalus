// node _trap.mjs N : drop the ball at N random places on the lip's side of the mountain, hands off then a slow lean toward the lip; count stalls
import { makeRun, tick } from '../roll.js';
import { placeMountain, MT, EXIT, RL, mountain } from '../world.js';
import { TILT_MAX } from '@engine/rules/run.js';
placeMountain(0.02, 0.06); const N = +(process.argv[2] || 40); let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
let stuck = 0, held = 0; const o = {};
for (let n = 0; n < N; n++) {
  const a = EXIT.a + (rnd() - 0.5) * 1.6, r = 3 + rnd() * (RL - 5), x = MT.x + Math.sin(a) * r, z = MT.z - Math.cos(a) * r; mountain(x, z, o);
  const run = makeRun(null); run.stage = 'mountain'; run.landed = true; run.onGround = true; run.p.x = x; run.p.z = z; run.p.y = o.y + 0.0168; run.v.x = run.v.y = run.v.z = 0;
  let minMove = 1e9, cx = x, cz = z, stall = 0;
  for (let i = 0; i < 240 * 12; i++) { const dx = run.p.x - MT.x, dz = run.p.z - MT.z, d = Math.hypot(dx, dz); run.want = i < 240 * 4 ? [0, 0] : [dx / d * TILT_MAX * 0.6, dz / d * TILT_MAX * 0.6]; tick(run); if (run.stage !== 'mountain') break;
    if (i % 480 === 479) { const m = Math.hypot(run.p.x - cx, run.p.z - cz); cx = run.p.x; cz = run.p.z; if (m < 0.02) stall++; else stall = 0; } }
  if (run.stage === 'mountain' && stall >= 2) { stuck++; mountain(run.p.x, run.p.z, o); console.log('stuck at r', Math.hypot(run.p.x - MT.x, run.p.z - MT.z).toFixed(1), 'mat', o.mat); }
}
console.log('stuck', stuck, 'of', N);
