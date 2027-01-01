// Where do simulated first tries end? Tallies won / lost at (x, z) / stall at (x, z) for stored boards, on the board as shown.
//   node levelgen/whereout.mjs <run dir under out/> <board numbers...>
import fs from 'fs'; import { crowd } from './crowd.mjs'; import { squeeze } from './flow.mjs';
const [dir, ...ns] = process.argv.slice(2), sq = squeeze();
for (const n of ns) { const J = JSON.parse(fs.readFileSync(new URL(`./out/${dir}/level-${n}.json`, import.meta.url))), lv = J.level || J, C = crowd(lv, { n: 20, tries: 1, trace: true, keep: true }), tally = {};
  for (const p of C.players) { const r = p.first, e = r.trace[r.trace.length - 1], k = r.out === 'won' ? 'won' : `${r.out} at ${Math.round(e[0] / 4) * 4},${Math.round(e[1] / 4) * 4}`; tally[k] = (tally[k] || 0) + 1; }
  console.log(n, lv.name, JSON.stringify(tally), '| holes', JSON.stringify(lv.holes.map((h) => [Math.round(h[0]), Math.round(h[1] * sq)])), 'finish', Math.round(lv.end[0]), Math.round(lv.end[1] * sq)); }
