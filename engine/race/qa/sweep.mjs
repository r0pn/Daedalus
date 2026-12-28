// Every board: the author run packs, replays to its time as a ghost, and passes the server check. node race/qa/sweep.mjs
import { BOARDS } from '../../levels/boards.js';
import { GEN } from '../../levelgen/out/set-a.js';
import { authorRun, ghostOf } from '../ghost.js';
import { pack, unpack } from '../codec.js';
import { verify } from '../verify.js';
import { medalTimes } from '../medals.js';
let bad = 0;
for (const L of [...BOARDS, ...GEN]) { const t0 = performance.now(); const a = authorRun(L); if (!a) { console.log(L.id, 'no author run'); bad++; continue; }
  const back = unpack(JSON.parse(JSON.stringify(pack(a)))), g = ghostOf(L, back), v = verify(L, back, a.t), M = medalTimes(L, a.t);
  const okk = g.state === 'won' && g.t === a.t && v.verdict !== 'reject'; if (!okk) bad++;
  console.log((okk ? 'ok  ' : 'BAD ') + L.id.padEnd(10), (L.cover ? L.cover.mat : L.water ? 'water' : L.floor).padEnd(6), 'author', a.t.toFixed(2), 'touch', a.touches, 'gold', M.gold, M.author ? 'AUTHOR MEDAL' : 'author slower than gold', JSON.stringify(pack(a)).length + 'B', g.splits.length + ' splits', v.verdict, Math.round(performance.now() - t0) + 'ms'); }
console.log(bad ? bad + ' BAD' : 'all boards replay'); process.exit(bad ? 1 : 0);
