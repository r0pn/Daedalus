// Step 2 and 4 of the generator: the road and its dressing, as level data (levels/check.js format).
//   makeRoad(seed, grid)     one self-avoiding road on a lane grid, from the bottom-left cell, with as many turns as it finds
//   levelFrom(road, N, o)    the board for level N: the road up to the straight after turn N, walls round it, run-off
//                            pockets with a hole dead ahead of older turns, optional corner holes
// A grid: { nx, nz, t (wall mm), r (ball radius), hole (hole radius) }. Everything in design mm, box 65 x 141.3.
const W = 65, H = 141.3;
export const GRID11 = { nx: 3, nz: 6, t: 3, r: 5.6, hole: 6.3 };
// the same board scaled to another ball: every length follows the ball; walls never thinner than tMin
// ratio = lane width compared to the ball (1.756 = the first set: 19.67 mm lanes for an 11.2 mm ball); at least one lane always
export function gridFor(ballMm, tMin = 1.5, ratio = 19.67 / 11.2) { const s = ballMm / 11.2, t = Math.max(tMin, 3 * s), lx = ballMm * ratio, lz = lx * 21.05 / 19.67;
  const nx = Math.max(1, Math.floor((W + t) / (lx + t) + 1e-3)), nz = Math.max(2, Math.floor((H + t) / (lz + t) + 1e-3));
  return { nx, nz, t, r: ballMm / 2, hole: 6.3 * s, s, lane: (W + t) / nx - t }; }
const rng = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const key = (i, j) => i + ',' + j;

export function makeRoad(seed, G = GRID11, want = 12) { const { nx, nz } = G; let best = null;
  for (let attempt = 0; attempt < 30; attempt++) { const rnd = rng((seed * 2654435761 + attempt * 97) >>> 0), used = new Set([key(0, nz - 1)]), path = [[0, nz - 1]], tAt = []; let budget = 4000, found = null;
    const go = (dir, turns) => { if (found || budget-- <= 0) return; const [i, j] = path[path.length - 1];
      if (found) return; if (!best || tAt.length > best.tAt.length || (tAt.length === best.tAt.length && path.length > best.path.length)) best = { path: path.map((c) => c.slice()), tAt: tAt.slice() };
      if (turns >= want && path.length - 2 > tAt[tAt.length - 1]) { found = true; return; }
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((d) => { const tn = dir && (d[0] !== dir[0] || d[1] !== dir[1]) ? 1 : 0; return [d, tn, (tn ? 1.1 : 0.9) * (0.4 + rnd())]; })
        .filter(([d, tn]) => { const a = i + d[0], b = j + d[1]; return a >= 0 && b >= 0 && a < nx && b < nz && !used.has(key(a, b)) && !(tn && path.length < 3); }) // two cells of free launch before the first turn
        .sort((x, y) => y[2] - x[2]);
      for (const [d, tn] of opts) { const k = key(i + d[0], j + d[1]); used.add(k); path.push([i + d[0], j + d[1]]); if (tn) tAt.push(path.length - 2);
        go(d, turns + tn); if (found) return; if (tn) tAt.pop(); path.pop(); used.delete(k); } };
    go(null, 0); if (found) break; }
  return { seed, grid: G, ...best, turns: best.tAt.length }; }

// last cell index of level N: the straight after turn N, stopping one cell before the next turn's corner
export const lastCell = (road, N) => N < road.tAt.length ? Math.max(road.tAt[N - 1] + 1, road.tAt[N] - 1) : road.path.length - 1;

export function levelFrom(road, N, o = {}) { const G = road.grid, { nx, nz, t, r } = G, wx = (W - (nx - 1) * t) / nx, wz = (H - (nz - 1) * t) / nz;
  const cx = (i) => -W / 2 + i * (wx + t) + wx / 2, cz = (j) => -H / 2 + j * (wz + t) + wz / 2, r2 = (v) => +v.toFixed(2);
  const e = lastCell(road, N), cells = road.path.slice(0, e + 1), own = new Map(cells.map((c, k) => [key(c[0], c[1]), k]));
  const ever = new Set(road.path.map((c) => key(c[0], c[1]))); // a pocket never takes a cell a later level's road will use
  const holes = [], pockets = new Map(), marks = [];
  const safeNew = o.safeNew ?? 1; // the newest turns carry no hole (a new piece arrives alone)
  for (let k = 0; k < N - safeNew; k++) { const ci = road.tAt[k], [pi, pj] = cells[ci - 1], [i, j] = cells[ci], [mi, mj] = cells[ci + 1], d1 = [i - pi, j - pj], d2 = [mi - i, mj - j];
    const a = [i + d1[0], j + d1[1]], ak = key(a[0], a[1]);
    if (o.pockets !== false && a[0] >= 0 && a[1] >= 0 && a[0] < nx && a[1] < nz && !ever.has(ak) && !pockets.has(ak)) { pockets.set(ak, ci); holes.push([r2(cx(a[0]) + d1[0] * 1.5 * (G.s ?? 1)), r2(cz(a[1]) + d1[1] * 1.5 * (G.s ?? 1)), r2(G.hole)]); marks.push({ turn: k + 1, kind: 'pocket' }); }
    else if (o.cornerHoles && o.cornerHoles.includes(k + 1)) { const g = o.gap ?? 2.2; holes.push([r2(cx(i) + (d1[0] - d2[0]) * (wx / 2 - G.hole - g)), r2(cz(j) + (d1[1] - d2[1]) * (wz / 2 - G.hole - g)), G.hole]); marks.push({ turn: k + 1, kind: 'corner' }); } }
  // who owns a cell: a road index, 'p' + corner index for a pocket, or nothing
  const at = (i, j) => { const k = key(i, j); return own.has(k) ? own.get(k) : pockets.has(k) ? 'p' + pockets.get(k) : null; };
  const shut = (a, b) => { if (a === null && b === null) return false; if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) !== 1;
    if (typeof a === 'string' && typeof b === 'number') return a !== 'p' + b; if (typeof b === 'string' && typeof a === 'number') return b !== 'p' + a; return true; };
  const walls = [];
  for (let i = 0; i < nx - 1; i++) { let run = null; for (let j = 0; j <= nz; j++) { const s = j < nz && shut(at(i, j), at(i + 1, j));
    if (s) { const z0 = -H / 2 + j * (wz + t), z1 = z0 + wz; run = run ? [run[0], z1] : [z0, z1]; } else if (run) { const x0 = -W / 2 + i * (wx + t) + wx; walls.push([x0, x0 + t, Math.max(-H / 2, run[0] - t), Math.min(H / 2, run[1] + t)]); run = null; } } }
  for (let j = 0; j < nz - 1; j++) { let run = null; for (let i = 0; i <= nx; i++) { const s = i < nx && shut(at(i, j), at(i, j + 1));
    if (s) { const x0 = -W / 2 + i * (wx + t), x1 = x0 + wx; run = run ? [run[0], x1] : [x0, x1]; } else if (run) { const z0 = -H / 2 + j * (wz + t) + wz; walls.push([Math.max(-W / 2, run[0] - t), Math.min(W / 2, run[1] + t), z0, z0 + t]); run = null; } } }
  const turnCells = road.tAt.slice(0, N).map((ci) => [cx(cells[ci][0]), cz(cells[ci][1])]), afterTurn = road.tAt.slice(0, N).map((ci) => [cx(cells[ci + 1][0]), cz(cells[ci + 1][1])]);
  const used = cells.length + pockets.size, centre = cells.map((c) => [cx(c[0]), cz(c[1])]);
  return { level: { id: `gen-${road.seed}-${N}`, name: 'Road ' + N, floor: o.floor || 'birch', weather: o.weather || 'dawn', ...(r === 5.6 ? {} : { ball: { r } }), start: [r2(cx(0)), r2(cz(nz - 1))], end: [r2(cx(cells[e][0])), r2(cz(cells[e][1])), r2(G.hole)],
      walls: walls.map((w) => w.map(r2)), holes, seed: road.seed, turns: N, play: { road: r2(Math.max(wx, wz) - 2 * r), gold: r2(Math.min(wx, wz) - 2 * r), gate: r2(Math.min(wx, wz) - 2 * r) } },
    info: { cells: cells.length, cover: used / (nx * nz), marks, turnCells, afterTurn, centre } }; }
