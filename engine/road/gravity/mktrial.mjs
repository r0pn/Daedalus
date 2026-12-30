// The trial of Dec 30 (robert: 'all levels can be won by not tilting the ball. zero thrill'): tracks 1, 6, 12, 23 of the generator's set with
// low edges (55 deg; track 1 only from its first gate on, so its opening still carries a ball nobody steers), a fall = back to the last gate
// after 1.5 s at 70% of the speed it had there, and 30% slower again for each fall in a row at the same gate, so nobody is stuck at
// one bend (Mac check: a hand that leans but never brakes fell there forever) (track 1: back 700 mm as before), and a gate about every 7 m. Tall and flat sides asked for by name stay. Writes trial4.js. Run: node mktrial.mjs
import { writeFileSync } from 'node:fs';
import { GEN4 } from './gen4.js';
import { buildTrack, ride, BOTS, selfCross } from './api.js';
const len = (c) => c[0] === 's' ? c[1] : c[0] === 't' ? Math.abs(c[1]) * Math.PI / 180 * c[2] : 0, out = [];
const make = (k, deg) => { const g = GEN4[k - 1], spec = [['set', k > 1 ? { respawn: 'gate', offTime: 1.5, keep: 0.7, calm: 0.7 } : { offTime: 1.5 }]]; /* track 1: a fall only sets the ball back a little, so a ball nobody steers still gets down, slowly (Hana) */ if (k > 1) spec.push(['edges', deg]); let since = 0, first = k > 1;
  for (const c of g.spec) { if (c[0] === 'gate') { since = 0; spec.push(c); if (!first) { spec.push(['edges', deg]); first = true; } continue; } if (since > 7000 && c[0] !== 'sides') { spec.push(['gate']); since = 0; } spec.push(c); since += len(c); }
  const tr = buildTrack(spec), a = ride(tr, BOTS.author), n = ride(tr, BOTS.nobody); return { k, g, deg, spec, tr, a, n }; };
// each slot: the first candidate the steering bot rides clean and within 25% of its old time (the generator has not re-proven these: that is its job after the trial)
for (const slot of [[1], [6, 7], [12, 13, 11], [23, 22, 21, 20, 19]]) { let pick = null; for (const k of slot) { for (const deg of [55, 60]) { const t = make(k, deg); console.log('  tried', k, deg, 'author', t.a.finished ? t.a.time.toFixed(2) : 'DNF', 'offs', t.a.offs); if (t.a.finished && !t.a.offs && t.a.time < t.g.medals.author * 1.25) { pick = t; break; } } if (pick) break; }
  if (!pick) { console.log('NO CLEAN CANDIDATE for', slot); process.exit(1); } const { k, g, spec, tr, a, n, deg } = pick, r2 = (x) => Math.round(x * 100) / 100;
  console.log('track', k, 'edges', deg, 'gates', tr.gates.length - 1, 'author', a.time.toFixed(2), 'top', (a.top / 1000).toFixed(2), '| nobody', n.finished ? n.time.toFixed(2) : 'never finishes', 'falls', n.offs, '| was author', g.medals.author, 'cross', selfCross(tr));
  out.push({ id: 'trial-' + String(k).padStart(2, '0'), name: 'Track ' + k, n: k, spec, medals: { author: r2(a.time), gold: r2(a.time + Math.max(0.6, a.time * 0.08)), silver: r2(a.time * 1.25), bronze: r2(a.time * 1.6) }, nobody: n.finished ? r2(n.time) : null, nobodyOffs: n.offs }); }
writeFileSync(new URL('./trial4.js', import.meta.url), '// Made by mktrial.mjs. Do not edit: run it again.\nexport const TRIAL4 = ' + JSON.stringify(out) + ';\n');
