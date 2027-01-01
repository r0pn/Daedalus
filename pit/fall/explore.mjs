// The route search (robert, Dec 31: "ask the bot to explore thousands of paths"). Rides thousands of random routes down the mountain on
// four threads, then refines the fastest. Writes route.js (the fastest distinct routes, replayed by check.mjs and the page's ?bot=road) and
// prints the gates: straight to the lip at least 30% slower than the best (or it never gets there), the best turns at least 4 times,
// at least 3 different routes within 5% of the best. Usage: node explore.mjs [randoms=480] [refine=360] (the 10x mountain: a ride is seconds of CPU, not milliseconds)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { makeRun, tick, makeTracks, enterFall } from './roll.js';
import { placeMountain, buildWorld, MT, EXIT } from './world.js';
import { ride, randomRoute, mutate, straightRoute, apart } from './routes.js';
import { HANDOFF } from './handoff.js';

import { makeRun as engineRun, start, tick as engineTick } from '@engine/rules/run.js';
import { makeBot } from '@engine/rules/bot.js';
import { BOARDS } from '@engine/levels/boards.js';
// the engine's level 1 finish hole and clock, exactly as check.mjs gets them (the routes must replay there to the last digit)
const er = engineRun(BOARDS[0], 1.6), bot = makeBot(er.board); start(er);
while (er.state === 'play' && er.t < 30) { const [tx, tz] = bot.tilt(er.ball); engineTick(er, tx, tz); }
const H = er.board.holes.find((h) => h.end), HOLE = { x: H.x / 1000, z: H.z / 1000, t: er.t };
function landed() { // the start of the fall
  placeMountain(HOLE.x, HOLE.z); buildWorld();
  const run = makeRun(null); enterFall(run, { x: HOLE.x, y: HANDOFF.y, z: HOLE.z }, { x: 0, y: HANDOFF.vy, z: 0 }, HOLE.t);
  return run; // rides start at the top of the fall: tilting in the dark picks the face you land on
}
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

if (!isMainThread) {
  const run0 = landed();
  parentPort.on('message', (m) => {
    const rnd = rng(m.seed), out = [];
    if (m.kind === 'random') for (let i = 0; i < m.n; i++) { const r = randomRoute(rnd); out.push({ route: r, ...ride(run0, r, tick) }); }
    else for (const e of m.elite) for (let i = 0; i < m.n; i++) { const r = mutate(e, rnd); out.push({ route: r, ...ride(run0, r, tick) }); }
    parentPort.postMessage(out);
  });
} else {
  const NR = +(process.argv[2] || 480), NM = +(process.argv[3] || 360), W = 4, t0 = Date.now();
  const workers = Array.from({ length: W }, () => new Worker(new URL(import.meta.url)));
  const job = (w, m) => new Promise((res) => { w.once('message', res); w.postMessage(m); });
  let all = (await Promise.all(workers.map((w, i) => job(w, { kind: 'random', n: Math.ceil(NR / W), seed: 1000 + i })))).flat();
  const fin = () => all.filter((r) => r.ok).sort((a, b) => a.t - b.t);
  console.log('randoms', all.length, 'finished', fin().length, 'best', fin()[0]?.t.toFixed(2), (Date.now() - t0) / 1000 + ' s');
  for (let round = 0; round < (+process.env.ROUNDS || 3); round++) { // refine: mutate the 12 fastest distinct
    const pool = fin().length >= 6 ? fin() : fin().concat(all.filter((r) => !r.ok).sort((a, b) => b.reach - a.reach));
    const el = distinct(pool, 12, 3.5).map((r) => r.route), per = Math.ceil(NM / 3 / W / Math.max(1, el.length));
    const more = (await Promise.all(workers.map((w, i) => job(w, { kind: 'mutate', elite: el, n: per, seed: 5000 + round * 10 + i })))).flat(); all = all.concat(more);
    console.log('refine', round, 'rides', all.length, 'finished', fin().length, 'best', fin()[0]?.t.toFixed(2), 'reach', Math.max(...all.map((r) => r.reach)).toFixed(1));
  }
  workers.forEach((w) => w.terminate());
  const run0 = landed(), straight = [99, 2, 1.4, 1, 0.7].map((v) => ride(run0, straightRoute(v), tick));
  if (!fin().length) { console.log('nothing finished'); process.exit(1); }
  const best = fin()[0], top = distinct(fin(), 8, 3.5), near = top.filter((r) => r.t <= best.t * 1.05);
  const sBest = straight.filter((s) => s.ok).sort((a, b) => a.t - b.t)[0];
  const gates = { best: +best.t.toFixed(2), bestTurns: best.turns, straight: sBest ? +sBest.t.toFixed(2) : 'never', straightRatio: sBest ? +(sBest.t / best.t).toFixed(2) : null, within5: near.length,
    rides: all.length, finished: fin().length, secs: (Date.now() - t0) / 1000 };
  const pass = { straight: !sBest || sBest.t >= best.t * 1.3, turns: best.turns >= 4, routes: near.length >= 3 };
  console.log(JSON.stringify(gates), JSON.stringify(pass));
  // the line each fast route took: its bearing off the lip's where it crosses r 5..20 m (wall 0 is near 8.5-12.5, wall 1 near 13.5-17.5)
  const daAt = (path, R) => { for (const [x, z] of path) { const r = Math.hypot(x - MT.x, z - MT.z); if (r >= R) { let d = Math.atan2(x - MT.x, -(z - MT.z)) - EXIT.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return +d.toFixed(2); } } return null; };
  for (const r of distinct(fin(), 16, 2)) console.log('line', r.t.toFixed(1), 'turns', r.turns, [5, 8, 11, 14, 17, 20].map((R) => daAt(r.path, R)).join(' '));
  writeFileSync(new URL('./route.js', import.meta.url), '// written by explore.mjs: the fastest distinct routes it found (rides ' + all.length + ')\nexport const ROUTES = ' + JSON.stringify(top.map((r) => ({ t: +r.t.toFixed(3), turns: r.turns, ...r.route }))) + ';\n');
}
function distinct(list, n, minApart) { const out = []; for (const r of list) { if (out.every((o) => apart(o.path, r.path) > minApart)) out.push(r); if (out.length >= n) break; } return out; }
