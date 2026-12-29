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
        .filter(([d, tn]) => { const a = i + d[0], b = j + d[1]; return a >= 0 && b >= 0 && a < nx && b < nz && !used.has(key(a, b)) && !(tn && path.length < (G.launch ?? 3)); }) // two cells of free launch before the first turn (G.launch 2: one cell, for a two-lane board)
        .sort((x, y) => y[2] - x[2]);
      for (const [d, tn] of opts) { const k = key(i + d[0], j + d[1]); used.add(k); path.push([i + d[0], j + d[1]]); if (tn) tAt.push(path.length - 2);
        go(d, turns + tn); if (found) return; if (tn) tAt.pop(); path.pop(); used.delete(k); } };
    go(null, 0); if (found) break; }
  return { seed, grid: G, ...best, turns: best.tAt.length }; }

// A road with exactly N turns that spans the box (robert Dec 28: any generated level takes the entire area of the screen):
// many random walks from the start corner, kept on how much of the box the road crosses and how far the end is from the start.
export function spanRoad(seed, G = GRID11, N = 1, tries = 3000) { const { nx, nz } = G, rnd = rng((seed * 2654435761 + N * 131) >>> 0); let best = null;
  for (let a = 0; a < tries; a++) { const used = new Set([key(0, nz - 1)]), path = [[0, nz - 1]], tAt = [], keep = 0.45 + 0.5 * rnd(); let dir = rnd() < 0.5 ? [1, 0] : [0, -1];
    for (;;) { const [i, j] = path[path.length - 1], free = (d) => { const x = i + d[0], z = j + d[1]; return x >= 0 && z >= 0 && x < nx && z < nz && !used.has(key(x, z)); };
      const sides = [[dir[1], dir[0]], [-dir[1], -dir[0]]].filter(free), canTurn = tAt.length < N && path.length >= 3 && sides.length > 0 && path.length - 1 > (tAt.length ? tAt[tAt.length - 1] : -1);
      let d = null; if (free(dir) && (!canTurn || rnd() < keep)) d = dir; else if (canTurn) { d = sides[(rnd() * sides.length) | 0]; tAt.push(path.length - 1); } else if (free(dir)) d = dir;
      if (!d) break; dir = d; path.push([i + d[0], j + d[1]]); used.add(key(i + d[0], j + d[1])); }
    if (tAt.length !== N || path.length - 1 <= tAt[N - 1]) continue; let x0 = 99, x1 = 0, z0 = 99, z1 = 0; for (const [i, j] of path) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); z0 = Math.min(z0, j); z1 = Math.max(z1, j); }
    const e = path[path.length - 1], score = 2 * ((x1 - x0 + 1) * (z1 - z0 + 1)) / (nx * nz) + path.length / (nx * nz) + ((nz - 1 - e[1]) / (nz - 1)) + 0.2 * rnd();
    if (!best || score > best.score) best = { path, tAt, score }; }
  return best && { seed, grid: G, ...best, turns: N }; }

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
    if (o.pockets !== false && pockets.size < (o.pocketMax ?? 1e9) && a[0] >= 0 && a[1] >= 0 && a[0] < nx && a[1] < nz && !ever.has(ak) && !pockets.has(ak)) { pockets.set(ak, ci); holes.push([r2(cx(a[0]) + d1[0] * 1.5 * (G.s ?? 1)), r2(cz(a[1]) + d1[1] * 1.5 * (G.s ?? 1)), r2(G.hole)]); marks.push({ turn: k + 1, kind: 'pocket' }); }
    else { const ch = o.cornerHoles && o.cornerHoles.find((c) => (c[0] ?? c) === k + 1); if (ch) { const g = o.gap ?? 2.2, kind = ch[1] ?? 'outer';
      // a hole in the turn cell: 'outer' in the far corner (cheap: only a very wide turn finds it), 'wide' on the wall facing the exit
      // (a turn begun late swings into it), 'over' on the wall straight ahead (arrive too fast and you roll in)
      const v = kind === 'over' ? d1 : kind === 'wide' ? [-d2[0], -d2[1]] : [d1[0] - d2[0], d1[1] - d2[1]];
      holes.push([r2(cx(i) + v[0] * (wx / 2 - G.hole - g)), r2(cz(j) + v[1] * (wz / 2 - G.hole - g)), G.hole]); marks.push({ turn: k + 1, kind: kind === 'outer' ? 'corner' : kind }); } } }
  // Fill (robert Dec 28: any generated level takes the entire area): every cell the road and its pockets leave free becomes a side
  // branch hung on the road, so the maze covers the box and there is still one way through. Branch tips two cells or more from
  // the road get a dead-end hole (the cheapest kind: it only punishes a wrong turn), up to o.deadMax of them.
  const fillP = new Map();
  if (o.fill !== false) { const rnd = rng((road.seed * 7919 + 13) >>> 0), taken = (k) => own.has(k) || pockets.has(k) || fillP.has(k);
    for (;;) { const cand = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const k = key(i, j); if (taken(k)) continue;
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const nk = key(a, b); if (fillP.has(nk)) cand.push([k, nk, 3]); else if (own.has(nk) && own.get(nk) !== e) cand.push([k, nk, 1]); } }
      if (!cand.length) break; let tot = 0; for (const c of cand) tot += c[2]; let pick = rnd() * tot, ch = cand[0]; for (const c of cand) { pick -= c[2]; if (pick <= 0) { ch = c; break; } } fillP.set(ch[0], ch[1]); }
    if (o.deadHoles !== false) { const parents = new Set(fillP.values()); let left = o.deadMax ?? 1e9; for (const [k, p] of fillP) { if (parents.has(k) || !fillP.has(p) || left-- <= 0) continue; const [i, j] = k.split(',').map(Number); holes.push([r2(cx(i)), r2(cz(j)), r2(G.hole)]); marks.push({ turn: 0, kind: 'dead' }); } } }
  // who owns a cell: a road index, 'p' + corner index for a pocket, or nothing
  const at = (i, j) => { const k = key(i, j); return own.has(k) ? own.get(k) : pockets.has(k) ? 'p' + pockets.get(k) : null; };
  const shut = (a, b) => { if (a === null && b === null) return false; if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) !== 1;
    if (typeof a === 'string' && typeof b === 'number') return a !== 'p' + b; if (typeof b === 'string' && typeof a === 'number') return b !== 'p' + a; return true; };
  const shutC = (i, j, a, b) => { const ka = key(i, j), kb = key(a, b); if (fillP.get(ka) === kb || fillP.get(kb) === ka) return false; if (fillP.has(ka) || fillP.has(kb)) return true; return shut(at(i, j), at(a, b)); };
  const walls = [];
  for (let i = 0; i < nx - 1; i++) { let run = null; for (let j = 0; j <= nz; j++) { const s = j < nz && shutC(i, j, i + 1, j);
    if (s) { const z0 = -H / 2 + j * (wz + t), z1 = z0 + wz; run = run ? [run[0], z1] : [z0, z1]; } else if (run) { const x0 = -W / 2 + i * (wx + t) + wx; walls.push([x0, x0 + t, Math.max(-H / 2, run[0] - t), Math.min(H / 2, run[1] + t)]); run = null; } } }
  for (let j = 0; j < nz - 1; j++) { let run = null; for (let i = 0; i <= nx; i++) { const s = i < nx && shutC(i, j, i, j + 1);
    if (s) { const x0 = -W / 2 + i * (wx + t), x1 = x0 + wx; run = run ? [run[0], x1] : [x0, x1]; } else if (run) { const z0 = -H / 2 + j * (wz + t) + wz; walls.push([Math.max(-W / 2, run[0] - t), Math.min(W / 2, run[1] + t), z0, z0 + t]); run = null; } } }
  const turnCells = road.tAt.slice(0, N).map((ci) => [cx(cells[ci][0]), cz(cells[ci][1])]), afterTurn = road.tAt.slice(0, N).map((ci) => [cx(cells[ci + 1][0]), cz(cells[ci + 1][1])]);
  const used = cells.length + pockets.size + fillP.size, centre = cells.map((c) => [cx(c[0]), cz(c[1])]);
  return { level: { id: `gen-${road.seed}-${N}`, name: 'Road ' + N, floor: o.floor || 'birch', weather: o.weather || 'dawn', ...(r === 5.6 ? {} : { ball: { r } }), start: [r2(cx(0)), r2(cz(nz - 1))], end: [r2(cx(cells[e][0])), r2(cz(cells[e][1])), r2(G.hole)],
      walls: walls.map((w) => w.map(r2)), holes, seed: road.seed, turns: N, play: { road: r2(Math.max(wx, wz) - 2 * r), gold: r2(Math.min(wx, wz) - 2 * r), gate: r2(Math.min(wx, wz) - 2 * r) } },
    info: { cells: cells.length, cover: used / (nx * nz), marks, turnCells, afterTurn, centre } }; }
