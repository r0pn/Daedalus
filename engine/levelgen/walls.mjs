// What should a wall touch cost? (robert Dec 27: a touch should slow you like starting again, but a wall can be used to bounce.)
// Runs the kept set with a wall-leaning bot at several wall scrub values; changes the material only in memory.
import fs from 'fs'; import { MAT } from '../core/materials.js'; import { geom, profile, drive } from './flow.mjs';
const boards = JSON.parse(fs.readFileSync(new URL('./out/' + (process.argv[2] || 'set-a') + '.json', import.meta.url))), keep = MAT.birchWall.slide;
console.log('wall slide | boards where leaning on walls beats the author run | mean gain of the leaner | speed kept by a 45 degree hit at 200 mm/s');
for (const slide of [keep, 0.3, 0.5, 0.7, 0.9]) { MAT.birchWall.slide = slide; let wins = 0, gain = 0, n = 0;
  for (const L of boards) { const g = geom(L.line.map((p) => [p[0], p[1]])); let b = null;
    for (const grip of [1.3, 1.6, 2, 2.6, 3.5]) { const r = drive(L, g, profile(g, { grip, vEnd: 250 })); if (r.out === 'won' && r.touches > 0 && (!b || r.t < b.t)) b = r; }
    if (b) { n++; gain += 1 - b.t / L.medals.author; if (b.t < L.medals.author * 0.98) wins++; } }
  const hit = 141, e = 0.9 * 0.42 * (1 - 0.22 * hit / 500), tf = 1 - slide * Math.min(1, hit / 300), kept = Math.hypot(141 * e, 141) * tf / 200;
  console.log([slide, wins + ' of ' + boards.length, n ? (100 * gain / n).toFixed(0) + '%' : '-', (100 * kept).toFixed(0) + '%'].join(' | ')); }
MAT.birchWall.slide = keep;
