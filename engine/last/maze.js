// The last level's floors, as plain level data (levels/check.js format) plus what a level cannot say yet:
// which hole is a trap, a long way or a shortcut, and which walls are thin enough to fail.
// Three tight mazes on the standard box, for the small ball. Same seed, same mazes, on every machine.
import { BOX } from '../core/board.js';

export const CX = 6, CZ = 13, FLOORS = 5;                 // cells across and along; floors
export const BALL_R = 3, HOLE_R = 4.2, WALL_T = 2, WEAK_T = 1.5, WEAK_H = 7;   // mm
const cw = BOX.w / CX, ch = BOX.h / CZ, id = (c, r) => r * CX + c, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
export const cellX = (i) => -BOX.w / 2 + (i % CX + 0.5) * cw, cellZ = (i) => -BOX.h / 2 + (Math.floor(i / CX) + 0.5) * ch;   // design mm (z is stretched by the board's zs)

export function makeMazes(seed0 = 20261228) {
  let seed = seed0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nbrs = (open, i) => { const c = i % CX, r = (i - c) / CX, out = []; for (const [dx, dz] of DIRS) { const x = c + dx, z = r + dz; if (x >= 0 && z >= 0 && x < CX && z < CZ && open.has(key(i, id(x, z)))) out.push(id(x, z)); } return out; };
  const bfs = (open, from) => { const d = new Array(CX * CZ).fill(Infinity), q = from.map(([i, v]) => { d[i] = v; return i; }); for (let h = 0; h < q.length; h++) { q.sort((a, b) => d[a] - d[b]); const i = q[h]; for (const j of nbrs(open, i)) if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } return d; };
  const maze = () => { const open = new Set(), seen = new Set([0]), stack = [[0, 0]];       // one twisting tree of corridors, plus a few loops
    while (stack.length) { const [c, r] = stack[stack.length - 1], o = DIRS.map(([dx, dz]) => [c + dx, r + dz]).filter(([x, z]) => x >= 0 && z >= 0 && x < CX && z < CZ && !seen.has(id(x, z)));
      if (!o.length) { stack.pop(); continue; } const [x, z] = o[Math.floor(rnd() * o.length)]; open.add(key(id(c, r), id(x, z))); seen.add(id(x, z)); stack.push([x, z]); }
    for (let n = 0; n < 3; n++) { const c = 1 + Math.floor(rnd() * (CX - 2)), r = 1 + Math.floor(rnd() * (CZ - 2)), [dx, dz] = DIRS[Math.floor(rnd() * 4)]; open.add(key(id(c, r), id(c + dx, r + dz))); }
    return open; };
  const F = []; for (let f = 0; f < FLOORS; f++) F.push({ open: maze(), holes: [], weak: [] });
  // from the bottom up, so every hole is known for what it is
  const last = F[FLOORS - 1], d0 = bfs(last.open, [[0, 0]]); const EXIT = d0.indexOf(Math.max(...d0)); const goal = []; goal[FLOORS - 1] = bfs(last.open, [[EXIT, 0]]);
  for (let f = FLOORS - 2; f >= 0; f--) { const up = F[f], down = F[f + 1], ends = [];
    for (let i = 1; i < CX * CZ; i++) if (nbrs(up.open, i).length === 1 && !down.holes.some((h) => h.i === i) && !(f + 1 === FLOORS - 1 && i === EXIT)) ends.push(i);
    const whole = (open) => bfs(open, [[f + 1 === FLOORS - 1 ? EXIT : 0, 0]]).filter(isFinite).length;
    const trap = ends.find((i) => { if (goal[f + 1][i] < 5) return false; const cut = nbrs(down.open, i).map((j) => key(i, j)); for (const k of cut) down.open.delete(k); if (whole(down.open) === CX * CZ - 1) return true; for (const k of cut) down.open.add(k); return false; });
    if (trap !== undefined) { goal[f + 1] = f + 1 === FLOORS - 1 ? bfs(down.open, [[EXIT, 0]]) : bfs(down.open, down.holes.filter((h) => h.kind !== 'trap').map((h) => [h.i, 1 + goal[f + 2][h.i]])); up.holes.push({ i: trap, kind: 'trap' }); }
    const rest = ends.filter((i) => i !== trap && isFinite(goal[f + 1][i])).sort((a, b) => goal[f + 1][a] - goal[f + 1][b]);
    const far = (i) => up.holes.every((h) => Math.abs(h.i % CX - i % CX) + Math.abs(Math.floor(h.i / CX) - Math.floor(i / CX)) > 2);
    const pick = (list, kind) => { const i = list.find(far); if (i !== undefined) up.holes.push({ i, kind }); return i; };
    const dS = f === 0 ? bfs(up.open, [[0, 0]]) : null, okS = (i) => !dS || dS[i] >= 16;       // on the top floor no hole lies near the start
    const s = pick(rest.filter((i) => goal[f + 1][i] >= 14 && okS(i)), 'short'), g0 = s === undefined ? 0 : goal[f + 1][s]; pick(rest.filter((i) => goal[f + 1][i] >= g0 + 8 && goal[f + 1][i] <= g0 + 26 && okS(i)).reverse(), 'long');
    goal[f] = bfs(up.open, up.holes.filter((h) => h.kind !== 'trap').map((h) => [h.i, 1 + goal[f + 1][h.i]])); }
  // level data. Walls sit on the cell lines; runs of wall on one line are one piece of wood. A thin wall parts two corridors
  // that are far apart by road: when it fails, the sand (and you) get a new way through.
  F.forEach((fl, f) => { const walls = [], weak = [], T = WALL_T / 2, x0 = -BOX.w / 2, z0 = -BOX.h / 2, d = bfs(fl.open, [[0, 0]]);
    const cand = []; for (let r = 0; r < CZ; r++) for (let c = 0; c < CX; c++) { const i = id(c, r); for (const [dx, dz] of [[1, 0], [0, 1]]) { const x = c + dx, z = r + dz; if (x >= CX || z >= CZ) continue; const j = id(x, z);
      if (!fl.open.has(key(i, j)) && Math.abs(d[i] - d[j]) >= 7 && isFinite(d[i]) && isFinite(d[j]) && !fl.holes.some((h) => h.i === i || h.i === j)) cand.push([i, j, rnd()]); } }
    cand.sort((a, b) => a[2] - b[2]); const thin = new Set(); for (const [i, j] of cand) { if (thin.size >= 7) break; if ([...thin].every((k) => { const [a, b] = k.split('|').map(Number); return Math.abs(a % CX - i % CX) + Math.abs(Math.floor(a / CX) - Math.floor(i / CX)) > 1; })) thin.add(key(i, j)); }
    for (let r = 0; r < CZ - 1; r++) { let run = null; for (let c = 0; c <= CX; c++) { const k = c < CX ? key(id(c, r), id(c, r + 1)) : '', solid = c < CX && !fl.open.has(k) && !thin.has(k);     // walls along x, under row r
        if (solid) run = run || [c, c]; if (solid) run[1] = c + 1; else if (run) { walls.push([x0 + run[0] * cw - T, x0 + run[1] * cw + T, z0 + (r + 1) * ch - T, z0 + (r + 1) * ch + T]); run = null; }
        if (c < CX && thin.has(k)) weak.push([x0 + c * cw, x0 + (c + 1) * cw, z0 + (r + 1) * ch - WEAK_T / 2, z0 + (r + 1) * ch + WEAK_T / 2]); } }
    for (let c = 0; c < CX - 1; c++) { let run = null; for (let r = 0; r <= CZ; r++) { const k = r < CZ ? key(id(c, r), id(c + 1, r)) : '', solid = r < CZ && !fl.open.has(k) && !thin.has(k);       // walls along z, right of column c
        if (solid) run = run || [r, r]; if (solid) run[1] = r + 1; else if (run) { walls.push([x0 + (c + 1) * cw - T, x0 + (c + 1) * cw + T, z0 + run[0] * ch - T, z0 + run[1] * ch + T]); run = null; }
        if (r < CZ && thin.has(k)) weak.push([x0 + (c + 1) * cw - WEAK_T / 2, x0 + (c + 1) * cw + WEAK_T / 2, z0 + r * ch, z0 + (r + 1) * ch]); } }
    const clip = (w) => [Math.max(w[0], x0), Math.min(w[1], -x0), Math.max(w[2], z0), Math.min(w[3], -z0)];
    const holes = fl.holes.map((h) => [cellX(h.i), cellZ(h.i), HOLE_R]), bottom = f === FLOORS - 1, end = bottom ? [cellX(EXIT), cellZ(EXIT), HOLE_R] : holes[fl.holes.findIndex((h) => h.kind === 'short')] || holes[0];
    fl.thin = thin; fl.weak = weak.map(clip); fl.nStrong = walls.length; fl.goal = goal[f];
    fl.level = { id: 'last-' + f, name: 'Under ' + (f + 1), floor: 'birch', weather: 'dusk', ball: { r: BALL_R }, start: [cellX(0), cellZ(0)], end, walls: walls.map(clip).concat(fl.weak), holes: holes.filter((h) => h !== end) }; });
  return { floors: F, EXIT, nbrs, key };
}
