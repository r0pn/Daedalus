// Checks run before every build: each road builds, never crosses itself, the bot finishes it, nothing passes through a wall.
import { buildRoad, ROADS } from './track.js'; import { makeRoadRun, restart, respawn, tick, STEP } from './roadRun.js'; import { makeRoadBot } from './bot.js'; import { makeCam } from './cam.js';
let fail = 0;
for (const id of Object.keys(ROADS)) { const t0 = Date.now(), road = buildRoad(ROADS[id]), S = road.S; console.log(`road ${id}: ${road.length} mm, ${road.walls.length} walls, grid ${road.nx} x ${road.nz} in ${Date.now() - t0} ms`);
  let cross = 0; for (let i = 0; i < S.length; i += 4) for (let j = i + 240; j < S.length; j += 4) { const d = Math.hypot(S[i].x - S[j].x, S[i].z - S[j].z); if (d < (S[i].w + S[j].w) / 2 + 18) { cross++; if (cross < 4) console.log('  too close: mm', i, 'and', j, 'gap', d.toFixed(0)); } } if (cross) fail++;
  for (const h of road.holes) for (let dx = -8; dx <= 8; dx += 4) for (let dz = -8; dz <= 8; dz += 4) if (dx * dx + dz * dz <= 64 && road.cell(h.x + dx, h.z + dz) !== 1) { console.log('  hole off the floor at', h.at); fail++; dx = dz = 99; }
  for (const sp of id === '1' ? [[110, 700], [110, 1400], [150, 3000]] : [[0, 0, 250], [0, 0, 420], [0, 0, 700]]) { const run = makeRoadRun(road), bot = makeRoadBot(road, { corridor: sp[0] || 110, track: sp[1] || 1400, flow: sp[2] }), cam = makeCam(run); restart(run); let out = 0, n = 0;
    while (run.state !== 'won' && run.t < 150) { run.events.length = 0; const [x, z] = bot.tilt(run); tick(run, x, z); if (run.state === 'lost') respawn(run); if (run.road.cell(run.ball.p.x, run.ball.p.z) !== 1 && !run.ball.hole) out++; if (++n % 4 === 0) cam.update(run, 4 * STEP, { mode: 'ball', height: null }); }
    console.log(`  bot ${sp.filter(Boolean)}: ${run.state} in ${run.t.toFixed(1)} s, top ${Math.round(run.top)} mm/s, wall knocks ${run.hits}, falls ${run.falls}, steps off the floor ${out}`);
    if (run.state !== 'won' || out > 0) fail++; } }
if (fail) { console.log('FAILED'); process.exit(1); }
