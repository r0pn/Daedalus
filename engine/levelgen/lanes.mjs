// How narrow can a lane be and still be fun? (robert Dec 27 11:24 PM EST) Same 10-turn stretch of road at each lane width,
// driven by the author bot and three simulated hands. node levelgen/lanes.mjs [ball mm] [lively 0..1]
// lively 0 = the ball rolls gentler exactly to scale (then only lane / ball matters, not the ball size).
import { makeRoad, levelFrom, gridFor } from './road.mjs'; import { author, cleanPace } from './flow.mjs'; import { carries } from './carry.mjs';
const d = +process.argv[2] || 6, live = +process.argv[3] || 0, s = d / 11.2, pull = Math.pow(s, 1 - live), TURNS = 10, SEEDS = [1, 2, 3, 4];
const med = (a) => { const b = a.filter((x) => x != null).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; }, f = (x, n = 1) => x == null ? '-' : x.toFixed(n);
console.log(`ball ${d} mm, pull ${pull.toFixed(2)}, ${TURNS}-turn stretch, ${SEEDS.length} roads each`);
console.log('lane/ball | lane mm | free mm | board turns | author s | balls/s | top balls/s | thrill corners % | expert clean x author | regular clean x | casual finish x | casual finish %');
for (const ratio of [1.3, 1.5, 1.75, 2, 2.3, 2.7, 3.2]) { const G = gridFor(d, 0.5, ratio), rows = [];
  let cap = 0; for (let k = 1; k <= 4; k++) cap = Math.max(cap, makeRoad(k, G, 999).turns);
  for (const seed of SEEDS) { const road = makeRoad(seed, G, TURNS), N = Math.min(TURNS, road.turns), { level, info } = levelFrom(road, N, { safeNew: 0 });
    const o = { pull, from: info.centre, maxT: 60 }, au = author(level, { ...o, shorts: [0.3] }); if (au.out !== 'won') { rows.push({}); continue; }
    const line = au.g.p.map((p, i) => [p[0], p[1], au.pr.v[i]]), cs = carries(line).map((c) => c.carry ?? c), th = cs.filter((c) => c >= 0.5 && c < 0.8).length / Math.max(1, cs.length);
    const ex = cleanPace(level, 'expert', { ...o, n: 8 }), re = cleanPace(level, 'regular', { ...o, n: 8 }), ca = cleanPace(level, 'casual', { ...o, n: 8, finish: 'any', share: 0.25 });
    rows.push({ t: au.t, v: au.g.len / au.t / d, top: au.vTop / d, th, ex: ex && ex.t / au.t, re: re && re.t / au.t, ca: ca && ca.t / au.t, car: ca ? ca.rate : 0 }); }
  const m = (k) => med(rows.map((r) => r[k])), cnt = (k) => rows.filter((r) => r[k] != null).length;
  console.log([ratio, f(G.lane), f(G.lane - d), cap, f(m('t')), f(m('v')), f(m('top')), f(100 * (m('th') ?? 0), 0), f(m('ex'), 2) + ` (${cnt('ex')}/${SEEDS.length})`, f(m('re'), 2) + ` (${cnt('re')}/${SEEDS.length})`, f(m('ca'), 2) + ` (${cnt('ca')}/${SEEDS.length})`, f(100 * (m('car') ?? 0), 0)].join(' | ')); }
