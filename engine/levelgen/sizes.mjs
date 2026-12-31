// How long can a maze be on the phone? The same lane rule scaled to smaller balls, pull scaled with the ball
// (robert Dec 27: yes, gentler by the same amount). node levelgen/sizes.mjs [ball mm ...]
import { makeRoad, levelFrom, gridFor } from './road.mjs'; import { author, cleanPace } from './flow.mjs'; import { checkLevel } from '../levels/check.js';
const sizes = process.argv.slice(2).map(Number); if (!sizes.length) sizes.push(11.2, 8, 6, 5, 4, 3);
console.log('ball mm | hole mm | lane mm | wall mm | grid | cells used | turns | line mm | author s | on screen mm/s | balls per s | expert finish s | px ball (460 ppi)');
for (const d of sizes) { const G = gridFor(d), s = G.s; let road = null; for (let seed = 1; seed <= 12; seed++) { const r = makeRoad(seed, G, 999); if (!road || r.path.length > road.path.length) road = r; }
  const { level, info } = levelFrom(road, road.turns, { pockets: false }), bad = checkLevel(level), t0 = Date.now(), au = author(level, { pull: s, from: info.centre, maxT: 120, shorts: [0.3], holes: [3 * s] });
  const ex = au.out === 'won' && info.cells < 80 ? cleanPace(level, 'expert', { pull: s, from: info.centre, n: 8, maxT: 120, margins: [3 * s], finish: 'any' }) : null;
  console.log([d, (2 * G.hole).toFixed(1), (19.67 * s).toFixed(1), G.t.toFixed(1), G.nx + ' x ' + G.nz, info.cells + ' of ' + G.nx * G.nz, road.turns, au.g ? Math.round(au.g.len) : '-', au.t ? au.t.toFixed(1) : au.out, au.t ? Math.round(au.g.len / au.t) : '-', au.t ? (au.g.len / au.t / d).toFixed(1) : '-', ex ? ex.t.toFixed(1) : (info.cells < 80 ? 'never' : 'not run'), Math.round(d * 460 / 25.4)].join(' | '), bad.join(';'), `(${Date.now() - t0} ms)`); }
