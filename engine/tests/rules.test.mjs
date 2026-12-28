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

{ // 7 golf lip-out: no rule of its own, only the ball leaning on a real rim. Dead centre drops; off centre and quick, the rim bends the path and lets it go
  const lv = { ...open, start: [0, 50], end: [0, -62, 6.3], holes: [[0, 0, 6.3]] }, shot = (off, sp) => { const r = makeRun(lv); start(r); r.ball.p.x = off; r.ball.p.z = 25; r.ball.v.z = -sp; let rim = 0;
    for (let i = 0; i < 480 && r.state === 'play' && r.ball.p.z > -25; i++) { tick(r, 0, 0); if (r.events.some((e) => e.kind === 'rim')) rim++; } return { state: r.state, rim, turn: Math.atan2(r.ball.v.x, -r.ball.v.z) * 180 / Math.PI, kept: Math.hypot(r.ball.v.x, r.ball.v.z) / sp }; };
  const mid = shot(0, 150), slow = shot(5, 60), lip = shot(5, 220), graze = shot(5.8, 150), wide = shot(12.2, 150), mirror = shot(-5, 220);
  ok(mid.state === 'lost' && slow.state === 'lost', 'hole: a centred ball and a slow off-centre ball drop in');
  ok(lip.state === 'play' && lip.rim > 3 && Math.abs(lip.turn) > 15 && lip.kept > 0.8, `lip-out: 5 mm off centre at 220 mm/s the rim swings the ball ${lip.turn.toFixed(0)} deg and lets it go with ${(lip.kept * 100).toFixed(0)}% of its speed`);
  ok(graze.state === 'play' && Math.abs(graze.turn) > 5 && Math.abs(graze.turn) < Math.abs(lip.turn), `lip-out: a graze turns less (${graze.turn.toFixed(0)} deg)`);
  ok(wide.state === 'play' && wide.rim === 0 && Math.abs(wide.turn) < 0.5, 'hole: a ball that passes clear of the rim is not pulled at all (no magnetism)');
  ok(Math.abs(mirror.turn + lip.turn) < 0.5, 'lip-out: the same on both sides of the hole'); }

{ // 8 loose matter: one rule for sand, snow and mud. Nothing is lost, heaps are round, the layer pours into holes and over walls
  const base = { ...open, start: [-20, -55], end: [25, 62, 6.3], holes: [[10, 20, 6.3]], walls: [[-32.5, 0, 38, 41]] };
  for (const m of ['sand', 'snow', 'mud']) { const r = makeRun({ ...base, cover: { mat: m } }), L = r.board.loose; start(r); drive(r, 3 * Math.PI / 180, 4 * Math.PI / 180, 1.2); drive(r, -4 * Math.PI / 180, 2 * Math.PI / 180, 1.0);
    const err = L.volume() + L.packedDown + L.drained - L.poured; ok(Math.abs(err) < L.poured * 1e-4 && L.packedDown > 5, `${m}: matter is counted, ${L.poured.toFixed(0)} mm3 poured = lying + ${L.packedDown.toFixed(0)} packed + ${L.drained.toFixed(0)} down the holes (off by ${err.toFixed(2)})`); }
  { // a diagonal rut has no steps: along its edge the surface must not ripple with the grid
    const r = makeRun({ ...open, start: [-20, -40], cover: { mat: 'mud' } }), L = r.board.loose, b = r.ball; start(r); const a = 5 * Math.PI / 180; drive(r, a * 0.6, a * 0.8, 1.0);
    const ux = b.v.x / Math.hypot(b.v.x, b.v.z), uz = b.v.z / Math.hypot(b.v.x, b.v.z), x0 = -20 + ux * 12, z0 = -40 + uz * 12; let worst = 0;
    for (const side of [-3.2, -2.4, 2.4, 3.2]) { const v = []; for (let s = 0; s < 12; s += 0.1) v.push(L.depthAt(x0 + ux * s - uz * side, z0 + uz * s + ux * side)); for (let i = 5; i < v.length - 5; i++) { let mean = 0; for (let k = -5; k <= 5; k++) mean += v[i + k]; worst = Math.max(worst, Math.abs(v[i] - mean / 11)); } }
    ok(Math.hypot(b.p.x + 20, b.p.z + 40) > 30 && worst < 0.06, `diagonal rut: its edge ripples ${worst.toFixed(3)} mm (limit 0.06): no staircase`); }
  { // a heap is round, and it climbs a wall and spills over it once it is higher than the wall
    const r = makeRun({ ...base, cover: { mat: 'sand' } }), L = r.board.loose; L.pour(15, -30, 900); for (let i = 0; i < 2000 && L.dirty; i++) L.step(1 / 60);
    const top = L.depthAt(15, -30), ax = L.depthAt(19, -30) - L.depth, dg = L.depthAt(15 + 4 * Math.SQRT1_2, -30 + 4 * Math.SQRT1_2) - L.depth, slope = Math.atan((top - L.depthAt(18, -30)) / 3) * 180 / Math.PI;
    ok(Math.abs(ax - dg) < 0.35 && slope > 25 && slope < 36, `heap: round (4 mm out it stands ${ax.toFixed(2)} mm along the grid, ${dg.toFixed(2)} mm across it) at its rest angle (${slope.toFixed(0)} deg, sand rests at 33)`);
    const far0 = L.depthAt(-15, 45); for (let k = 0; k < 400; k++) { L.pour(-15, 34, 60, 3); for (let i = 0; i < 6; i++) L.step(1 / 60); } for (let i = 0; i < 3000 && L.dirty; i++) L.step(1 / 60);
    const err = L.volume() + L.packedDown + L.drained - L.poured; ok(L.depthAt(-15, 45) > far0 + 1 && L.topAt(-15, 39.5) > r.board.wallH && Math.abs(err) < L.poured * 1e-4, `wall: sand heaped behind a wall climbs it and spills over (far side rose ${(L.depthAt(-15, 45) - far0).toFixed(1)} mm, ${(L.topAt(-15, 39.5) - r.board.wallH).toFixed(1)} mm lies on the wall top)`); }
  { const r = makeRun({ ...base, cover: { mat: 'sand' } }), L = r.board.loose; L.pour(10, 12, 300, 2); for (let i = 0; i < 2000 && L.dirty; i++) L.step(1 / 60); ok(L.drained > 100, `hole: sand poured beside a hole runs into it (${L.drained.toFixed(0)} of 300 mm3 fell through)`); }
  { // the funnel of sand round a hole may draw the ball a little, never grab it: a ball passing 9.5 mm from the centre keeps its line
    const r = makeRun({ ...open, start: [9.5, 40], end: [0, -62, 6.3], holes: [[0, 0, 6.3]], cover: { mat: 'sand' } }), b = r.ball; start(r); b.v.z = -70; for (let i = 0; i < 480 && r.state === 'play' && b.p.z > -20; i++) tick(r, 0, -1.2 * Math.PI / 180);
    ok(r.state === 'play' && b.p.x > 6.5, `funnel: on sand a ball passing 3 mm clear of a hole's rim is drawn ${(9.5 - b.p.x).toFixed(1)} mm toward it and rolls on`); }
  { // cost is counted in work, not in this machine's time: how many tiles of the board are awake on average while a ball wanders on sand
    const t0 = Date.now(), r = makeRun({ ...base, holes: [], cover: { mat: 'sand' } }), L = r.board.loose; start(r); const t1 = Date.now(); let awake = 0; for (let i = 0; i < 2400; i++) { const k = i / 240; tick(r, Math.sin(k * 2.1) * TILT_MAX, Math.cos(k * 1.3) * TILT_MAX); awake += L.dirty; }
    const all = Math.ceil(L.NX / 8) * Math.ceil(L.NZ / 8); for (let i = 0; i < 240 * 30 && L.dirty; i++) tick(r, 0, 0);
    ok(awake / 2400 < all * 0.25 && L.dirty === 0, `cost: ${(awake / 2400).toFixed(0)} of ${all} tiles awake on average while the ball wanders on sand, the board goes fully quiet after play (here ${((Date.now() - t1) / 11).toFixed(0)} ms a second of play, pouring ${t1 - t0} ms)`); }
}

{ // 8b water: it stays put on a level board, runs to the low side of a tilted one, is held by a hole's edge until it stands deep, and none is lost
  const lv = { ...open, start: [0, -60], end: [25, 62, 6.3], holes: [[-15, -20, 6.3]], walls: [[-32.5, 0, 20, 23]], water: { depth: 1.2 } }, r = makeRun(lv), A = r.board.water; start(r); r.ball.v.z = 0;
  const com = () => { let s = 0, m = 0; for (let j = 0; j < A.NZ; j++) for (let i = 0; i < A.NX; i++) { const v = A.w[j * A.NX + i]; s += v * A.Z(j); m += v; } return s / m; };
  const z0 = com(); drive(r, 0, 0, 2); ok(A.drained === 0 && Math.abs(com() - z0) < 0.01 && A.still, 'water: on a level board it stands still and no hole swallows it (the edges hold 1.2 mm back)');
  drive(r, 0, 1.5 * Math.PI / 180, 3); const z1 = com(), low = A.depthAt(0, 60), high = A.depthAt(0, -60); ok(z1 > z0 + 8 && low > high + 0.6, `water: tilted 1.5 deg it runs to the low side (${high.toFixed(2)} mm at the high end, ${low.toFixed(2)} mm at the low end)`);
  drive(r, 0, 0, 0.5); r.ball.v.x = r.ball.v.z = 0; drive(r, 0, 0, 14); ok(A.still, 'water: level again and the ball stopped, it comes to rest within 15 s (a still sheet costs nothing)');
  drive(r, 0, 5 * Math.PI / 180, 3); const err = A.volume() + A.drained - A.poured; ok(A.drained > 300 && A.drained < A.poured * 0.9 && Math.abs(err) < 1 && Math.max(...A.w) < 14, `water: tilted hard it stands deep at the low end and pours out through the hole there (${A.drained.toFixed(0)} of ${A.poured.toFixed(0)} mm3), all counted (off by ${err.toFixed(2)})`);
  const dry = makeRun({ ...lv, water: undefined }), wet = makeRun({ ...lv, holes: [], walls: [], water: { depth: 2.5 } }), d2 = makeRun({ ...lv, holes: [], walls: [], water: undefined }); for (const q of [wet, d2]) { start(q); drive(q, 0, 4 * Math.PI / 180, 0.8); }
  ok(wet.ball.p.z < d2.ball.p.z - 3 && wet.ball.p.z > d2.ball.p.z * 0.4 - 40, `water: wading 2.5 mm of water slows the ball (${(wet.ball.p.z + 60).toFixed(0)} mm rolled against ${(d2.ball.p.z + 60).toFixed(0)} mm dry)`); }

{ // 9 a record plays again exactly: same board + same tilt numbers = same result to the step, on bare wood and on sand
  const { makeRecord, recordTick, stamp, replay, pace } = await import('../rules/record.js'); const { makeBot } = await import('../rules/bot.js');
  for (const L of [BOARDS[2], BOARDS[22]]) { const run = makeRun(L), bot = makeBot(run.board, { speed: 70 }), rec = makeRecord(L, 'test', 'test'); start(run);
    for (let i = 0; i < 240 * 20 && run.state === 'play'; i++) { const [tx, tz] = bot.tilt(run.ball); recordTick(run, rec, tx + 0.001 * Math.sin(i * 0.37), tz); if (i % 4 === 0) stamp(run, rec, i * 1000 / 240); }
    const again = replay(L, JSON.parse(JSON.stringify(rec))), p = pace(rec);
    ok(run.state === 'won' && again.state === 'won' && again.steps === Math.round(run.t / STEP) && Math.abs(p - 1) < 0.01, `record: ${L.id} replays to the same step (${again.steps} steps, ${again.t.toFixed(3)} s), real time matches game time (${p.toFixed(3)}), ${JSON.stringify(rec).length} bytes`); } }
console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
