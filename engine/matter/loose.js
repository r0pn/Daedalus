// Loose matter: sand, snow and mud as a real layer lying on the board. One rule for all three; only the numbers in
// the material table change. Pure rules: no drawing here, the picture reads the same grid through the same sampler.
//   - one grid over the board holds how deep the matter lies in each cell
//   - the ball sinks by its weight, presses a packed floor under itself and shoves the rest into a bank around it
//   - wherever a pile is steeper than its rest angle it slides; a wall is just height to it; over a hole it falls
//   - mud slowly flattens; nothing else is special
// Volume is counted: what lies + what packed down + what fell through holes always equals what was poured.
import { G, mat } from '../core/materials.js';

export const CELL = 0.5;                       // mm per cell
const P_REF = 8.8e-6 * 4 / 3 * 5.6 * G;        // the pressure of the 11.2 mm bronze ball: weight / footprint, the ball `sink` was set for

export function makeLoose(board, cover) {
  const M = mat(cover.mat), depth = cover.depth ?? M.depth, { W, H } = board, NX = Math.round(W / CELL), NZ = Math.round(H / CELL), N = NX * NZ;
  const h = new Float32Array(N), pack = new Float32Array(N), base = new Float32Array(N), kind = new Uint8Array(N); // kind: 0 floor, 1 wall, 2 hole
  const X = (i) => -W / 2 + (i + 0.5) * CELL, Z = (j) => -H / 2 + (j + 0.5) * CELL, ci = (x) => (x + W / 2) / CELL - 0.5, cj = (z) => (z + H / 2) / CELL - 0.5;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i, x = X(i), z = Z(j);
    if (board.walls.some((w) => !w.outer && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1)) { kind[q] = 1; base[q] = board.wallH; }
    else if (board.holeAt(x, z)) kind[q] = 2;
    else h[q] = depth * (1 + 0.012 * Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.23 + 1.3)); } // poured by hand, not machined flat
  const L = { mat: cover.mat, M, NX, NZ, N, h, pack, kind, depth, drained: 0, packedDown: 0, poured: 0, dirty: 0, X, Z };
  L.volume = () => { let s = 0; for (let q = 0; q < N; q++) s += h[q]; return s * CELL * CELL; };
  // The board is cut in small tiles. Only tiles where matter may still be sliding are worked on, and a tile that has been
  // quiet for a third of a second goes to sleep, so a still board costs nothing. dirty = how many tiles are awake.
  // tiles.changed = the tiles the picture has not redrawn yet.
  const TS = 8, TX = Math.ceil(NX / TS), TZ = Math.ceil(NZ / TS), tile = new Uint8Array(TX * TZ), seen = new Uint8Array(TX * TZ), AWAKE = 20; L.dirty = 0; L.tiles = { TS, TX, TZ, changed: seen, any: false };
  const wake = (i0, i1, j0, j1, quiet) => { for (let tj = Math.max(0, j0) / TS | 0; tj <= Math.min(NZ - 1, j1) / TS | 0; tj++) for (let ti = Math.max(0, i0) / TS | 0; ti <= Math.min(NX - 1, i1) / TS | 0; ti++) { const t = tj * TX + ti; if (!tile[t]) L.dirty++; tile[t] = AWAKE; if (!quiet) { seen[t] = 1; if (M.ooze) { if (!ooz[t]) oozing++; ooz[t] = 240; } } } if (!quiet) L.tiles.any = true; };
  const touch = wake;

  // The one smooth sampler (cubic B-spline over 4 x 4 cells). Physics and picture both read the layer only through it,
  // so a rut has the same edge for the ball as for the eye, and no edge can show the grid's steps.
  const wts = (t, o) => { const u = 1 - t; o[0] = u * u * u / 6; o[1] = (3 * t * t * t - 6 * t * t + 4) / 6; o[2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6; o[3] = t * t * t / 6; };
  const wx = [0, 0, 0, 0], wz = [0, 0, 0, 0];
  const nearWall = new Uint8Array(N); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let w = i < 2 || j < 2 || i > NX - 4 || j > NZ - 4 ? 1 : 0; for (let b = -2; b <= 2 && !w; b++) for (let a = -2; a <= 2; a++) if (kind[(j + b) * NX + i + a] === 1) { w = 1; break; } nearWall[j * NX + i] = w; }
  const smooth = (f, x, z) => { const fi = ci(x), fj = cj(z), i0 = Math.floor(fi), j0 = Math.floor(fj); wts(fi - i0, wx); wts(fj - j0, wz);
    const c = j0 * NX + i0; if (i0 >= 0 && j0 >= 0 && i0 < NX && j0 < NZ && !nearWall[c]) { let s = 0; for (let b = 0, q = c - NX - 1; b < 4; b++, q += NX) s += wz[b] * (wx[0] * f[q] + wx[1] * f[q + 1] + wx[2] * f[q + 2] + wx[3] * f[q + 3]); return s; } // open floor: the plain sum
    let s = 0, n = 0; for (let b = 0; b < 4; b++) { const j = Math.max(0, Math.min(NZ - 1, j0 - 1 + b)); for (let a = 0; a < 4; a++) { const q = j * NX + Math.max(0, Math.min(NX - 1, i0 - 1 + a)); if (kind[q] === 1) continue; const w = wx[a] * wz[b]; s += w * f[q]; n += w; } } // matter under a wall is not part of the floor's layer
    return n > 1e-6 ? s / n : 0; };
  L.depthAt = (x, z) => smooth(h, x, z);     // how deep the matter lies here, mm
  L.packAt = (x, z) => smooth(pack, x, z);   // how pressed it is here, 0..1
  // top and pack at once for the picture (out[0], out[1]): one pass over the same 16 cells
  L.sample = (x, z, out) => { const fi = ci(x), fj = cj(z), i0 = Math.floor(fi), j0 = Math.floor(fj), c = j0 * NX + i0;
    if (i0 >= 0 && j0 >= 0 && i0 < NX && j0 < NZ && !nearWall[c]) { wts(fi - i0, wx); wts(fj - j0, wz); let s = 0, p = 0; for (let b = 0, q = c - NX - 1; b < 4; b++, q += NX) { s += wz[b] * (wx[0] * h[q] + wx[1] * h[q + 1] + wx[2] * h[q + 2] + wx[3] * h[q + 3]); p += wz[b] * (wx[0] * pack[q] + wx[1] * pack[q + 1] + wx[2] * pack[q + 2] + wx[3] * pack[q + 3]); } out[0] = s; out[1] = p; }
    else { out[0] = L.topAt(x, z); out[1] = smooth(pack, x, z); } };
  // the top of the matter as the eye sees it: on the floor, or lying on top of a wall it has climbed
  L.topAt = (x, z) => { const q = Math.max(0, Math.min(NZ - 1, Math.round(cj(z)))) * NX + Math.max(0, Math.min(NX - 1, Math.round(ci(x)))); return kind[q] === 1 && h[q] > 0.01 ? base[q] + h[q] : smooth(h, x, z); };
  // what the ball rolls on here: fresh matter, its packed trail, or (null) the bare floor where the layer is gone
  const row = { ...M }, P = mat(M.packed);
  // A rolling ball always sits on the patch it has just pressed, so what counts is the ground it is rolling onto: one radius ahead.
  L.matAt = (x, z, ball) => { if (L.depthAt(x, z) < 0.03) return null; let px = x, pz = z; if (ball) { const sp = Math.hypot(ball.v.x, ball.v.z); if (sp > 3) { px += ball.v.x / sp * ball.r; pz += ball.v.z / sp * ball.r; } }
    const p = Math.max(0, Math.min(1, L.packAt(px, pz))); row.roll = M.roll + (P.roll - M.roll) * p; row.rest = M.rest + (P.rest - M.rest) * p; row.dragQ = M.dragQ + (P.dragQ - M.dragQ) * p; return row; };

  // Where the ball's underside comes to rest here: it sinks into fresh matter by its weight, not into what is already packed.
  L.supportAt = (x, z, ball) => { const d = L.depthAt(x, z); if (d <= M.film) return d;
    const w = Math.min(1.5, mat(ball.mat).density * 4 / 3 * ball.r * G / P_REF); return Math.max(M.film, d - M.sink * ball.r * w * (1 - Math.min(1, L.packAt(x, z)))); };

  // The ball presses the layer: matter above its underside is packed and shoved into a bank ahead and beside it.
  // Returns the volume moved (mm3), for sound and for what sticks to the ball.
  const RING = new Int32Array(8192), RW = new Float32Array(8192); // the bank's cells, kept between calls: nothing is allocated while playing
  // The ball fills the space it sits in: while it is there no matter can slide or creep in under it (under = gen marks its footprint).
  const under = new Uint32Array(N); let gen = 1, held = false;
  L.press = (ball) => { const p = ball.p, R = ball.r, bottom = p.y - R; if (bottom > L.depth * 3) return 0; gen++; held = true;
    const i0 = Math.max(0, Math.floor(ci(p.x - R))), i1 = Math.min(NX - 1, Math.ceil(ci(p.x + R))), j0 = Math.max(0, Math.floor(cj(p.z - R))), j1 = Math.min(NZ - 1, Math.ceil(cj(p.z + R)));
    let vol = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i; if (kind[q]) continue; const dx = X(i) - p.x, dz = Z(j) - p.z, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
      under[q] = gen; const cap = Math.max(M.film, bottom + R - Math.sqrt(R * R - d2)); if (h[q] > cap) { vol += h[q] - cap; h[q] = cap; pack[q] = 1; } }
    if (vol <= 0) return 0; vol *= CELL * CELL; const lost = vol * M.compact; L.packedDown += lost; let out = vol - lost;
    // the bank: a ring just outside the footprint, more of it ahead of the travel
    const sp = Math.hypot(ball.v.x, ball.v.z), ux = sp > 1 ? ball.v.x / sp : 0, uz = sp > 1 ? ball.v.z / sp : 0, Ro = R + 2.2, m = Math.ceil(2.2 / CELL) + 1; let sum = 0, rn = 0;
    for (let j = Math.max(0, j0 - m); j <= Math.min(NZ - 1, j1 + m); j++) for (let i = Math.max(0, i0 - m); i <= Math.min(NX - 1, i1 + m); i++) { const q = j * NX + i; if (kind[q]) continue; const dx = X(i) - p.x, dz = Z(j) - p.z, d = Math.hypot(dx, dz); if (d < R * 0.92 || d > Ro) continue;
      const w = 0.2 + Math.max(0, (dx * ux + dz * uz) / d); if (rn < RING.length) { RING[rn] = q; RW[rn++] = w; sum += w; } }
    if (sum > 0) for (let k = 0; k < rn; k++) h[RING[k]] += out * RW[k] / sum / (CELL * CELL); else L.packedDown += out; // boxed in on every side: it packs
    touch(Math.max(0, i0 - m - 2), Math.min(NX - 1, i1 + m + 2), Math.max(0, j0 - m - 2), Math.min(NZ - 1, j1 + m + 2)); return vol; };

  // Sliding: any pile steeper than its rest angle (firmer where packed) gives matter to its lower neighbour.
  // Only the part of the board that was touched lately is worked on, and it goes quiet when nothing moves.
  const TAN = Float32Array.from({ length: 17 }, (_, n) => Math.tan((M.repose + M.firm * n / 16) * Math.PI / 180) * CELL), tanA = (q) => TAN[Math.min(16, pack[q] * 16 | 0)];
  // a and b are neighbours `run` cells apart (1, or root 2 on a diagonal); lean = how much the tilt of the box favours a -> b
  const give = (a, b, run, lean) => {
    if (h[a] <= 0 && h[b] <= 0) return 0; const sa = kind[a] === 2 ? -1e3 : base[a] + h[a], sb = kind[b] === 2 ? -1e3 : base[b] + h[b];
    let from = a, to = b, diff = sa - sb + lean; if (diff < 0) { from = b; to = a; diff = -diff; } if (h[from] <= 0) return 0; if (under[to] === gen) return 0;
    const hole = kind[to] === 2, lim = hole ? 0 : tanA(from) * run; if (diff <= lim) return 0; const mv = hole ? 0.2 * (h[from] - M.film) : Math.min(h[from], 0.2 * (diff - lim)); if (mv < 1e-3) return 0; // at a rim the last thin film clings and does not fall
    h[from] -= mv; pack[from] *= 0.98; if (kind[to] === 2) L.drained += mv * CELL * CELL; else { h[to] += mv; pack[to] *= 1 - Math.min(0.5, mv); } return mv; };
  // tx, tz: the slope of the tilted box (tan), so a bank facing downhill lets go a little sooner
  let count = 0, oozing = 0; const ooz = new Uint8Array(TX * TZ), crep = new Float32Array(TX * TZ);
  // Mud creeps flat slowly, so it gets its own slow turn: each tile that was disturbed in the last minute oozes once every
  // sixteen steps, and that never keeps a tile awake for sliding.
  L.step = (dt, tx = 0, tz = 0) => { if (!held) gen++; held = false; /* no press since the last step: the ball has left, its footprint is free again */ if (!L.dirty && !oozing) return 0; const D = Math.SQRT2, lx = tx * CELL, lz = tz * CELL, k = M.ooze ? Math.min(0.2, M.ooze * dt * 16 / (CELL * CELL)) : 0; let all = 0; count++;
    for (let t = 0; t < tile.length; t++) { const slide = tile[t] > 0, oz = k > 0 && ooz[t] > 0 && ((count + t) & 15) === 0; if (!slide && !oz) continue;
      const i0 = (t % TX) * TS, j0 = (t / TX | 0) * TS, i1 = Math.min(NX, i0 + TS) - 1, j1 = Math.min(NZ, j0 + TS) - 1; let moved = 0, crept = 0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i;
        if (slide) { if (i + 1 < NX) moved += give(q, q + 1, 1, lx); if (j + 1 < NZ) moved += give(q, q + NX, 1, lz);
          if (i + 1 < NX && j + 1 < NZ) moved += give(q, q + NX + 1, D, lx + lz); if (i > 0 && j + 1 < NZ) moved += give(q, q + NX - 1, D, lz - lx); } // diagonals too, so a heap is round and not a diamond
        if (oz && !kind[q] && under[q] !== gen) { pack[q] *= 0.99; /* a pressed trail in mud slowly loses its print */ if (i + 1 < NX && !kind[q + 1] && under[q + 1] !== gen) { const f = k * (h[q] - h[q + 1]) * 0.5; h[q] -= f; h[q + 1] += f; crept += Math.abs(f); } if (j + 1 < NZ && !kind[q + NX] && under[q + NX] !== gen) { const f = k * (h[q] - h[q + NX]) * 0.5; h[q] -= f; h[q + NX] += f; crept += Math.abs(f); } } } // never through walls or into holes
      if (oz) { if (--ooz[t] === 0) oozing--; else if (crept < 0.004) { ooz[t] = 0; oozing--; } crep[t] += crept; if (crep[t] > 0.15 || !ooz[t]) { crep[t] = 0; seen[t] = 1; L.tiles.any = true; } } /* redrawn each time the creep adds up to something the eye can see */
      if (slide) { if (moved > 1e-3) { all += moved; wake(i0 - 1, i1 + 1, j0 - 1, j1 + 1, true); if (moved >= 0.05 || ((count + t) & 7) === 0) { seen[t] = 1; L.tiles.any = true; } } /* neighbours are woken, only this tile is redrawn; a slow slide is redrawn every eighth step, each tile on its own turn */ else if (--tile[t] === 0) L.dirty--; } }
    return all; };

  // pour more matter at a spot (a hole pouring from above, a flood): mm3 spread over a small disc. It slides from there by the same rule.
  L.pour = (x, z, mm3, rad = 1.5) => { const cells = []; const i0 = Math.max(0, Math.floor(ci(x - rad))), i1 = Math.min(NX - 1, Math.ceil(ci(x + rad))), j0 = Math.max(0, Math.floor(cj(z - rad))), j1 = Math.min(NZ - 1, Math.ceil(cj(z + rad)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (kind[j * NX + i] !== 2 && Math.hypot(X(i) - x, Z(j) - z) <= rad) cells.push(j * NX + i); if (!cells.length) return;
    for (const q of cells) h[q] += mm3 / cells.length / (CELL * CELL); L.poured += mm3; touch(i0, i1, j0, j1); };

  // start the layer at rest: the poured edges at holes settle before play, and what fell in then is not counted
  for (const o of board.holes) { const m = o.r + 3 * depth + 2; wake(Math.floor(ci(o.x - m)), Math.ceil(ci(o.x + m)), Math.floor(cj(o.z - m)), Math.ceil(cj(o.z + m))); }
  for (let n = 0; n < 400 && L.dirty; n++) L.step(0);
  seen.fill(1); L.tiles.any = true; L.drained = 0; L.poured = L.volume();
  return L;
}
