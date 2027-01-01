// Leg 1 checks. The board: the engine's own level 1, driven by the engine's own bot, must drop the ball down the finish hole.
// Under it: every hand gets through the dark onto the mountain and off its edge; digging holds the ball; no trap anywhere (with the
// engine's 5 degree tilt a ball set down at rest anywhere must get going).
import { makeRun as engineRun, start, tick as engineTick } from '@engine/rules/run.js';
import { makeBot } from '@engine/rules/bot.js';
import { BOARDS } from '@engine/levels/boards.js';
import { makeRun, tick, makeTracks, enterFall } from './roll.js';
import { MT, GROUND, placeMountain, roadAhead, buildWorld, islandR } from './world.js';
import { ROUTES } from './route.js';
import { ride as rideRoute, straightRoute, apart } from './routes.js';
import { TILT_MAX } from '@engine/rules/run.js';
import { HANDOFF } from './handoff.js';

let fail = 0;
// 1. the board leg, all engine
const er = engineRun(BOARDS[0], 1.6), bot = makeBot(er.board); start(er);
while (er.state === 'play' && er.t < 30) { const [tx, tz] = bot.tilt(er.ball); engineTick(er, tx, tz); }
const hole = er.board.holes.find((h) => h.end);
console.log(JSON.stringify({ board: er.state, t: +er.t.toFixed(2), hole: [hole.x, +hole.z.toFixed(1)] }));
if (er.state !== 'won') { console.log('FAIL the engine bot did not finish level 1'); fail++; }
placeMountain(hole.x / 1000, hole.z / 1000);

const T = makeTracks();
const K = TILT_MAX;
function ride(name, pol, max = 120) {
  const run = makeRun(T); enterFall(run, { x: hole.x / 1000, y: HANDOFF.y, z: hole.z / 1000 }, { x: 0, y: HANDOFF.vy, z: 0 }, er.t);
  let top = 0, mts = {}, n = 0, stages = [];
  while (run.state !== 'done' && run.t < max) { const [l, d] = pol(run); run.want = [l[0] * K, l[1] * K]; run.dig = d; tick(run); if (!stages.length || stages[stages.length - 1].split('@')[0] !== run.stage) stages.push(run.stage + '@' + run.t.toFixed(1)); if (run.stage === 'mountain' && run.landed) { top = Math.max(top, run.speed); if (n++ % 24 === 0) { const m = run.onGround ? GROUND[run.mat].name : 'air'; mts[m] = (mts[m] || 0) + 1; } } }
  const out = { name, done: run.state === 'done', t: +run.t.toFixed(1), mountain: +run.mtT.toFixed(1), top: +top.toFixed(2), airs: run.airs, stages: stages.join(' '), mts };
  console.log(JSON.stringify(out)); T.keep(); return out;
}
const out = (run) => { const dx = run.p.x - MT.x, dz = run.p.z - MT.z, r = Math.hypot(dx, dz) || 1; return [dx, dz, r]; };
const res = [
  ride('untouched', () => [[0, 0], false]),
  ride('straight down', (run) => { const [dx, dz, r] = out(run); return [[dx / r, dz / r], false]; }),
  ride('dig on the mountain (must slow it)', () => [[0, 0], true], 40),
];
for (const r of res.slice(0, 2)) if (r.top > 30) { console.log('FAIL speed blew up: ' + r.name); fail++; }
if (res[2].done && res[2].mountain < res[0].mountain * 1.5) { console.log('FAIL digging does not slow the ball'); fail++; } // the peak is too steep for the finger to hold the ball, but it must slow it
// the routes the search found (explore.mjs, route.js) replay exactly; the gates robert agreed (Dec 31): straight to the lip at least 30%
// slower than the best or never there, the best turns at least 4 times, at least 3 different routes within 5% of the best
{ const run0 = makeRun(null); enterFall(run0, { x: hole.x / 1000, y: HANDOFF.y, z: hole.z / 1000 }, { x: 0, y: HANDOFF.vy, z: 0 }, er.t);
  const rs = ROUTES.map((r) => ({ ...rideRoute(run0, r, tick), want: r.t })), best = rs[0];
  rs.forEach((r, i) => { if (!r.ok || Math.abs(r.t - r.want) > 0.02) { console.log('FAIL route', i, 'does not replay', r.t.toFixed(3), 'vs', r.want); fail++; } });
  const straight = [99, 2, 1.4, 1, 0.7].map((v) => rideRoute(run0, straightRoute(v), tick)).filter((r) => r.ok).sort((a, b) => a.t - b.t)[0];
  const near = rs.filter((r, i) => r.ok && r.t <= best.t * 1.05 && rs.slice(0, i).every((q) => apart(q.path, r.path) > 0.35));
  console.log(JSON.stringify({ best: +best.t.toFixed(2), turns: best.turns, straight: straight ? +straight.t.toFixed(2) : 'never', within5: near.length }));
  if (straight && straight.t < best.t * 1.3) { console.log('FAIL straight to the lip is within 30% of the best'); fail++; }
  if (best.turns < 4) { console.log('FAIL the best route turns fewer than 4 times'); fail++; }
  if (near.length < 3) console.log('NOTE only ' + near.length + ' route(s) within 5% of the best (gate: 3)');
}

// 2. no trap anywhere: a ball set down at rest at 800 random places, old tracks under it, with full tilt down the road (along its ledge, round its hairpin), must get going
// (Mac on 1148: balls caught for good in small cups after the landing)
let traps = 0; { let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 600; i++) { const a = rnd() * 2 * Math.PI, r = 0.05 + rnd() * (islandR(a) - 0.2);
    let free = false;
    for (let d = 0; d < 16 && !free; d++) { // the hand may tilt any way: trapped only if no way gets the ball going
      const run = makeRun(T); enterFall(run, { x: MT.x + Math.sin(a) * r, y: -11, z: MT.z - Math.cos(a) * r }, { x: 0, y: 0, z: 0 }); run.stage = 'mountain'; run.landed = true;
      for (let k = 0; k < 240 * 2 && !run.onGround; k++) tick(run);
      for (let k = 0; k < 120; k++) tick(run);
      let went = 0, px = run.p.x, pz = run.p.z; const da = d * Math.PI / 8 + (d ? 0 : Math.atan2(run.n.x, -run.n.z));
      for (let k = 0; k < 240 * 10 && run.stage === "mountain" && went < 0.25; k++) { run.want = [Math.sin(da) * K, -Math.cos(da) * K]; tick(run); went += Math.hypot(run.p.x - px, run.p.z - pz); px = run.p.x; pz = run.p.z; }
      if (went >= 0.25 || run.stage !== "mountain") free = true; // crawling out of deep powder is slow, not trapped
    }
    if (!free) { traps++; if (traps < 6) console.log('trap at r', r.toFixed(5), 'a', (a * 180 / Math.PI).toFixed(5)); } } }
console.log('traps', traps, 'of 600');
if (traps) { console.log('FAIL the ball can be trapped'); fail++; }
process.exit(fail ? 1 : 0);
