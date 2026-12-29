// Checks run before every build: the road builds, the bot finishes it, nothing passes through a wall.
import { buildRoad } from './track.js'; import { makeRoadRun, restart, respawn, tick, STEP } from './roadRun.js'; import { makeRoadBot } from './bot.js'; import { makeCam } from './cam.js';
const t0 = Date.now(), road = buildRoad(); console.log('road', road.length, 'mm,', road.walls.length, 'walls, grid', road.nx, 'x', road.nz, 'in', Date.now() - t0, 'ms; track starts at', road.S.findIndex((s) => s.sec === 'track'));
let fail = 0;
for (const sp of [[110, 700], [110, 1400], [150, 3000]]) { const run = makeRoadRun(road), bot = makeRoadBot(road, { corridor: sp[0], track: sp[1] }), cam = makeCam(run); restart(run); let out = 0, n = 0, hid = 0;
  while (run.state !== 'won' && run.t < 150) { run.events.length = 0; const [x, z] = bot.tilt(run); tick(run, x, z); if (run.state === 'lost') respawn(run); if (run.road.cell(run.ball.p.x, run.ball.p.z) !== 1 && !run.ball.hole) out++;
    if (++n % 4 === 0) { const c = cam.update(run, 4 * STEP, { mode: 'road', height: null }); if (!(c.pos[1] > 10)) hid++; } }
  console.log(`bot ${sp}: ${run.state} in ${run.t.toFixed(1)} s (corridor ${run.split && run.split.toFixed(1)} s), top ${Math.round(run.top)} mm/s, wall knocks ${run.hits}, falls ${run.falls}, steps off the floor ${out}`);
  if (run.state !== 'won' || out > 0) fail++; }
if (fail) { console.log('FAILED'); process.exit(1); }
