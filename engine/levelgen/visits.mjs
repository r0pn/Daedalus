// Where the simulated players' balls go (robert Dec 29: "holes positions should be calculated with the probabilities for the
// ball to go there. so then you can fine tune the difficulty with that data"). The same crowd as crowd.mjs plays the board once
// each with its hazard holes filled in, on the line planned for the real board; every spot of floor then has a price: the share
// of players whose ball passes over it. A hole is priced by its spot, the board by the product of what its holes leave alive.
// Holes go where the price is high (hot spots) until the board reaches the survival it was asked for; a hole nobody would ever
// roll over is pointless and can be dropped. Puddles are placed on the bot's own line where it brakes hardest.
import { lines, session, zOf } from './crowd.mjs';
import { squeeze } from './flow.mjs';
import { scale, NORTH, HOLEGAP } from './hand.mjs';
/* Spots and holes here are in the level's stored measures; every distance is taken as the screen shows it (z squeezed by
   flow.mjs squeeze()), with the hand kit's margins. */
const W = 65, H = 141.3, X = W / 2, Z = H / 2, r2 = (x) => +x.toFixed(2), far = (dx, dz) => Math.hypot(dx, dz * squeeze());
const toRect = (x, z, w) => far(x - Math.max(w[0], Math.min(w[1], x)), z - Math.max(w[2], Math.min(w[3], z)));

// One first try per simulated player on the board without its holes. Returns the paths [[x, z, speed], ...].
export function traces(level, n = 40, seed = 7) { const LN = lines(level)[0]; if (!LN) return null; const open = { ...level, holes: [] }; delete open.puddles; const T = [], sq = squeeze(), maxT = ((level.medals && level.medals.author) || 10) * 4 + 10;
  for (let i = 0; i < n; i++) { const s = session(open, LN, zOf((i + 0.5) / n), seed * 1000 + i, { tries: 1, trace: true, maxT }); if (s.first.trace && s.first.trace.length > 1) T.push(s.first.trace.map((p) => [p[0], p[1] / sq, p[2]])); } return T; } /* the simulated balls ride the squeezed board: their paths go back to stored measures */

// The price map: at(x, z) = share of players whose ball centre passes within rc of the spot (rc = the radius that swallows it).
export function visitMap(T, rc) { const NX = Math.ceil(W), NZ = Math.ceil(H), N = NX * NZ, cnt = new Uint16Array(N), stamp = new Int32Array(N).fill(-1), k = Math.ceil(rc), kz = Math.ceil(rc / squeeze());
  T.forEach((tr, ti) => { for (let i = 1; i < tr.length; i++) { const a = tr[i - 1], b = tr[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(d / 0.5));
    for (let j = 0; j < m; j++) { const x = a[0] + (b[0] - a[0]) * j / m, z = a[1] + (b[1] - a[1]) * j / m, ci = Math.floor(x + X), cj = Math.floor(z + Z);
      for (let q = -kz; q <= kz; q++) for (let p = -k; p <= k; p++) { const ii = ci + p, jj = cj + q; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue; const n = jj * NX + ii; if (stamp[n] === ti) continue; if (far(ii + 0.5 - X - x, jj + 0.5 - Z - z) <= rc) { stamp[n] = ti; cnt[n]++; } } } } });
  return { n: T.length, at: (x, z) => { const i = Math.floor(x + X), j = Math.floor(z + Z); return i < 0 || j < 0 || i >= NX || j >= NZ || !T.length ? 0 : cnt[j * NX + i] / T.length; } }; }

export const priceHoles = (level, M) => level.holes.map((h) => r2(M.at(h[0], h[1])));
export const survival = (level, M) => level.holes.reduce((s, h) => s * (1 - M.at(h[0], h[1])), 1);
const lineGap = (level, x, z) => { let d = 1e9; for (const p of level.line || []) d = Math.min(d, far(p[0] - x, p[1] - z)); return d; };

// May a hole of radius hr stand at (x, z)? Clear of the box, the walls, the other holes, the finish ring, the start and the proven line.
export function free(level, x, z, hr) { const B = 2 * level.ball.r, k = scale(B), clr = Math.max(1.5, 0.3 * B) + 0.06, /* a hair over the rule: stored spots are rounded to 0.01 mm */ GAP = Math.max(2.5 * k, HOLEGAP), RING = 5.5 * k, sq = squeeze();
  if (Math.abs(x) > X - clr - hr || Math.abs(z) * sq > Z * sq - clr - hr) return false; if ((z + Z) * sq < NORTH + hr) return false; /* the header */ for (const w of level.walls) if (toRect(x, z, w) < hr + clr) return false; for (const g of level.pegs || []) if (far(x - g[0], z - g[1]) < hr + g[2] + clr) return false;
  for (const h of level.holes) if (far(x - h[0], z - h[1]) < hr + h[2] + GAP) return false; if (far(x - level.end[0], z - level.end[1]) < hr + level.end[2] + RING) return false;
  return far(x - level.start[0], z - level.start[1]) > hr + 2 * B && lineGap(level, x, z) > hr + 0.3 * B; }

// Add holes at the hottest free spots until the board's survival (first-try share by the map) falls to `want`. `prove(level)` must
// say whether the bot still runs it clean; a hole that breaks the proof is taken back and its spot banned. Returns how many were added.
export function addHot(level, M, want, prove, o = {}) { const hr = o.hr ?? level.end[2], step = Math.max(1, hr * 0.7), ban = [], batch = []; let added = 0, fails = 0;
  while (survival(level, M) > want && added + batch.length < (o.max ?? 60) && fails < 6) { let best = null; const S = survival(level, M), cap = Math.min(0.45, 1 - want * 0.85 / S); /* never one hole that takes the board far under its aim */
    for (let z = -Z; z <= Z; z += step) for (let x = -X; x <= X; x += step) { const p = M.at(x, z); if (p < 0.04 || p > cap || (best && p <= best.p) || !free(level, x, z, hr) || ban.some((b) => far(b[0] - x, b[1] - z) < hr)) continue; best = { x, z, p }; }
    if (!best) break; level.holes.push([r2(best.x), r2(best.z), r2(hr)]); batch.push([best.x, best.z]); if (batch.length < (o.batch ?? 1) && survival(level, M) > want) continue; /* the proof is slow on long boards: holes go in by the handful */
    if (prove(level)) { added += batch.length; batch.length = 0; continue; } for (const q of batch) { level.holes.pop(); ban.push(q); } batch.length = 0; fails++; }
  if (batch.length) { if (prove(level)) added += batch.length; else for (const q of batch) level.holes.pop(); }
  return added; }

// Drop the holes no simulated ball would ever cross (price under `floor`). Returns how many went.
export function dropPointless(level, M, floor = 0.01) { const n = level.holes.length; level.holes = level.holes.filter((h) => M.at(h[0], h[1]) >= floor); return n - level.holes.length; }

// Puddles on the bot's line where it brakes hardest (a wet floor steers and brakes late, so that is where water costs control):
// the fastest points that are followed by a loss of 30% of the speed within twelve ball lengths, biggest loss first, until `share`
// of the line lies under water. Not on the start, the finish or (until `nearHoles`) within two balls of a hole.
export function puddlesFor(level, share, o = {}) { const B = 2 * level.ball.r, ln = level.line || [], s = [0]; for (let i = 1; i < ln.length; i++) s.push(s[i - 1] + Math.hypot(ln[i][0] - ln[i - 1][0], ln[i][1] - ln[i - 1][1]));
  const total = s[s.length - 1], r = Math.max(2.5, Math.min(10, (o.size ?? 0.8) * B)), cands = [], out = []; let wet = 0;
  for (let i = 2; i < ln.length - 2; i++) { if (ln[i][2] < ln[i - 1][2] || ln[i][2] < ln[i + 1][2]) continue; let lo = ln[i][2]; for (let j = i; j < ln.length && s[j] - s[i] < 12 * B; j++) lo = Math.min(lo, ln[j][2]); const loss = 1 - lo / Math.max(1, ln[i][2]); cands.push({ i, loss: (loss >= 0.3 ? 1e4 : 0) + loss * ln[i][2] + 0.01 * ln[i][2] }); } /* braking points first, then simply the fastest places on the line */
  cands.sort((a, b) => b.loss - a.loss);
  for (const c of cands) { if (wet >= share * total || out.length >= (o.max ?? 3)) break; /* robert: 'a few localized puddles' */ const [x, z] = ln[c.i]; if (Math.hypot(x - level.start[0], z - level.start[1]) < r + 2 * B || Math.hypot(x - level.end[0], z - level.end[1]) < r + level.end[2] + B) continue;
    if (out.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + r + B)) continue; if (!o.nearHoles && level.holes.some((h) => Math.hypot(h[0] - x, h[1] - z) < r + h[2] + (o.clear ?? 2) * B)) continue;
    out.push([r2(x), r2(z), r2(r)]); wet += 2 * r; }
  return out; }

// Where a ball carrying full speed runs wide: along the outside of every bend of the bot's line, one hole's width and most of a ball off it.
// Returns free spots [x, z], spaced, the sharpest bends first (the studio, Dec 30: 'clean straights, punishing exits').
export function wideSpots(level, max = 8) { const B = 2 * level.ball.r, hr = level.end[2], sq = squeeze(), ln = (level.line || []).map((p) => [p[0], p[1] * sq, p[2]]), c = [], out = [], k = Math.max(2, Math.round(ln.length / 60)); /* bends are read on the squeezed line; spots go back to stored measures */
  for (let i = k; i < ln.length - k; i++) { const ax = ln[i][0] - ln[i - k][0], az = ln[i][1] - ln[i - k][1], bx = ln[i + k][0] - ln[i][0], bz = ln[i + k][1] - ln[i][1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 0.1 || lb < 0.1) continue;
    const cross = (ax * bz - az * bx) / (la * lb); if (Math.abs(cross) < 0.05) continue; const s = Math.sign(cross), nx = s * (az + bz), nz = -s * (ax + bx), ln2 = Math.hypot(nx, nz) || 1; /* the normal on the outside of the bend */
    for (const [off, w] of [[hr + 0.75 * B, 1], [3 * hr + 1.6 * B, 0.5]]) c.push({ x: ln[i][0] + nx / ln2 * off, z: ln[i][1] + nz / ln2 * off, bend: w * Math.abs(cross) * ln[i][2] }); } /* a second row further out catches the ball that ran wider still */
  c.sort((a, b) => b.bend - a.bend);
  for (const q of c) { if (out.length >= max) break; if (!free(level, q.x, q.z / sq, hr) || out.some((o) => far(o[0] - q.x, o[1] - q.z / sq) < 2 * hr + 0.5 * B) || ln.some((p) => Math.hypot(p[0] - q.x, p[1] - q.z) < hr + 0.55 * B)) continue; out.push([r2(q.x), r2(q.z / sq)]); }
  return out; }
