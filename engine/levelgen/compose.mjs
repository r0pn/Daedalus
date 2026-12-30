// Hand-composed boards (pictures for robert, Dec 29): three versions of run 2 level 23 built from deliberate pieces
// (slalom, gate, fast straight into a braking bend, risky shortcut against a safe detour), each checked by the author bot
// and the simulated players.   node levelgen/compose.mjs -> out/run-29/level-N.json (then sheetruns.mjs 29)
import fs from 'fs';
import { author } from './flow.mjs';
import { crowd, medals, difficulty } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';
const W = 65, H = 141.3, X = W / 2, Z = H / 2, BALL = 3, R = BALL / 2, T = 0.8, HR = 1.59, s = BALL / 11.2, r2 = (x) => +x.toFixed(2);
const Hw = (x0, x1, z) => [x0, x1, z - T / 2, z + T / 2], Vw = (x, z0, z1) => [x - T / 2, x + T / 2, z0, z1];
// pieces: each returns holes [x, z]
const slalom = (x0, z0, x1, z1, n, amp) => { const out = [], dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, sg = i % 2 ? 1 : -1; out.push([x0 + dx * t + nx * amp * sg, z0 + dz * t + nz * amp * sg]); } return out; };
const gate = (x, z, gap, across = 'x') => { const d = gap / 2 + HR; return across === 'x' ? [[x - d, z], [x + d, z]] : [[x, z - d], [x, z + d]]; };
const row = (x0, z0, x1, z1, n) => { const out = []; for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); out.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]); } return out; };

const BOARDS = {
  // A. Five wide rows, one idea per row: slalom, narrowing gates, a fast straight with a guarded shortcut, a diamond, a ringed finish.
  A: () => { const zs = [42, 14, -14, -42], walls = [Hw(-X, 14, zs[0]), Hw(-14, X, zs[1]), Hw(-X, 14, zs[2]), Hw(-14, X, zs[3])], holes = [];
    holes.push(...slalom(-22, 56, 16, 56, 6, 4.5));                                   // row 1: slalom, left to right
    holes.push(...gate(12, 28, 9, 'z'), ...gate(0, 28, 7.5, 'z'), ...gate(-12, 28, 6, 'z')); // row 2: three gates, each narrower
    holes.push([23, 21], [28, 35]);                                                    // outside of the bend into row 2
    holes.push(...row(-27, -5, -27, 5, 3), [-20, 0]);                                  // row 3: braking wall of holes at the end of the straight
    holes.push([4, -6], [10, 6]);                                                      // a light chicane on the straight
    holes.push([-22, -21], [-28, -35]);
    holes.push([-6, -28], [0, -22], [6, -28], [0, -34], [12, -22], [12, -34], [-12, -22], [-12, -34]); // row 4: diamond field, thread any way
    holes.push([22, -49], [28, -56]);
    holes.push(...gate(8, -56, 6.5, 'z'), [-14, -50], [-14, -62], [-20, -47], [-26, -50]); // row 5: a gate, then the finish ringed
    return { start: [-28, 56], end: [-22, -57], walls, holes, note: 'A: one idea per row' }; },
  // B. Three ways up: a straight middle through a dense slalom (fast, risky), a left lane of gates (medium), a right zigzag with no hole (slow, safe).
  B: () => { const walls = [Vw(-9, -48, 52), Vw(9, -48, 52)], holes = [];
    for (const [i, z] of [40, 22, 4, -14, -32].entries()) walls.push(i % 2 ? Hw(20, X, z) : Hw(9, 21, z)); // right lane baffles: a hole-free zigzag
    holes.push(...slalom(0, 50, 0, -46, 13, 3.4));                                     // middle: thirteen holes to weave
    holes.push([-5.5, 56], [5.5, 56]);                                                 // mouth of the middle: you choose to enter
    for (const [i, z] of [36, 14, -8, -30].entries()) holes.push(...gate(-20.5, z, 9 - i * 1.2, 'x')); // left: four gates, each narrower
    holes.push([-27, 25], [-14, 3], [-27, -19]);                                       // left: one stray hole between gates
    holes.push(...row(-24, -56, -8, -56, 4), ...row(8, -56, 24, -56, 4), [0, -52]);    // the top: a broken rail in front of the finish
    return { start: [0, 64], end: [0, -64], walls, holes, note: 'B: three ways up' }; },
  // C. A racetrack: long clear straight to gather speed, braking bend with holes outside, slalom down the middle, hairpin, gates up to the finish.
  C: () => { const walls = [Vw(-11, -48, Z), Vw(11, -Z, 48)], holes = [];
    holes.push(...row(-29, -66, -14, -66, 4), [-29, -58], [-6, -66]);                  // overshoot the first bend and you are in these
    holes.push([-14.5, -44]);                                                          // apex hole: cut the bend too tight
    holes.push(...slalom(0, -44, 0, 44, 9, 4.2));                                      // middle lane down: slalom
    holes.push(...row(-6, 66, 8, 66, 3), [14.5, 44], [-6.5, 58]);                      // hairpin: outside rail and apex
    holes.push(...gate(21.5, 30, 9, 'x'), ...gate(21.5, 8, 7.5, 'x'), ...gate(21.5, -14, 6.5, 'x'), ...gate(21.5, -36, 5.5, 'x')); // right lane up: four gates, each narrower
    holes.push([16, -62], [28, -52]);                                                  // finish flanked
    holes.push([-27, 20], [-16, -8]);                                                  // the straight is not free: two holes to pass at speed
    return { start: [-21.5, 64], end: [24, -63], walls, holes, note: 'C: racetrack' }; },
};
const dir = new URL('./out/run-29/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
const old = JSON.parse(fs.readFileSync(new URL('./out/run-2/level-23.json', import.meta.url))); old.info.adds = 'today (generator)'; old.info.level = 1; fs.writeFileSync(new URL('level-1.json', dir), JSON.stringify(old));
let n = 2; for (const k of Object.keys(BOARDS)) { const b = BOARDS[k](), level = { id: 'c-' + k, name: 'Composed ' + k, floor: 'birch', weather: 'dawn', ball: { r: R }, start: b.start, end: [...b.end, HR], walls: b.walls.map((w) => w.map(r2)), holes: b.holes.map((h) => [r2(h[0]), r2(h[1]), HR]), seed: 1, turns: b.walls.length, play: { road: 18, gold: 6, gate: 5.5 } };
  let gap = 1e9, pass = 1e9; for (const h of level.holes) { for (const w of level.walls) gap = Math.min(gap, Math.hypot(h[0] - Math.max(w[0], Math.min(w[1], h[0])), h[1] - Math.max(w[2], Math.min(w[3], h[1]))) - HR); gap = Math.min(gap, X - Math.abs(h[0]) - HR, Z - Math.abs(h[1]) - HR); for (const q of level.holes) if (q !== h) pass = Math.min(pass, Math.hypot(h[0] - q[0], h[1] - q[1]) - 2 * HR); }
  const A = author(level, { pull: s, maxT: 120 }); if (!A.g) { console.log(k, 'NO CLEAN BOT RUN', 'gap', r2(gap), 'pass', r2(pass)); continue; }
  const g = A.g, st = Math.max(1, Math.round(g.p.length / 400)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([r2(g.p[i][0]), r2(g.p[i][1]), Math.round(A.pr.v[i])]);
  const C = crowd(level, { n: 60, tries: 10 }); level.medals = medals(C, A.t); const bad = checkLevel(level); if (bad.length) console.log(k, 'format:', bad.join('; '));
  const info = { run: 29, level: n, adds: b.note, target: 20, author: r2(A.t), vTop: Math.round(A.vTop), walls: level.walls.length, holes: level.holes.length, ball: BALL, wantFirst: 0.42, crowd: { finish1: C.finish1, finishAll: C.finishAll, difficulty: difficulty(C) } };
  fs.writeFileSync(new URL(`level-${n}.json`, dir), JSON.stringify({ level, info })); console.log(k, 'bot', info.author, 's top', info.vTop, 'holes', info.holes, 'walls', info.walls, 'first', C.finish1, 'ten', C.finishAll, 'rim-wall gap', r2(gap), 'hole-hole', r2(pass)); n++; }
