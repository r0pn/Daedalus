// Leg 1 checks. The board: the engine's own level 1, driven by the engine's own bot, must drop the ball down the finish hole.
// Under it: every hand gets through the dark onto the mountain and off its edge; digging holds the ball; no trap anywhere (with the
// engine's 5 degree tilt a ball set down at rest anywhere must get going).
import { makeRun as engineRun, start, tick as engineTick } from '@engine/rules/run.js';
import { makeBot } from '@engine/rules/bot.js';
import { BOARDS } from '@engine/levels/boards.js';
import { makeRun, tick, makeTracks, enterFall } from './roll.js';
import { MT, GROUND, placeMountain, roadAhead } from './world.js';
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
  ride('the road (along every ledge, digging when fast)', (run) => [roadAhead(run.p.x, run.p.z), run.speed > 0.45], 160),
  ride('dig on the mountain (must hold)', () => [[0, 0], true], 40),
];
// the road bot must get down; an untouched ball may stop on a hairpin (as on the maze, the hand does the work) but nothing may blow up
if (!res[2].done) { console.log('FAIL not through: ' + res[2].name); fail++; }
for (const r of res.slice(0, 3)) if (r.top > 9) { console.log('FAIL speed blew up: ' + r.name); fail++; }
if (res[3].done) { console.log('FAIL dig did not hold'); fail++; }

// 2. no trap anywhere: a ball set down at rest at 800 random places, old tracks under it, with full tilt down the road (along its ledge, round its hairpin), must get going
// (Mac on 1148: balls caught for good in small cups after the landing)
let traps = 0; { let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 800; i++) { const r = 0.05 + rnd() * (MT.R - 0.15), a = rnd() * 2 * Math.PI, run = makeRun(T);
    enterFall(run, { x: MT.x + Math.sin(a) * r, y: -11, z: MT.z - Math.cos(a) * r }, { x: 0, y: 0, z: 0 }); run.stage = 'mountain'; run.landed = true;
    for (let k = 0; k < 240 * 2 && !run.onGround; k++) tick(run); // settle onto the ground
    for (let k = 0; k < 120; k++) tick(run);
    let went = 0, px = run.p.x, pz = run.p.z;
    for (let k = 0; k < 240 * 3 && run.stage === 'mountain'; k++) { const [rx, rz] = roadAhead(run.p.x, run.p.z); run.want = [rx * K, rz * K]; tick(run); went += Math.hypot(run.p.x - px, run.p.z - pz); px = run.p.x; pz = run.p.z; }
    // the road winds round the summit, so count the way travelled, not the distance from the start
    if (run.stage === 'mountain' && went < 0.3) { traps++; if (traps < 4) console.log('trap at', run.p.x.toFixed(2), run.p.z.toFixed(2)); } } }
console.log('traps', traps, 'of 800');
if (traps) { console.log('FAIL the ball can be trapped'); fail++; }
process.exit(fail ? 1 : 0);
