// How far does a sunk ball jump when it breaks free? (the Mud run's danger; the studio wants about a ball or more)
// The ball runs along z, the long way of the board, with 40 mm of room ahead (along x the side is 11 mm away and swallows the jump: my first numbers).
// The ball rolls a little, stops and settles; a hand raises the tilt until the mud lets go (the engine's 'lurch' event), holds it for its
// reaction time, then levels the board. Prints the tilt at break-free, the top speed and the travel.   node levelgen/lurch.mjs [ballDiameter]
import { makeRun, start, tick, STEP } from '../rules/run.js';
const D = Math.PI / 180, BALL = +(process.argv[2] || 14);
for (const lurch of [0.3, 0.2, 0]) for (const react of [0, 0.2, 0.35]) for (const rate of [4, 8]) {
  const level = { id: 'x', name: 'x', floor: 'birch', cover: { mat: 'mud', sink: { lurch } }, weather: 'noon', ball: { r: BALL / 2 }, start: [0, -45], end: [28, 60, 0.53 * BALL], walls: [], holes: [] };
  const run = makeRun(level), b = run.ball; start(run); let t = 0, ux = 0, free = -1, at = 0, peak = 0, x0 = 0, z0 = 0;
  for (; t < 0.4; t += STEP) tick(run, 0, 4 * D); for (; t < 4; t += STEP) tick(run, 0, 0); const r0 = [b.p.x, b.p.z];
  for (let k = 0; k < 240 * 10; k++) { run.events.length = 0; tick(run, 0, ux); const sp = Math.hypot(b.v.x, b.v.z);
    if (free < 0) { ux = Math.min(12 * D, ux + rate * D * STEP); if (run.events.some((e) => e.kind === 'lurch') || (!lurch && Math.hypot(b.p.x - r0[0], b.p.z - r0[1]) > 0.5)) { free = 0; at = ux / D; x0 = b.p.x; z0 = b.p.z; } }
    else { free += STEP; if (free > react) ux = Math.max(0, ux - 60 * D * STEP); peak = Math.max(peak, sp); if (free > react + 0.4 && sp < 2) break; } }
  console.log('lurch', lurch, '| hand', rate, 'deg/s, levels after', react, 's | free at', at.toFixed(1), 'deg | top', peak.toFixed(0), 'mm/s | travels', Math.hypot(b.p.x - x0, b.p.z - z0).toFixed(1), 'mm =', (Math.hypot(b.p.x - x0, b.p.z - z0) / BALL).toFixed(1), 'balls'); }
