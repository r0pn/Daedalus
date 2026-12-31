// What lies under the board (robert, Dec 31): a huge alpine peak floating in the dark, seen only from straight above. You land on its summit
// and ride down any way you like, 360 degrees, to the one lip at its base where the funnel waits below. The rock and snow are made by
// noise the way erosion makes them (ridges, gullies, broken terraces of crag, boulder fields, powder bowls, wind ice), so some ways are fast
// and some stop you: the time is beaten by finding the line, never by going straight. Metres, x right, z toward the bottom of the screen
// (south), y up. The board leg is the game engine itself (its level 1, read from its branch at build time).
import { MAT } from '@engine/core/materials.js';
export const BALL_R = 0.0056;                 // the maze's own ball (11.2 mm): the engine's level 1 ball, in metres

// The massif: R its mean radius (about 700 balls across), H the drop from summit to base, JAG how far the outline wanders.
export const MT = { x: 0.06, z: 0.08, top: -12, R: 4.0, JAG: 0.45, H: 2.0, under: 3.6 };
export const MT_OFF = { x: 0.04, z: 0.035 };  // the summit's place from the hole the ball fell down
export const EDGE = MT.R * 1.2 + MT.JAG + 0.3; // half size of the square the world is kept in, centred on the summit
export const CELL = 0.006;                    // the world is a grid of 6 mm (the ball is 11 mm across)
export const NG = Math.ceil((2 * EDGE) / CELL) + 1;
export const EXIT = { a: 1.5, half: 0.075 }; // the lip at the base (bearing from north, clockwise) and its half width in radians
let X0 = 0, Z0 = 0;
export function placeMountain(hx, hz) { MT.x = hx + MT_OFF.x; MT.z = hz + MT_OFF.z; X0 = MT.x - EDGE; Z0 = MT.z - EDGE; }
placeMountain(0, 0);

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03 + 7.1, y * 2.03 - 3.3) * 0.27 + vn(x * 4.1 - 1.7, y * 4.1 + 3.9) * 0.15 + vn(x * 8.3 + 5.5, y * 8.3) * 0.08;
const ridged = (x, y, oct = 4) => { let s = 0, w = 0.55, f = 1; for (let k = 0; k < oct; k++) { const n = 1 - Math.abs(vn(x * f + k * 13.7, y * f - k * 7.1)); s += n * n * w; w *= 0.5; f *= 2.1; } return s; };
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export const SNOW = 0, ROCK = 1, ICE = 2, PACKED = 3;
// The grounds, as rows of the engine's one material table (core/materials.js: roll and rest as shares of g, dragQ ploughing that grows with
// the square of speed, bounce). deepRoll, deepDragQ: extra per metre of loose snow under the ball (up to 8 cm); dig: the finger.
// grip: how much of its sideways slip the ball's own groove holds (the carve): powder holds, rock and ice let it slide.
// (Rolling resistance at the deepest powder stays under what 5 degrees of tilt can beat, so nothing holds a ball at rest for good.)
export const GROUND = [
  { ...MAT.snow, name: 'snow', roll: 0.02, rest: MAT.snow.rest, drag: 0, dragQ: 8.0, deepRoll: 0.4, deepDragQ: 300, dig: 0.45, grip: 0.92 },
  { ...MAT.birch, name: 'rock', roll: 0.03, rest: MAT.birch.rest, drag: 0, dragQ: 5.0, deepRoll: 0, deepDragQ: 0, dig: 0.03, bounce: 0.42, grip: 0 },
  { ...MAT.birch, name: 'ice', roll: 0.008, rest: 0.01, drag: 0, dragQ: 0.06, deepRoll: 0, deepDragQ: 0, dig: 0.02, bounce: 0.3, grip: 0 },
  { ...MAT.snow, name: 'packed', roll: 0.015, rest: MAT.snow.rest, drag: 0, dragQ: 1.1, deepRoll: 0, deepDragQ: 0, dig: 0.4, grip: 0.75 }, // wind-packed lanes: the fast lines, still carvable
];

// the jagged outline (periodic in the bearing: noise read on a circle), with the exit lip pushed out as a tongue of snow
const islandR0 = (a) => { const c = Math.cos(a), s = Math.sin(a);
  return MT.R * (1 + 0.1 * fbm(c * 1.6 + 4, s * 1.6) + 0.05 * fbm(c * 5 + 9, s * 5)) + 0.06 * Math.abs(fbm(c * 16, s * 16 + 2)) * 3 - 0.05
    + 0.35 * sstep(EXIT.half * 3.5, EXIT.half * 1.2, Math.abs(angd(a, EXIT.a))); };

const IRN = 4096, IRT = new Float32Array(IRN + 1); for (let i = 0; i <= IRN; i++) IRT[i] = islandR0(-Math.PI + (i / IRN) * 2 * Math.PI);
export const islandR = (a) => { let f = ((a + Math.PI) / (2 * Math.PI)) * IRN; f = ((f % IRN) + IRN) % IRN; const i = Math.floor(f), t = f - i; return IRT[i] * (1 - t) + IRT[i + 1] * t; };

// the crag wall across the straight line from the summit to the lip, and the shoulder (a second, lower top) beside the summit
const WALLS = [ // bearing range from the lip's bearing (a0..a1), radius at its middle, slant (radius per radian), height, gap (bearing)
  { a0: -1.0, a1: 0.9, r: 1.75, slant: 1.1, h: 0.13, gap: 0.42 },
  { a0: -0.75, a1: 0.8, r: 2.85, slant: -1.0, h: 0.12, gap: 0 },
];
const SH = { x: 0.85, z: -0.55, r: 0.75, h: 0.42 };

// rock height before snow, from the summit's own frame (dx, dz)
function rockAt(dx, dz, out) {
  const r0 = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
  const wx = dx + 0.28 * fbm(dx * 0.5 + 3, dz * 0.5), wz = dz + 0.28 * fbm(dx * 0.5, dz * 0.5 - 5); // warped: nothing is quite round
  const r = Math.hypot(wx, wz), Rp = MT.R * 1.08;
  // concave alpine profile: steep near the top, easing into a long apron (robert's side sketch); a softened cap to land on
  const rs = Math.sqrt(r * r + 0.04 * 0.04) - 0.04, q = Math.max(0, 1 - rs / Rp);
  let h = MT.H * Math.pow(q, 2.1);
  // the shoulder, joined to the summit by an arete
  const sd = Math.hypot(dx - SH.x, dz - SH.z); h += SH.h * Math.exp(-((sd / SH.r) ** 2)) * sstep(0.2, 0.7, r0);
  // ridges and gullies running down the faces (ridged noise, stronger mid-slope, faded on the summit cap and at the lip)
  const exitW = sstep(0.55, 0.18, Math.abs(angd(a, EXIT.a))) * sstep(MT.R * 0.55, MT.R * 0.85, r0);
  // radial: noise read round a circle that drifts slowly with the radius, so features stretch down the fall line and branch (erosion's look)
  const aw = a + 0.55 * fbm(dx * 0.45 + 17, dz * 0.45 - 6) + 0.25 * fbm(dx * 1.3, dz * 1.3 + 30), ca = Math.cos(aw), sa = Math.sin(aw), kk = 0.55 + 0.75 * r, rd = ridged(ca * kk + 5, sa * kk, 2) - 0.5, rd2 = ridged(ca * kk * 2.6 + 3, sa * kk * 2.6 + 9, 2) - 0.5; // few aretes at the top, branching into many ridges lower down
  const rg = rd * 0.8 + rd2 * 0.35;
  h += 0.34 * rg * sstep(0.03, 0.35, r0) * (1 - 0.65 * sstep(2.2, 4.2, r0)) * (1 - exitW);
  if (out) out.rid = rg;
  // broken terraces of crag on the upper faces: the height is stepped where a noise mask says so (shelves to ride, rock risers to drop)
  const tm = sstep(0.15, 0.4, fbm(wx * 1.3 + 21, wz * 1.3)) * sstep(0.3, 0.6, r0) * (1 - sstep(2.4, 3.0, r0));
  if (tm > 0) { const s = 0.09 + 0.05 * fbm(wx * 0.7, wz * 0.7 + 40), f = (h + 0.3 * fbm(wx * 2, wz * 2)) / s, fl = Math.floor(f), t = fl + sstep(0.4, 1.0, f - fl); h = h + ((t - f) * s) * tm * 0.45; }
  // the crag wall: a long, wiggling band of rock across the lip's bearing, so the way to the lip goes round it
  if (out) { out.wall = 0; out.exitW = exitW; out.terr = tm; }
  return MT.top - MT.H + h;
}

// ---- the grid: rock height, loose snow depth and ground per node, made once at load (about a second)
export const HY = new Float32Array(NG * NG), SN = new Float32Array(NG * NG), MG = new Uint8Array(NG * NG), IN = new Uint8Array(NG * NG);
let built = false;
// made once, about a second: the page calls it behind its start screen; anything that reads the world first makes it
export function buildWorld() { if (built) return; built = true;
  const T0 = Date.now();
  // the big shapes on a 12 mm grid (they need no finer), filled in between, then the grain and the boulders at 6 mm
  const info = {}, BWf = new Float32Array(NG * NG), LNf = new Float32Array(NG * NG), ICf = new Float32Array(NG * NG), BO = new Uint8Array(NG * NG), WL = new Uint8Array(NG * NG), RD = new Uint8Array(NG * NG);
  const NC = Math.ceil(NG / 2) + 1, HC = new Float32Array(NC * NC), EC = new Float32Array(NC * NC), WC = new Float32Array(NC * NC), RC_ = new Float32Array(NC * NC), BW = new Float32Array(NC * NC), LN = new Float32Array(NC * NC), IC = new Float32Array(NC * NC);
  for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
    const dx = -EDGE + i * 2 * CELL, dz = -EDGE + j * 2 * CELL, k = j * NC + i, r = Math.hypot(dx, dz);
    if (r > MT.R * 1.35) { HC[k] = MT.top - MT.H; continue; }
    HC[k] = rockAt(dx, dz, info); EC[k] = info.exitW; WC[k] = info.wall; RC_[k] = info.rid;
    BW[k] = fbm(dx * 0.7 + 11, dz * 0.7 - 2); LN[k] = fbm(dx * 1.1 - 31, dz * 1.1 + 8); IC[k] = fbm(dx * 0.8 + 50, dz * 0.8 - 40);
  }
  const Tc = Date.now();
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
    const dx = -EDGE + i * CELL, dz = -EDGE + j * CELL, k = j * NG + i, r = Math.hypot(dx, dz), Ri = r > MT.R * 0.6 ? islandR(Math.atan2(dx, -dz)) : MT.R;
    if (r > Ri + 2 * CELL) { HY[k] = MT.top - MT.H - 0.5; IN[k] = 0; continue; }
    const ic = i >> 1, jc = j >> 1, u = (i & 1) * 0.5, v = (j & 1) * 0.5, kc = jc * NC + ic;
    const bl = (A) => (A[kc] * (1 - u) + A[kc + 1] * u) * (1 - v) + (A[kc + NC] * (1 - u) + A[kc + NC + 1] * u) * v;
    const ew = bl(EC);
    IN[k] = r <= Ri ? 1 : 0; HY[k] = bl(HC) + (0.004 * vn(dx * 11, dz * 11) + 0.002 * vn(dx * 27 + 3, dz * 27)) * sstep(0.2, 0.4, r) - 0.25 * sstep(Ri - 0.12, Ri, r) * (1 - ew); // grain; the rim falls away (not at the lip)
    WL[k] = bl(WC) > 0.3 ? 1 : 0; BWf[k] = bl(BW); LNf[k] = bl(LN); ICf[k] = bl(IC); RD[k] = Math.max(0, Math.min(255, (bl(RC_) + 0.2) * 300));
  }
  const T1 = Date.now();
  for (let j = 1; j < NG - 1; j++) for (let i = 1; i < NG - 1; i++) {
    const k = j * NG + i; if (!IN[k]) continue;
    const dx = -EDGE + i * CELL, dz = -EDGE + j * CELL, r = Math.hypot(dx, dz), a = r > MT.R * 0.65 ? Math.atan2(dx, -dz) : 0;
    const gx = (HY[k + 1] - HY[k - 1]) / (2 * CELL), gz = (HY[k + NG] - HY[k - NG]) / (2 * CELL), sl = Math.hypot(gx, gz);
    // snow: a base cover, deep powder bowls, wind-packed (shallow, fast) lanes, swept off steep rock, thin on boulders, none on the crag wall
    const bowl = sstep(0.0, 0.45, BWf[k]), lane = sstep(0.1, 0.4, LNf[k]);
    let s = 0.014 + 0.05 * bowl; s = s * (1 - 0.75 * lane);
    s *= 1 - sstep(0.75, 1.25, sl); s *= 1 - sstep(0.45, 0.9, sl) * sstep(150, 230, RD[k]); // swept off steep rock and off the ridge crests
    
    if (r < 0.12) s = Math.max(s, 0.03 * sstep(0.12, 0.04, r) * (0.6 + 0.4 * vn(dx * 30, dz * 30))); // the summit's powder catches the fall
    const exitW = r > MT.R * 0.65 ? sstep(0.4, 0.12, Math.abs(angd(a, EXIT.a))) * sstep(MT.R * 0.7, MT.R * 0.9, r) : 0; if (exitW > 0) s = s * (1 - exitW) + 0.006 * exitW; // the lip: packed, fast
    SN[k] = s;
    // wind ice: bare, glassy patches on the lower faces where the snow is thin
    const ice = ICf[k] > 0.38 && r > 1.4 && sl < 0.7 && exitW < 0.1;
    MG[k] = ice ? ICE : lane > 0.6 && s < 0.02 && s > 0.002 ? PACKED : s > 0.004 ? SNOW : ROCK; if (ice) SN[k] = 0;
  }
  // soften where snow gives way to rock (two passes of a 3x3 blur on the snow depth: node by node it cut the ridges' rock into teeth)
  { const tmp = new Float32Array(NG * NG);
    for (let pass = 0; pass < 2; pass++) { tmp.set(SN);
      for (let j = 1; j < NG - 1; j++) for (let i = 1; i < NG - 1; i++) { const k = j * NG + i; if (!IN[k] || MG[k] === ICE) continue;
        SN[k] = (tmp[k] * 4 + tmp[k - 1] + tmp[k + 1] + tmp[k - NG] + tmp[k + NG] + (tmp[k - NG - 1] + tmp[k - NG + 1] + tmp[k + NG - 1] + tmp[k + NG + 1]) * 0.5) / 10;
        if (MG[k] === SNOW || MG[k] === ROCK) MG[k] = SN[k] > 0.004 ? SNOW : ROCK; } } }
  // boulders: one chance in a 22 cm cell, more of them where a field noise says so; none on the summit cap or near the lip
  const C = 0.22, NB = Math.ceil(EDGE / C);
  for (let cj = -NB; cj < NB; cj++) for (let ci = -NB; ci < NB; ci++) {
    const field = 0.18 + 0.5 * sstep(0.0, 0.4, fbm(ci * C * 0.6 - 9, cj * C * 0.6 + 4)); if (hash(ci + 911, cj - 377) > field) continue;
    const bx = (ci + 0.2 + 0.6 * hash(ci, cj + 51)) * C, bz = (cj + 0.2 + 0.6 * hash(ci - 17, cj)) * C, br = 0.018 + 0.04 * hash(ci + 3, cj + 3) ** 2;
    const rb = Math.hypot(bx, bz); if (rb < 0.35 || rb > MT.R * 1.3 || (Math.abs(angd(Math.atan2(bx, -bz), EXIT.a)) < 0.3 && rb > MT.R * 0.7)) continue;
    const i0 = Math.floor((bx - br + EDGE) / CELL), i1 = Math.ceil((bx + br + EDGE) / CELL), j0 = Math.floor((bz - br + EDGE) / CELL), j1 = Math.ceil((bz + br + EDGE) / CELL);
    for (let j = Math.max(0, j0); j <= Math.min(NG - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NG - 1, i1); i++) {
      const k = j * NG + i; if (!IN[k]) continue; const dx = -EDGE + i * CELL, dz = -EDGE + j * CELL, d = Math.hypot(dx - bx, dz - bz) / br; if (d >= 1) continue;
      HY[k] += br * 0.75 * Math.sqrt(1 - d * d) * (0.85 + 0.3 * vn(dx * 90, dz * 90)); if (d < 0.9) { SN[k] = Math.min(SN[k], 0.003); MG[k] = SN[k] > 0.004 ? SNOW : ROCK; }
    }
  }
  // the crag walls, set on after the drifts (a drift would bury them): long ribs of bare rock running slantwise across the faces, so the
  // snow behind them drains along them. The first crosses the straight line to the lip with a narrow gap off to one side; the second, lower,
  // crosses it again: going round them both is the slalom
  for (const w of WALLS) {
    for (let j = 0; j < NG; j++) { const dz = -EDGE + j * CELL; for (let i = 0; i < NG; i++) { const dx = -EDGE + i * CELL, k = j * NG + i; if (!IN[k]) continue;
      const r = Math.hypot(dx, dz); if (r < w.r - 0.6 || r > w.r + 0.6) continue;
      const a = Math.atan2(dx, -dz), da = angd(a, EXIT.a); if (da < w.a0 - 0.05 || da > w.a1 + 0.05) continue;
      const rw = w.r + w.slant * (da - (w.a0 + w.a1) / 2) + 0.06 * vn(a * 7 + w.r, 3), th = 0.08 + 0.02 * vn(a * 13, w.r * 5), d = Math.abs(r - rw) / th;
      if (d >= 1) { const up = (rw - r) / 0.3; if (up > 0 && up < 1 && da > w.a0 && da < w.a1) { const dd = 0.035 * (1 - up) * (1 - up); if (dd > SN[k]) { SN[k] = dd; MG[k] = SNOW; } } continue; } // deep drift banked against its uphill side: hugging a wall bogs you down
      const ends = sstep(w.a0, w.a0 + 0.06, da) * sstep(w.a1, w.a1 - 0.06, da) * (w.gap ? 1 - sstep(0.03, 0.0, Math.abs(da - w.gap) * r - 0.045) : 1);
      const hh = ends * w.h * (0.8 + 0.3 * vn(a * 21, w.r)) * (1 - d * d) * (1 - d * d) * (1 + 0.15 * vn(dx * 60, dz * 60)); // rounded crest and foot (a 6 mm grid draws a sheer face as teeth), broken rock
      if (hh <= 0.0005) continue;
      HY[k] += hh; const up = Math.max(0, (rw - r) / 0.3), dd = r < rw ? 0.035 * (1 - up) * (1 - up) - hh : 0; SN[k] = Math.max(0, dd); MG[k] = SN[k] > 0.004 ? SNOW : ROCK; } } // the drift climbs its uphill flank (no trench at its foot)
  }
  // one more soft pass on the snow now the walls and boulders are in (their drifts were cut cell by cell)
  { const tmp = new Float32Array(NG * NG); tmp.set(SN);
    for (let j = 1; j < NG - 1; j++) for (let i = 1; i < NG - 1; i++) { const k = j * NG + i; if (!IN[k] || MG[k] === ICE || MG[k] === PACKED) continue;
      SN[k] = (tmp[k] * 4 + tmp[k - 1] + tmp[k + 1] + tmp[k - NG] + tmp[k + NG] + (tmp[k - NG - 1] + tmp[k - NG + 1] + tmp[k + NG - 1] + tmp[k + NG + 1]) * 0.5) / 10;
      MG[k] = SN[k] > 0.004 ? SNOW : ROCK; } }
  // drifted snow fills every closed hollow to its spill height, then a whisker more so it still drains (Priority-Flood + epsilon, Barnes 2014):
  // noise makes pits, mountains have none, and a pit is where a ball stops for good
  { const T2 = Date.now(), N = NG * NG, S = new Float32Array(N), done = new Uint8Array(N), EPS = 0.000001;
    for (let k = 0; k < N; k++) S[k] = HY[k] + SN[k];
    let hk = new Int32Array(1 << 16), hn = 0; const push = (k) => { if (hn >= hk.length) { const b = new Int32Array(hk.length * 2); b.set(hk); hk = b; } let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (S[hk[p]] <= S[k]) break; hk[i] = hk[p]; i = p; } hk[i] = k; };
    const pop = () => { const top = hk[0], last = hk[--hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && S[hk[c + 1]] < S[hk[c]]) c++; if (S[hk[c]] >= S[last]) break; hk[i] = hk[c]; i = c; } hk[i] = last; return top; };
    const pit = new Int32Array(N); let pt = 0, ph = 0;
    for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const k = j * NG + i; if (IN[k]) continue; if ((i > 0 && IN[k - 1]) || (i < NG - 1 && IN[k + 1]) || (j > 0 && IN[k - NG]) || (j < NG - 1 && IN[k + NG])) { done[k] = 1; push(k); } else done[k] = 1; }
    const nb = [1, -1, NG, -NG];
    while (hn > 0 || ph < pt) {
      let c; if (ph < pt) c = pit[ph++]; else c = pop(); if (ph === pt) { ph = 0; pt = 0; }
      for (let q = 0; q < 4; q++) { const k = c + nb[q]; if (k < 0 || k >= N || done[k]) continue; done[k] = 1;
        if (S[k] <= S[c] + EPS) { S[k] = S[c] + EPS; pit[pt++] = k; } else push(k); }
    }
    for (let k = 0; k < N; k++) if (IN[k]) { const d = S[k] - HY[k] - SN[k]; if (d > 0) { SN[k] += d; if (d > 0.0015) MG[k] = PACKED; else if (d > 0.003 && MG[k] !== SNOW && MG[k] !== PACKED) MG[k] = SNOW; } } // a filled hollow is wind slab: firm and fast
    if (typeof process !== "undefined" && process.env.WTIME) { let f1 = 0, f2 = 0, n = 0; for (let k = 0; k < N; k++) if (IN[k]) { n++; const d = S[k] - HY[k]; if (d > 0.01) f1++; if (d > 0.04) f2++; } console.log("flood ms", Date.now() - T2, "filled >1cm", (f1 / n * 100).toFixed(1) + "%", ">4cm", (f2 / n * 100).toFixed(1) + "%"); }
  }
  if (typeof process !== "undefined" && process.env.WTIME) console.log("world ms coarse", Tc - T0, "fine", T1 - Tc, "rest", Date.now() - T1);
}

export const nodeX = (i) => X0 + i * CELL, nodeZ = (j) => Z0 + j * CELL;
export function mountain(x, z, o) {
  if (!built) buildWorld();
  const dx = x - MT.x, dz = z - MT.z, r = Math.hypot(dx, dz);
  o.hole = false; o.fill = 0; o.ledge = -1;
  if (r > MT.R * 0.85) { const Ri = islandR(Math.atan2(dx, -dz)); if (r > Ri) { o.y = -60; o.snow = 0; o.sink = 0; o.edge = true; o.mat = ROCK; o.cover = 0; o.rockY = o.y; return o; } }
  o.edge = false;
  const fx = (x - X0) / CELL, fz = (z - Z0) / CELL, i = Math.min(NG - 2, Math.max(0, Math.floor(fx))), j = Math.min(NG - 2, Math.max(0, Math.floor(fz))), u = fx - i, v = fz - j, k = j * NG + i;
  const w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v;
  const ry = HY[k] * w00 + HY[k + 1] * w10 + HY[k + NG] * w01 + HY[k + NG + 1] * w11, sn = SN[k] * w00 + SN[k + 1] * w10 + SN[k + NG] * w01 + SN[k + NG + 1] * w11;
  const kn = (v < 0.5 ? k : k + NG) + (u < 0.5 ? 0 : 1);
  o.rockY = ry; o.snow = sn; o.y = ry + sn; o.cover = sn; o.mat = MG[kn];
  o.sink = Math.min(BALL_R * 0.8, sn * 0.25);
  return o;
}
export const fillReady = () => {};
export const mountainTopY = () => { const o = {}; mountain(MT.x, MT.z, o); return o.y; };
// where the lip is: a point just past the outline on the exit bearing, and whether a bearing leaves through it
export const exitPoint = (out = 0.25) => { const r = islandR(EXIT.a) + out; return [MT.x + Math.sin(EXIT.a) * r, MT.z - Math.cos(EXIT.a) * r]; };
export const throughExit = (x, z) => Math.abs(angd(Math.atan2(x - MT.x, -(z - MT.z)), EXIT.a)) < EXIT.half * 1.6;
// the old ledge road's helper, kept for the bots: straight toward the lip
export function roadAhead(x, z) { const [ex, ez] = exitPoint(); const dx = ex - x, dz = ez - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
