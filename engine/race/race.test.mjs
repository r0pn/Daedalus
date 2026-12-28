// Checks for racing: records pack losslessly, a best replays to its time as a ghost, the server check catches tampering,
// the local tables keep the best, medals rank right. Run: node race/race.test.mjs
import { BOARDS } from '../levels/boards.js';
import { makeRun, start, STEP } from '../rules/run.js';
import { makeRecord, recordTick, stamp, TILT_Q } from '../rules/record.js';
import { makeBot } from '../rules/bot.js';
import { pack, unpack, packInts, unpackInts } from './codec.js';
import { ghostOf, ghostAt, authorRun } from './ghost.js';
import { verify } from './verify.js';
import { makeRecords, makeTables, tableKey, detectPlatform } from './records.js';
import { medalTimes, medalFor, nextMedal } from './medals.js';
import { makeCourse, makeTracker } from './course.js';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

// a "hand": the bot with a little wobble, sampled like a 60 Hz phone (holds each value 4 steps), with a clock stamp per frame
function handRun(L, opt = {}) {
  const run = makeRun(L), bot = makeBot(run.board, { speed: opt.speed || 100 }), rec = makeRecord(L, opt.platform || 'iphone', 'test'); rec.aspect = undefined; start(run);
  let hx = 0, hz = 0; const tr = makeTracker(makeCourse(run.board));
  for (let i = 0; i < 240 * 30 && run.state === 'play'; i++) { if (i % 4 === 0) { [hx, hz] = bot.tilt(run.ball); hx += 0.002 * Math.sin(i * 0.05); stamp(run, rec, i * 1000 / 240 * (opt.slow || 1)); } if (opt.every) { const [bx, bz] = bot.tilt(run.ball); recordTick(run, rec, Math.max(-0.087, Math.min(0.087, bx + 2e-4 * (i % 3))), bz); } else recordTick(run, rec, hx, hz); tr.step(run.ball.p.x, run.ball.p.z, run.t); }
  return { run, rec, t: +(Math.round(run.t / STEP) * STEP).toFixed(4), splits: tr.times.slice() };
}

{ const a = [0, 0, 5, -5, 1745, -1745, 1745, -1745, 300, 2]; ok(JSON.stringify(unpackInts(packInts(a))) === JSON.stringify(a), 'codec: ints round trip'); }
const L5 = BOARDS[4], L20 = BOARDS[19];
{ const h = handRun(L5), p = pack(h.rec), back = unpack(JSON.parse(JSON.stringify(p)));
  ok(h.run.state === 'won' && JSON.stringify(back.tilt) === JSON.stringify(h.rec.tilt), `codec: a ${h.t} s record packs to ${JSON.stringify(p).length} bytes (raw ${JSON.stringify(h.rec).length}) and unpacks exactly`);
  const g = ghostOf(L5, back); ok(g.state === 'won' && g.t === h.t, `ghost: the packed record replays to the same time (${g.t} s) on wood`);
  ok(JSON.stringify(g.splits) === JSON.stringify(h.splits) && g.splits.length === 3, `ghost: same split times as the live run (${g.splits.map((x) => x.toFixed(2)).join(', ')})`);
  const q = ghostAt(g, h.t + 1, new Array(7)); const B = h.run.ball.p; ok(Math.hypot(q[0] - B.x, q[2] - B.z) < 2, 'ghost: the path ends where the live ball ended');
  const v = verify(L5, back, h.t); ok(v.verdict === 'ok', `verify: an honest phone-rate record passes (${v.verdict} ${v.flags.join('; ')}, input ${v.rate}/s)`);
  ok(verify(L5, back, h.t - 0.2).verdict === 'reject', 'verify: a claimed time faster than the replay is rejected');
  const bent = { ...back, tilt: back.tilt.slice() }; bent.tilt[200] = 99999; ok(verify(L5, bent, h.t).verdict === 'reject', 'verify: a tilt beyond 5 degrees is rejected');
  const cut = { ...back, tilt: back.tilt.slice(0, back.tilt.length - 400) }; ok(verify(L5, cut, h.t).verdict === 'reject', 'verify: a cut record that does not finish is rejected');
  ok(verify(BOARDS[5], back, h.t).verdict === 'reject', 'verify: a record for another board is rejected'); }
{ const h = handRun(L5, { slow: 1.4 }); ok(verify(L5, h.rec, h.t).verdict === 'flag', 'verify: slowed play (real time 1.4x game time) is held for a look'); }
{ const h = handRun(L5, { every: true }); const v = verify(L5, h.rec, h.t); ok(h.run.state === 'won' && v.verdict === 'flag', `verify: a new tilt every step (program-like) is held for a look (${v.rate}/s)`); }
{ const h = handRun(L20); const g = ghostOf(L20, unpack(pack(h.rec))); ok(h.run.state === 'won' && g.t === h.t, `ghost: replays to the same time on sand (${g.t} s)`); }
{ const a = authorRun(L5); const g = ghostOf(L5, a); ok(a && a.touches === 0 && g.t === a.t, `author: the bot's clean run is a record that replays (${a.t} s, ${a.tilt.length / 2} steps)`); }
{ const st = mem(), R = makeRecords(st, { platform: 'iphone' }), k = tableKey(L5, 141.3 / 65), h = handRun(L5);
  const f1 = R.finish(k, h.rec, h.t, h.splits, 'gold', 1); const f2 = R.finish(k, h.rec, h.t + 0.5, h.splits, 'silver', 2); const f3 = R.finish(k, h.rec, h.t - 0.1, h.splits, 'gold', 3);
  ok(f1.isBest && !f2.isBest && f3.isBest && R.best(k).t === h.t - 0.1, 'records: only a faster time replaces the best');
  ok(R.get(k).top.length === 3 && R.get(k).top[0].t === h.t - 0.1, 'records: local table keeps every finish in order (top ten)');
  ok(R.outbox()[k] && R.outbox()[k].platform === 'iphone' && R.outbox()[k].rec.packed, 'records: the best waits in the outbox, packed, with platform and place, ready to send');
  const R2 = makeRecords(st); ok(R2.best(k) && JSON.stringify(R2.best(k).rec.tilt) === JSON.stringify(h.rec.tilt), 'records: survive a reload');
  R2.setStale(k, 'rules changed'); ok(!R2.best(k) && R2.get(k).stale.length === 1, 'records: a stale best is set aside with its time');
  const T = makeTables(R2); const w = await T.top(k, 'world'); const l = await T.top(k, 'local'); ok(!w.live && w.waiting && l.live && l.rows.length === 3, 'tables: local answers; world says offline, record waiting');
  ok(tableKey(L5, 2.17) !== tableKey(L5, 2.0), 'tables: a different screen shape is a different table'); }
{ const T = medalTimes({ medals: { gold: 2.3, silver: 4, bronze: 5.2 } }, 1.6); ok(medalFor(1.5, T) === 'author' && medalFor(2.3, T) === 'gold' && medalFor(4.1, T) === 'bronze' && medalFor(6, T) === null, 'medals: ladder bronze < silver < gold < author');
  ok(nextMedal(null, T).medal === 'bronze' && nextMedal(3, T).medal === 'gold' && nextMedal(1.5, T) === null, 'medals: next medal to chase');
  ok(medalTimes({ medals: { gold: 1 } }, 2).author === undefined, 'medals: an author slower than gold is not a medal'); }
ok(detectPlatform({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)' }) === 'iphone' && detectPlatform({ userAgent: 'Mozilla/5.0 (Macintosh)', maxTouchPoints: 5 }) === 'ipad', 'platform: iPhone and iPad told apart');
console.log(fails ? fails + ' FAILED' : 'all race checks pass'); process.exit(fails ? 1 : 0);
