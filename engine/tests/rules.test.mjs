// Checks every build must pass, run without a screen: node tests/rules.test.mjs
import { BOARDS } from '../levels/boards.js'; import { checkLevel } from '../levels/check.js';
import { makeRun, start, tick, STEP, TILT_MAX } from '../rules/run.js'; import { botRun } from '../rules/bot.js';
import { G, MAT } from '../core/materials.js';
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const open = { id: 't', name: 't', floor: 'birch', weather: 'dawn', start: [0, -60], end: [25, 62, 7], walls: [], holes: [] };
const drive = (run, tx, tz, secs) => { for (let i = 0; i < secs / STEP; i++) tick(run, tx, tz); };

{ // 1 the roll obeys the rolling-sphere law: a = 5/7 g sin(tilt) - roll g
  const run = makeRun(open); const a = 3 * Math.PI / 180; drive(run, 0, a, 1); start(run); run.ball.v.z = 0; const z0 = run.ball.p.z; drive(run, 0, a, 0.5);
  const want = 0.5 * (5 / 7 * G * Math.sin(a) - MAT.birch.roll * G) * 0.25, got = run.ball.p.z - z0;
  ok(Math.abs(got / want - 1) < 0.02, `roll law: ${got.toFixed(2)} mm in 0.5 s at 3 deg, law says ${want.toFixed(2)}`); }
{ // 2 a level board holds a resting ball; a hair of tilt does not start it
  const run = makeRun(open); start(run); drive(run, 0.1 * Math.PI / 180, 0, 2); ok(Math.hypot(run.ball.v.x, run.ball.v.z) === 0, 'rest: 0.1 deg does not move the ball'); }
{ // 3 nothing leaves a wall faster than it came
  const run = makeRun(open); start(run); let worst = 0; for (const s of [20, 80, 200, 500]) { run.ball.p.x = 20; run.ball.p.z = 0; run.ball.v.x = s; run.ball.v.z = s * 0.3; const in0 = Math.hypot(s, s * 0.3); drive(run, 0, 0, 0.2); worst = Math.max(worst, Math.hypot(run.ball.v.x, run.ball.v.z) / in0); }
  ok(worst < 1, `wall: fastest exit is ${(worst * 100).toFixed(0)}% of entry speed`); }
{ // 4 the same inputs give the same run
  const go = () => { const r = makeRun(BOARDS[1]); start(r); for (let i = 0; i < 2000; i++) tick(r, Math.sin(i / 90) * 0.06, Math.cos(i / 70) * 0.06); return JSON.stringify(r.ball.p); };
  ok(go() === go(), 'same inputs, same run'); }
{ // 5 falling in is geometry: a ball falls into a hole it fits, and rides over one it is wider than
  const lv = { ...open, holes: [[0, 0, 7]] }; let r = makeRun(lv); r.ball.p.z = -20; start(r); drive(r, 0, 2 * Math.PI / 180, 3); ok(r.state === 'lost', 'a 5.6 mm ball falls into a 7 mm hole: ' + r.state);
  r = makeRun({ ...lv, ball: { r: 9, mat: 'bronze' } }); r.ball.p.z = -20; start(r); drive(r, 0, TILT_MAX, 3); ok(r.state === 'play' && r.ball.p.y > 0, 'a 9 mm ball cannot fall into a 7 mm hole: it sits ' + (9 - r.ball.p.y).toFixed(1) + ' mm down in its cup'); }
{ // 6 every board: right format, a road exists, a careful bot finishes with no hard wall hit, from the start and from 1 mm off it
  let all = true; const rows = [];
  for (const L of BOARDS) { const bad = checkLevel(L); if (bad.length) { all = false; console.log('   ', L.id, bad.join('; ')); continue; }
    const r = botRun(L, { speed: 70 }), fast = botRun(L), offs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((o) => botRun(L, { speed: 70, offset: o }).state), wins = offs.filter((s) => s === 'won').length;
    rows.push(`${L.id} careful ${r.state} ${r.t}s hits ${r.hits} spread ${wins}/4 | racing ${fast.state} ${fast.t}s hits ${fast.hits} | road ${r.length}mm`); if (r.state !== 'won' || r.hits > 0 || wins < 4) all = false; }
  console.log(rows.map((r) => '    ' + r).join('\n')); ok(all, `all ${BOARDS.length} boards pass the format check and a careful bot finishes each from 5 starts without a hard wall hit`); }
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
