// Water on the board: a thin sheet that obeys the tilt of the box like the ball does. Pure rules, no drawing.
//   - one grid holds how deep the water stands in each cell, and how fast it moves to its two next cells
//   - it runs downhill: toward lower water, and toward the low side of the tilted box
//   - walls stop it; a hole's edge holds a thin sheet back (surface tension) and swallows it once it stands deeper
//     than that; a last thin film clings and does not run (so a puddle comes to rest)
//   - it lies on whatever the board is there: on sand, snow or mud it runs into the ruts and stands in them
//   - rain feeds it a little at a time, up to a thin sheet; where water has been, the ground stays damp for a while
//   - the ball wades: deep water slows it, and it drags the water along as a wake
// Volume is counted: what stands + what fell through the holes always equals what was poured (rain counts as poured).
import { G } from '../core/materials.js';

export const WCELL = 1.5;        // mm per cell
const FILM = 0.04;               // mm that clings to the floor
const HOLD = 0.5;                // mm of water a hole's edge holds back by surface tension; deeper water goes over it
const SPILL = 8;                 // mm/s: how fast water goes over a hole's edge once it stands deeper than that
const CREEP = 1;                 // mm/s: slower than this the water is pinned where it is (it does not creep for ever)
const VMAX = 0.5 * WCELL * 120;  // no water crosses more than half a cell in one small step
const DT = 1 / 120;              // its own small step, for a steady wave
const RAIN_CAP = 0.26;           // mm: rain stops adding once this much stands on the board on average
const DRY = 25;                  // s for a damp shore to dry

export function makeWater(board, pool) {
  const { W, H } = board, NX = Math.round(W / WCELL), NZ = Math.round(H / WCELL), N = NX * NZ;
  const w = new Float32Array(N), ux = new Float32Array(N), uz = new Float32Array(N), kind = new Uint8Array(N), out = new Float32Array(N), bed = new Float32Array(N), damp = new Float32Array(N); // ux[q]: flow from q to q+1; kind: 0 floor, 1 wall, 2 hole
  const X = (i) => -W / 2 + (i + 0.5) * WCELL, Z = (j) => -H / 2 + (j + 0.5) * WCELL, ci = (x) => (x + W / 2) / WCELL - 0.5, cj = (z) => (z + H / 2) / WCELL - 0.5;
  const A = { NX, NZ, w, kind, X, Z, ux, uz, bed, damp, poured: 0, drained: 0, still: true, level: pool.depth, soak: 0 }; let floorCells = 0, stand = 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i, x = X(i), z = Z(j);
    if (board.walls.some((r) => !r.outer && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) kind[q] = 1; else if (board.holeAt(x, z)) kind[q] = 2; else { w[q] = pool.depth; floorCells++; } }
  A.volume = () => { let s = 0; for (let q = 0; q < N; q++) s += w[q]; return s * WCELL * WCELL; }; A.poured = A.volume(); stand = A.poured;
  /* the ground under the water can change (a rut pressed in sand): read it again from the board */
  A.rebed = () => { let moved = false; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (kind[q]) continue; const b = board.heightAt(X(i), Z(j)); if (Math.abs(b - bed[q]) > 0.01) moved = true; bed[q] = b; } if (moved) A.still = false; }; A.rebed(); A.still = true;
  // how deep the water stands here (smooth between cells); read by the ball and by the picture
  A.depthAt = (x, z) => { const fi = Math.max(0, Math.min(NX - 1.001, ci(x))), fj = Math.max(0, Math.min(NZ - 1.001, cj(z))), i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, q = j * NX + i;
    const k0 = kind[q] === 1 ? 0 : (1 - a) * (1 - b), k1 = kind[q + 1] === 1 ? 0 : a * (1 - b), k2 = kind[q + NX] === 1 ? 0 : (1 - a) * b, k3 = kind[q + NX + 1] === 1 ? 0 : a * b, n = k0 + k1 + k2 + k3; // a wall holds no water: it is left out, so the sheet stands full height against it
    return n > 1e-6 ? (w[q] * k0 + w[q + 1] * k1 + w[q + NX] * k2 + w[q + NX + 1] * k3) / n : 0; };
  A.pour = (x, z, mm3) => { const q = Math.max(0, Math.min(NZ - 1, Math.round(cj(z)))) * NX + Math.max(0, Math.min(NX - 1, Math.round(ci(x)))); if (kind[q]) return; w[q] += mm3 / (WCELL * WCELL); A.poured += mm3; stand += mm3; A.still = false; };

  // one small step. gx, gz: the pull along the board from its tilt (mm/s2); gy: the pull into the board
  const sub = (gx, gz, gy) => { let moving = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (kind[q] === 1) { ux[q] = uz[q] = 0; continue; }
      if (i + 1 < NX && kind[q + 1] !== 1) { const a = kind[q] === 2 ? -1 : w[q], b = kind[q + 1] === 2 ? -1 : w[q + 1], d = Math.max(a, b); // a hole is lower than any water
        if (d <= FILM || ((a < 0 || b < 0) && d < HOLD)) ux[q] = 0; else if (a < 0 || b < 0) ux[q] = a < 0 ? -SPILL : SPILL; else { ux[q] += DT * (gy * (a + bed[q] - b - bed[q + 1]) / WCELL + gx); ux[q] /= 1 + DT * (4 + 1 / (d * d) + (Math.abs(ux[q]) < 0.6 ? 20 : 0)); if (ux[q] > VMAX) ux[q] = VMAX; else if (ux[q] < -VMAX) ux[q] = -VMAX; else if (ux[q] < CREEP && ux[q] > -CREEP) ux[q] = 0; } } else ux[q] = 0; // thin water drags on the floor
      if (j + 1 < NZ && kind[q + NX] !== 1) { const a = kind[q] === 2 ? -1 : w[q], b = kind[q + NX] === 2 ? -1 : w[q + NX], d = Math.max(a, b);
        if (d <= FILM || ((a < 0 || b < 0) && d < HOLD)) uz[q] = 0; else if (a < 0 || b < 0) uz[q] = a < 0 ? -SPILL : SPILL; else { uz[q] += DT * (gy * (a + bed[q] - b - bed[q + NX]) / WCELL + gz); uz[q] /= 1 + DT * (4 + 1 / (d * d) + (Math.abs(uz[q]) < 0.6 ? 20 : 0)); if (uz[q] > VMAX) uz[q] = VMAX; else if (uz[q] < -VMAX) uz[q] = -VMAX; else if (uz[q] < CREEP && uz[q] > -CREEP) uz[q] = 0; } } else uz[q] = 0; }
    // what each cell wants to give away; never more than it holds above its film
    out.fill(0); for (let q = 0; q < N; q++) { if (ux[q] > 0) out[q] += ux[q]; else if (ux[q] < 0) out[q + 1] -= ux[q]; if (uz[q] > 0) out[q] += uz[q]; else if (uz[q] < 0) out[q + NX] -= uz[q]; }
    const k = DT / WCELL; for (let q = 0; q < N; q++) { const have = Math.max(0, w[q] - FILM), want = out[q] * k * Math.max(w[q], 0); out[q] = want > have && want > 0 ? have / want : 1; }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i;
      if (ux[q] > 0) { const m = ux[q] * k * w[q] * out[q]; w[q] -= m; w[q + 1] += m; if (m > moving) moving = m; } else if (ux[q] < 0) { const m = -ux[q] * k * w[q + 1] * out[q + 1]; w[q + 1] -= m; w[q] += m; if (m > moving) moving = m; }
      if (uz[q] > 0) { const m = uz[q] * k * w[q] * out[q]; w[q] -= m; w[q + NX] += m; if (m > moving) moving = m; } else if (uz[q] < 0) { const m = -uz[q] * k * w[q + NX] * out[q + NX]; w[q + NX] -= m; w[q] += m; if (m > moving) moving = m; } }
    for (let q = 0; q < N; q++) if (kind[q] === 2 && w[q] > 0) { A.drained += w[q] * WCELL * WCELL; stand -= w[q] * WCELL * WCELL; w[q] = 0; }
    return moving; };
  let lx = 0, lz = 0;
  // dt seconds of flow under this pull. A sheet that has come to rest under an unchanged tilt costs nothing.
  A.step = (dt, gx, gz, gy) => { const rain = pool.rain || 0;
    if (rain) { A.soak = Math.min(1, A.soak + dt / DRY); if (stand < RAIN_CAP * floorCells * WCELL * WCELL) { const add = rain / 60 * dt; for (let q = 0; q < N; q++) if (!kind[q]) w[q] += add; const v = add * floorCells * WCELL * WCELL; A.poured += v; stand += v; A.still = false; } }
    for (let q = 0; q < N; q++) { const now = w[q] > 0.25 ? 1 : w[q] * 4; damp[q] = Math.max(now, A.soak, damp[q] - dt / DRY); }
    if (A.still && Math.abs(gx - lx) + Math.abs(gz - lz) < 2) return; lx = gx; lz = gz; let m = 0; for (let n = Math.max(1, Math.round(dt / DT)); n > 0; n--) m += sub(gx, gz, gy); A.still = m < 3e-4 * Math.max(1, Math.round(dt / DT)); };
  // the ball wades: it drags the water under it along (a wake), and tells how deep it stands in it
  A.wade = (ball) => { const d = A.depthAt(ball.p.x, ball.p.z); if (d <= FILM || ball.p.y - ball.r > d) return 0; const R = ball.r, i0 = Math.max(0, Math.floor(ci(ball.p.x - R))), i1 = Math.min(NX - 2, Math.ceil(ci(ball.p.x + R))), j0 = Math.max(0, Math.floor(cj(ball.p.z - R))), j1 = Math.min(NZ - 2, Math.ceil(cj(ball.p.z + R)));
    if (Math.hypot(ball.v.x, ball.v.z) > 5) { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i; if ((X(i) - ball.p.x) ** 2 + (Z(j) - ball.p.z) ** 2 > R * R) continue; ux[q] += (ball.v.x - ux[q]) * 0.08; uz[q] += (ball.v.z - uz[q]) * 0.08; } A.still = false; }
    return d; };
  return A;
}
