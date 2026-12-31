// node levelgen/rooms/prove.mjs [id]  : check, solve, crowd and explore each board; write levels/rooms.js and the sheet
import { writeFileSync, mkdirSync } from 'node:fs';
import { level } from './kit.mjs'; import { SET } from './set.mjs'; import { play, explore } from './bots.mjs'; import { draw, sheet } from './sheet.mjs';
import { checkLevel } from '../../levels/check.js';
const only = process.argv[2], quick = process.argv.includes('--quick'), out = [], pics = [];
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (const d of SET) { const L = level(d); out.push(L); if (only && only !== d.id && only !== '--quick') { continue; }
  const bad = checkLevel(L); console.log(`\n== ${d.id} ${d.name}` + (bad.length ? '  CHECK: ' + bad.join('; ') : ''));
  const s = play(L, d.sol, { trace: true }); console.log(`  solution: ${s.state} in ${s.t} s, ${s.throws} throws` + (s.state !== 'won' ? ` (stopped at step ${s.step}, at ${s.at.map((q) => q.toFixed(0))})` : '')); for (const l of s.log) console.log('    ' + l);
  pics.push(draw(L, { title: `${d.id.slice(3)} ${d.name}`, trace: s.trace }));
  if (quick) continue;
  const rnd = rng(7); let w = 0, n = 60; for (let i = 0; i < n; i++) if (play(L, d.sol, { noise: { pos: 2.5, ang: 5, pow: 0.15 }, rnd }).state === 'won') w++; console.log(`  shaky hand (stops 2.5 mm off, leans 5 deg off): the same plan wins ${Math.round(100 * w / n)}% of first tries`);
  const X = explore(L); console.log(`  explorer: start ${X.start}, finish room ${X.endRoom}, fewest throws to win ${X.win}; places reached: ${[...X.reach].map(([p, k]) => p + '(' + k + ')').join(' ')}`);
  for (const e of X.edges) console.log(`    ${e.from} -> ${'ABCD'[e.hole.portal]}${e.hole === L.__ ? '' : ''}@${e.hole.x.toFixed(0)},${e.hole.z.toFixed(0)}: ` + Object.entries(e.to).map(([p, c]) => `${p} x${c}` + (p === 'WIN' || p === 'LOST' || p === 'loop' ? ` e.g. from ${e.eg[p].join(',')}` : '')).join(', '));
}
writeFileSync(new URL('../../levels/rooms.js', import.meta.url), '// The Backrooms puzzle boards. Data only: written by levelgen/rooms/prove.mjs from levelgen/rooms/set.mjs (never typed by hand). Format: levels/check.js\nexport const ROOMS = [\n' + out.map((L) => '  ' + JSON.stringify(L)).join(',\n') + ',\n];\n');
if (pics.length) { mkdirSync('/tmp/lab', { recursive: true }); writeFileSync('/tmp/lab/sheet.svg', sheet(pics, Math.min(5, pics.length))); }
