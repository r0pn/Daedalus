// What lies under the board (robert, Dec 31 / Jan 1): a huge alpine peak floating in the dark. You fall onto its summit, it catches you, and
// you ride down any way you like, 360 degrees, to the one lip at its base where the funnel waits below. "The mountain can be 10 times
// bigger": it is 80 m across for an 11 mm ball (7000 balls), far too big to make up front, so it is made as it is needed, in tiles of 6 mm
// grid round the ball (the fall hides the first ones: the ball sits in the middle of the screen). Far away it is drawn from the same noise,
// coarser. Metres, x right, z south, y up.
import { MAT } from '@engine/core/materials.js';
import { FILL as FILL0 } from './fill.js';
let FILL = FILL0; // the tile workers get it by message (their bundle leaves fill.js out: it is a megabyte)
export const setFill = (f) => { FILL = f; FQ = null; };
export const BALL_R = 0.0056;                 // the maze's own ball (11.2 mm): the engine's level 1 ball, in metres

// The massif: R its mean radius, H the drop from summit to base, JAG how far the outline wanders. S: it is the Dec 31 peak's shape, S times.
const S = 10;
export const MT = { x: 0.1, z: 0.115, top: -45, R: 4.0 * S, JAG: 0.45 * S, H: 2.0 * S, under: 3.6 * S };
export const MT_OFF = { x: 0.04, z: 0.035 };  // the summit's place from the hole the ball fell down
export const EDGE = 1.536 * 37;                 // half size of the square the world lives in, centred on the summit (a whole number of the coarsest view cell, so every grid lines up)
export const CELL = 0.006;                    // near the ball the world is a grid of 6 mm (the ball is 11 mm across)
export const TS = 128;                        // a tile: 128 cells (77 cm), made when first needed
export const EXIT = { a: 1.5, half: 0.075 }; // the lip at the base (bearing from north, clockwise) and its half width in radians
export const SNK = 0.35;                      // how much of the snow's depth shows as height (snow smooths the ground it lies on: its bowls and lanes made mounds and cups)
export const CAP = 1.2;                       // the summit's near-flat cap: it catches the fall and holds the ball until you tilt
let X0 = 0, Z0 = 0;
export function placeMountain(hx, hz) { MT.x = hx + MT_OFF.x; MT.z = hz + MT_OFF.z; X0 = MT.x - EDGE; Z0 = MT.z - EDGE; tiles.clear(); }

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03 + 7.1, y * 2.03 - 3.3) * 0.27 + vn(x * 4.1 - 1.7, y * 4.1 + 3.9) * 0.15 + vn(x * 8.3 + 5.5, y * 8.3) * 0.08;
const ridged = (x, y, oct = 4) => { let s = 0, w = 0.55, f = 1; for (let k = 0; k < oct; k++) { const n = 1 - Math.abs(vn(x * f + k * 13.7, y * f - k * 7.1)); s += n * n * w; w *= 0.5; f *= 2.1; } return s; };
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export const SNOW = 0, ROCK = 1, ICE = 2, PACKED = 3;
// The grounds, as rows of the engine's one material table (core/materials.js: roll and rest as shares of g, dragQ ploughing that grows with
// the square of speed, bounce). deepRoll, deepDragQ: extra per metre of loose snow under the ball; dig: the finger.
// grip: how much of its sideways slip the ball's own groove holds (the carve; robert Jan 1: it felt magnetic, so it holds about half);
// vmax: the calm top speed on that ground, past which it brakes hard.
export const GROUND = [
  { ...MAT.snow, name: 'snow', roll: 0.015, rest: MAT.snow.rest, drag: 0, dragQ: 8.0, deepRoll: 0.3, deepDragQ: 300, dig: 0.45, grip: 0.55, vmax: 1.2 },
  { ...MAT.birch, name: 'rock', roll: 0.03, rest: MAT.birch.rest, drag: 0, dragQ: 5.0, deepRoll: 0, deepDragQ: 0, dig: 0.03, bounce: 0.42, grip: 0, vmax: 1.4 },
  { ...MAT.birch, name: 'ice', roll: 0.008, rest: 0.01, drag: 0, dragQ: 0.06, deepRoll: 0, deepDragQ: 0, dig: 0.02, bounce: 0.3, grip: 0, vmax: 2.4 },
  { ...MAT.snow, name: 'packed', roll: 0.015, rest: MAT.snow.rest, drag: 0, dragQ: 1.1, deepRoll: 0, deepDragQ: 0, dig: 0.4, grip: 0.45, vmax: 1.8 }, // wind-packed lanes: the fast lines, still carvable
  { ...MAT.birch, name: 'birch', roll: 0.006, rest: MAT.birch.rest, drag: 0, dragQ: 0.5, deepRoll: 0, deepDragQ: 0, dig: 0.05, bounce: 0.42, grip: 0, vmax: 2.6 }, // the funnel's wood (funnel.js BIRCH = 4): it rolls, and the funnel speeds you up as it narrows
];

// the jagged outline (periodic in the bearing: noise read on a circle), with the exit lip pushed out as a tongue of snow
const islandR0 = (a) => { const c = Math.cos(a), s = Math.sin(a);
  return MT.R * (1 + 0.1 * fbm(c * 1.6 + 4, s * 1.6) + 0.05 * fbm(c * 5 + 9, s * 5) + 0.015 * fbm(c * 40, s * 40 + 7)) + 0.6 * Math.abs(fbm(c * 16, s * 16 + 2)) * 3 - 0.5
    + 3.5 * sstep(EXIT.half * 3.5, EXIT.half * 1.2, Math.abs(angd(a, EXIT.a))); };
const IRN = 16384, IRT = new Float32Array(IRN + 1); for (let i = 0; i <= IRN; i++) IRT[i] = islandR0(-Math.PI + (i / IRN) * 2 * Math.PI);
export const islandR = (a) => { let f = ((a + Math.PI) / (2 * Math.PI)) * IRN; f = ((f % IRN) + IRN) % IRN; const i = Math.floor(f), t = f - i; return IRT[i] * (1 - t) + IRT[i + 1] * t; };

// crag walls: long slanting ribs of rock across the faces (the snow behind them drains along them). The first two cross the straight line
// from the summit to the lip, each with a gap off to one side (right, then left): the slalom. The rest are scattered round the massif.
// a0..a1: bearing range from the lip's bearing, r: radius at the middle, slant: radius per radian, h: height, th: half thickness, gap: bearing
const WALLS = [
  { a0: -1.0, a1: 0.9, r: 17.5, slant: 11, h: 1.3, th: 0.8, gap: 0.42, gw: 1.4 },
  { a0: -0.75, a1: 0.8, r: 28.5, slant: -10, h: 1.2, th: 0.8, gap: -0.3, gw: 1.6 }, // Jan 1: a gap the other side (with none, the only way round was a traverse along the rim: nobody made it)
];
{ let seed = 91; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let k = 0; k < 16; k++) { const mid = 1.2 + rnd() * (2 * Math.PI - 2.4), len = 0.25 + rnd() * 0.6, r = 9 + rnd() * 26;
    WALLS.push({ a0: mid - len / 2, a1: mid + len / 2, r, slant: (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 8), h: 0.35 + rnd() * 0.8, th: 0.35 + rnd() * 0.4, gap: rnd() < 0.5 ? mid + (rnd() - 0.5) * len * 0.6 : 0 }); } }
const SH = { x: 0.85 * S, z: -0.55 * S, r: 0.75 * S, h: 0.42 * S };

// rock height (before snow) from the summit's own frame, with detail by level: 0 the big shapes only (far away), 1 + gullies and crags,
// 2 + boulders and bumps, 3 + the grain under the ball. info (optional) gets the fields the snow reads.
export function rockAt(dx, dz, L, info) {
  const u = dx / S, w = dz / S, r0 = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
  const wq = 0.28 * sstep(CAP, 12, r0), wx = u + wq * fbm(u * 0.5 + 3, w * 0.5), wz = w + wq * fbm(u * 0.5, w * 0.5 - 5); // warped: nothing is quite round (but the summit is where you fall)
  const r = Math.hypot(wx, wz) * S, Rp = MT.R * 1.08;
  // concave alpine profile (robert's side sketch), the summit a near-flat cap to land on
  const rc = r - CAP, rs = 0.5 * (rc + Math.sqrt(rc * rc + 0.09)), q = Math.max(0, 1 - rs / Rp);
  let h = MT.H * Math.pow(q, 2.1);
  const sd = Math.hypot(dx - SH.x, dz - SH.z); h += SH.h * Math.exp(-((sd / SH.r) ** 2)) * sstep(2, 7, r0); // the shoulder
  const capF = sstep(CAP * 0.8, CAP * 2.5, r0); // nothing on the cap
  const exitW = sstep(0.55, 0.18, Math.abs(angd(a, EXIT.a))) * sstep(MT.R * 0.55, MT.R * 0.85, r0);
  // the lip's valley: its lower faces fold in toward the lip, so the lip drains its own sector (Jan 1: the ground there leaned away to a
  // gully 0.4 rad off, and no ride, bot or hand, could hold the line to the lip with 8 degrees of tilt)
  h -= 1.8 * Math.exp(-((angd(a, EXIT.a) / 0.2) ** 2)) * sstep(MT.R * 0.5, MT.R * 0.8, r0);
  // aretes and gullies down the faces: noise read round a circle that drifts with the radius, so they run down the fall line and branch
  const aw = a + 0.55 * fbm(u * 0.45 + 17, w * 0.45 - 6) + 0.25 * fbm(u * 1.3, w * 1.3 + 30), ca = Math.cos(aw), sa = Math.sin(aw), kk = 0.55 + 0.075 * r;
  const rd = ridged(ca * kk + 5, sa * kk, 2) - 0.5, rd2 = ridged(ca * kk * 2.6 + 3, sa * kk * 2.6 + 9, 2) - 0.5;
  const rg = rd * 0.8 + rd2 * 0.35;
  h += 3.4 * rg * sstep(0.3, 3.5, r0) * (1 - 0.65 * sstep(22, 42, r0)) * (1 - exitW);
  // broken terraces of crag: stepped where a noise mask says so, never flat (they keep 55% of the slope, so a shelf still drains)
  const tm = sstep(0.15, 0.4, fbm(wx * 1.3 + 21, wz * 1.3)) * sstep(3, 6, r0) * (1 - sstep(24, 30, r0));
  if (tm > 0) { const s = 0.9 + 0.5 * fbm(wx * 0.7, wz * 0.7 + 40), f = (h + 3 * fbm(wx * 2, wz * 2)) / s, fl = Math.floor(f), t = fl + sstep(0.4, 1.0, f - fl); h += (t - f) * s * tm * 0.45; }
  let rdF = rg, wall = 0;
  if (L >= 1) {
    // small gullies and spurs, stretched 4:1 down the fall line (so they drain instead of making cups)
    const arc = a * Math.max(r0, 1), g1 = ridged(arc / 1.7 + 11, r0 / 6.5, 2) - 0.45;
    h += 0.45 * g1 * capF * (1 - exitW * 0.7); rdF += g1 * 0.5;
    for (const W of WALLS) { // crag walls: a rounded rib of rock with a soft foot (a 6 mm grid draws a sheer face as teeth)
      if (r0 < W.r - 14 || r0 > W.r + 14) continue;
      const da = angd(a, EXIT.a); if (da < W.a0 - 0.05 || da > W.a1 + 0.05) continue;
      const rw = W.r + W.slant * (da - (W.a0 + W.a1) / 2) + 0.6 * vn(a * 7 + W.r, 3), th = W.th * (1 + 0.25 * vn(a * 13, W.r * 0.5)), d = Math.abs(r0 - rw) / th;
      if (d >= 1) { const up = (rw - r0) / 3; if (up > 0 && up < 1 && da > W.a0 && da < W.a1) wall = Math.max(wall, -0.35 * (1 - up) * (1 - up)); continue; } // the drift banked on its uphill side
      const ends = sstep(W.a0, W.a0 + 0.06, da) * sstep(W.a1, W.a1 - 0.06, da) * (W.gap ? 1 - sstep(0.3, 0.0, Math.abs(da - W.gap) * r0 - (W.gw || 0.45)) : 1);
      const hh = ends * W.h * (0.8 + 0.3 * vn(a * 21, W.r)) * (1 - d * d) * (1 - d * d) * (1 + 0.15 * vn(dx * 6, dz * 6));
      if (hh > 0.0005) { h += hh; wall = Math.max(wall, hh); }
    }
  }
  let boulder = 0;
  if (L >= 2) {
    const arc2 = a * Math.max(r0, 1); h += (0.025 * vn(arc2 * 2.2 + 3, r0 * 0.6) + 0.01 * vn(arc2 * 5.3, r0 * 1.4 - 8)) * capF; // bumps a ball feels: ribs down the fall line (round bumps made cups)
    const C = 1.6, ci = Math.floor(dx / C), cj = Math.floor(dz / C); // boulders: one chance in a 1.6 m cell, more where a field noise says so
    for (let bj = cj - 1; bj <= cj + 1; bj++) for (let bi = ci - 1; bi <= ci + 1; bi++) {
      const field = 0.15 + 0.45 * sstep(0.0, 0.4, fbm(bi * C * 0.06 - 9, bj * C * 0.06 + 4)); if (hash(bi + 911, bj - 377) > field) continue;
      const bx = (bi + 0.2 + 0.6 * hash(bi, bj + 51)) * C, bz = (bj + 0.2 + 0.6 * hash(bi - 17, bj)) * C, br = 0.08 + 0.4 * hash(bi + 3, bj + 3) ** 2;
      const rb = Math.hypot(bx, bz); if (rb < 3.5 || (Math.abs(angd(Math.atan2(bx, -bz), EXIT.a)) < 0.3 && rb > MT.R * 0.7)) continue;
      const d = Math.hypot(dx - bx, dz - bz) / br; if (d >= 1) continue;
      const bh = br * 0.75 * Math.sqrt(1 - d * d) * (0.85 + 0.3 * vn(dx * 9, dz * 9)); h += bh; boulder = Math.max(boulder, sstep(1, 0.8, d));
    }
  }
  if (L >= 3) h += (0.004 * vn(dx * 11, dz * 11) + 0.002 * vn(dx * 27 + 3, dz * 27)) * capF; // grain
  if (info) { info.rid = rdF; info.exitW = exitW; info.terr = tm; info.wall = wall; info.boulder = boulder; info.r = r0; info.a = a; }
  return MT.top - MT.H + h;
}

// snow on rock, from the slope (gx, gz: the rock's gradient read over ~30 cm) and the fields: a base cover, deep powder bowls, packed lanes,
// swept off steep rock and ridge crests, none on crag walls or boulder tops, deep on the summit cap, packed at the lip, wind ice
const SI = {};
function snowAt(dx, dz, sl, I, o) {
  const u = dx / S, w = dz / S, r = I.r;
  const bowl = sstep(0.0, 0.45, fbm(u * 0.7 + 11, w * 0.7 - 2)), lane = sstep(0.1, 0.4, fbm(u * 1.1 - 31, w * 1.1 + 8));
  let s = 0.014 + 0.05 * bowl; s *= 1 - 0.75 * lane;
  s *= 1 - sstep(0.75, 1.25, sl); s *= 1 - sstep(0.45, 0.9, sl) * sstep(0.3, 0.55, I.rid);
  if (I.wall > 0.02) s *= 0.15; else if (I.wall < 0) s = Math.max(s, -I.wall * 0.1); // bare crag, a drift against its uphill side
  s *= 1 - 0.85 * I.boulder;
  if (r < CAP * 1.6) s = Math.max(s, 0.05 * sstep(CAP * 1.6, CAP * 0.6, r) * (0.7 + 0.3 * vn(dx * 3, dz * 3))); // the summit's powder catches the fall
  const exitW = r > MT.R * 0.65 ? sstep(0.4, 0.12, Math.abs(angd(I.a, EXIT.a))) * sstep(MT.R * 0.7, MT.R * 0.9, r) : 0; if (exitW > 0) s = s * (1 - exitW) + 0.006 * exitW;
  const ice = fbm(u * 0.8 + 50, w * 0.8 - 40) > 0.38 && r > 14 && sl < 0.7 && exitW < 0.1 && I.wall <= 0.02;
  o.snow = ice ? 0 : s; o.mat = ice ? ICE : lane > 0.6 && s < 0.02 && s > 0.002 ? PACKED : s > 0.004 ? SNOW : ROCK;
  return o;
}

// the big hollows' fill (floodgen.mjs): the level a hollow's drift lies at, read off its 96 mm grid from the nodes that have one
let FQ = null; const noFill = typeof process !== 'undefined' && process.env && process.env.NOFILL;
function fillQ() { if (FQ || !FILL || noFill) return FQ; const b = atob(FILL.data), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
  const r = new Uint16Array(u8.buffer), q = new Uint16Array(FILL.n * FILL.n); let k = 0; for (let i = 0; i < r.length; i++) { if (r[i] === 0) { k += r[++i]; } else q[k++] = r[i]; } FQ = q; return FQ; }
export function fillAt(dx, dz) { const q = fillQ(); if (!q) return -1e9; const n = FILL.n, fx = (dx + EDGE) / FILL.s, fz = (dz + EDGE) / FILL.s, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -1e9; const k = j * n + i, u = fx - i, v = fz - j;
  const w0 = (1 - u) * (1 - v) * (q[k] ? 1 : 0), w1 = u * (1 - v) * (q[k + 1] ? 1 : 0), w2 = (1 - u) * v * (q[k + n] ? 1 : 0), w3 = u * v * (q[k + n + 1] ? 1 : 0), W = w0 + w1 + w2 + w3;
  if (W < 1e-6) return -1e9; return FILL.base + (w0 * q[k] + w1 * q[k + 1] + w2 * q[k + n] + w3 * q[k + n + 1]) / W / 1000; } // the level, from the nodes that have one

// one point, at any level (far field and coarse view levels; tiles do the same with their own slopes and the fill)
const P0 = {}, PI_ = {};
export function sampleAt(dx, dz, L, o) {
  const r = Math.hypot(dx, dz);
  if (r > MT.R * 0.85) { const Ri = islandR(Math.atan2(dx, -dz)); if (r > Ri) { o.y = MT.top - MT.H - 3; o.snow = 0; o.mat = ROCK; o.edge = true; return o; } o.edge = false; o.rimF = sstep(Ri - 1.2, Ri, r); } else { o.edge = false; o.rimF = 0; }
  const e = L >= 2 ? 0.15 : L === 1 ? 0.4 : 1.5, Lg = Math.min(L, 1);
  const y = rockAt(dx, dz, L, PI_), gx = (rockAt(dx + e, dz, Lg) - rockAt(dx - e, dz, Lg)) / (2 * e), gz = (rockAt(dx, dz + e, Lg) - rockAt(dx, dz - e, Lg)) / (2 * e);
  snowAt(dx, dz, Math.hypot(gx, gz), PI_, o); o.rock = y - 2.5 * o.rimF * (1 - PI_.exitW); o.y = o.rock + SNK * o.snow;
  const fl = fillAt(dx, dz) - o.y; if (fl > 0) { o.snow += fl; o.y += fl; if (fl > 0.0015 && o.mat !== ICE) o.mat = PACKED; }
  return o;
}

// ---- tiles: rock, snow and ground per node at 6 mm, made when first needed (about 20 ms each), kept while near
const N1 = TS + 1, M = 40, NM = TS + 1 + 2 * M;
const tiles = new Map(); let useT = 0; const MAXT = typeof window === 'undefined' ? 1200 : 160; // (the route search rides the whole mountain)
export const tileKey = (ti, tj) => ti * 100000 + tj;
// one pass of a running max (or min) over 2R+1 nodes along the rows (or columns, when the two passes are chained: each pass writes its
// output transposed) of an NM x NM grid: van Herk / Gil-Werman, three compares a node whatever R is
const LB = new Float32Array(NM + 64), LG = new Float32Array(NM + 64), LH = new Float32Array(NM + 64), CLR = 16;
function close1(src, dst, R, mx) { const W = 2 * R + 1, n = NM + 2 * R, pad = mx ? -1e9 : 1e9, f = mx ? Math.max : Math.min;
  for (let j = 0; j < NM; j++) { for (let i = 0; i < n; i++) { const x = i - R; LB[i] = x < 0 || x >= NM ? pad : src[j * NM + x]; }
    for (let i = 0; i < n; i++) LG[i] = i % W === 0 ? LB[i] : f(LG[i - 1], LB[i]);
    for (let i = n - 1; i >= 0; i--) LH[i] = i === n - 1 || (i + 1) % W === 0 ? LB[i] : f(LH[i + 1], LB[i]);
    for (let x = 0; x < NM; x++) dst[x * NM + j] = f(LH[x], LG[x + 2 * R]); } }
// a raw tile: rock, snow and ground on its own TS x TS nodes, before any softening or filling (those need the neighbours' nodes too)
const raws = new Map(); let useR = 0; const MAXR = 96;
function rawTile(ti, tj) {
  const key = tileKey(ti, tj); let w = raws.get(key); if (w) { w.use = ++useR; return w; }
  const bx = -EDGE + ti * TS * CELL, bz = -EDGE + tj * TS * CELL;
  const RY = new Float32Array(TS * TS), SN = new Float32Array(TS * TS), MG = new Uint8Array(TS * TS), IN = new Uint8Array(TS * TS);
  // the slope the snow reads, and the fields, on a 48 mm subgrid
  const SG = 8, NS = TS / SG + 2, SL = new Float32Array(NS * NS), e = 0.15;
  for (let sj = 0; sj < NS; sj++) for (let si = 0; si < NS; si++) { const dx = bx + si * SG * CELL, dz = bz + sj * SG * CELL;
    SL[sj * NS + si] = Math.hypot((rockAt(dx + e, dz, 1) - rockAt(dx - e, dz, 1)) / (2 * e), (rockAt(dx, dz + e, 1) - rockAt(dx, dz - e, 1)) / (2 * e)); }
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const k = j * TS + i, dx = bx + i * CELL, dz = bz + j * CELL, r = Math.hypot(dx, dz);
    let rim = 0; if (r > MT.R * 0.85) { const Ri = islandR(Math.atan2(dx, -dz)); if (r > Ri + 2 * CELL) { RY[k] = MT.top - MT.H - 3; IN[k] = 0; MG[k] = ROCK; continue; } rim = sstep(Ri - 1.2, Ri, r); IN[k] = r <= Ri ? 1 : 0; } else IN[k] = 1;
    const y = rockAt(dx, dz, 3, PI_), fi = i / SG, fj = j / SG, i0 = Math.floor(fi), j0 = Math.floor(fj), uu = fi - i0, vv = fj - j0, q = j0 * NS + i0;
    const sl = (SL[q] * (1 - uu) + SL[q + 1] * uu) * (1 - vv) + (SL[q + NS] * (1 - uu) + SL[q + NS + 1] * uu) * vv;
    snowAt(dx, dz, sl, PI_, SI); RY[k] = y - 2.5 * rim * (1 - PI_.exitW); SN[k] = SI.snow; MG[k] = SI.mat;
  }
  w = { RY, SN, MG, IN, use: ++useR }; raws.set(key, w);
  while (raws.size > MAXR) { let old = null, ou = Infinity; for (const [kk, v] of raws) if (v.use < ou) { ou = v.use; old = kk; } raws.delete(old); }
  return w;
}
function makeTile(ti, tj) {
  const bx = -EDGE + ti * TS * CELL, bz = -EDGE + tj * TS * CELL; // node (0,0) of the tile, from the summit
  // the rock and snow of this tile and its margin, from the raw tiles round it (a raw tile is made once and shared by its 8 neighbours)
  const RY = new Float32Array(NM * NM), SNm = new Float32Array(NM * NM), MGm = new Uint8Array(NM * NM), INm = new Uint8Array(NM * NM);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const w = rawTile(ti + di, tj + dj);
    const i0 = Math.max(0, di * TS + M), i1 = Math.min(NM, di * TS + M + TS), j0 = Math.max(0, dj * TS + M), j1 = Math.min(NM, dj * TS + M + TS);
    for (let j = j0; j < j1; j++) { const src = (j - dj * TS - M) * TS - di * TS - M, row = j * NM; for (let i = i0; i < i1; i++) { const q = src + i, k = row + i; RY[k] = w.RY[q]; SNm[k] = w.SN[q]; MGm[k] = w.MG[q]; INm[k] = w.IN[q]; } } }
  // soften where snow gives way to rock, then let drifted snow fill every ball-sized hollow to a blurred surface (so nothing holds a ball)
  const tmp = new Float32Array(NM * NM), Sf = new Float32Array(NM * NM);
  const blur = (A, B) => { for (let j = 1; j < NM - 1; j++) for (let i = 1; i < NM - 1; i++) { const k = j * NM + i; B[k] = (A[k] * 4 + A[k - 1] + A[k + 1] + A[k - NM] + A[k + NM] + (A[k - NM - 1] + A[k - NM + 1] + A[k + NM - 1] + A[k + NM + 1]) * 0.5) / 10; } };
  tmp.set(SNm); blur(tmp, SNm); tmp.set(SNm); blur(tmp, SNm);
  for (let k = 0; k < NM * NM; k++) { if (MGm[k] === SNOW || MGm[k] === ROCK) MGm[k] = SNm[k] > 0.004 ? SNOW : ROCK; }
  for (let j = 0; j < NM; j++) for (let i = 0; i < NM; i++) { const k = j * NM + i; if (!INm[k]) { Sf[k] = RY[k]; continue; } // a big hollow's drift (after the snow's softening, which would eat its rim): firm wind slab
    Sf[k] = RY[k] + SNK * SNm[k]; const fl = fillAt(bx + (i - M) * CELL, bz + (j - M) * CELL) - Sf[k]; if (fl > 0) { SNm[k] += fl; Sf[k] += fl; if (fl > 0.0015 && MGm[k] !== ICE) MGm[k] = PACKED; } }
  // every hollow narrower than ~19 cm packed with snow to its lips: a closing (the surface's highs spread 96 mm, then its lows spread back),
  // softened once. It only reads 2 x 96 mm around each node, so two tiles always agree at a seam (a per-tile Priority-Flood could not: it
  // saw different spill points from each side, and left 25 mm steps). Bigger hollows are the 96 mm flood's (fill.js).
  // The closing is done on the surface tipped up outward by 3 degrees, then tipped back: so what it packs is never level but falls away from
  // the summit (a level floor gave no fall line at all; the bots, and the hand, dithered on it). r is the mountain's, so tiles still agree.
  { const R = CLR, A = new Float32Array(NM * NM), KR = 0.052, RR = new Float32Array(NM * NM);
    for (let j = 0; j < NM; j++) for (let i = 0; i < NM; i++) { const k = j * NM + i; RR[k] = KR * Math.hypot(bx + (i - M) * CELL, bz + (j - M) * CELL); A[k] = Sf[k] + RR[k]; }
    tmp.set(A); close1(tmp, A, R, true); close1(A, tmp, R, true); close1(tmp, A, R, false); close1(A, tmp, R, false); for (let k = 0; k < NM * NM; k++) tmp[k] -= RR[k];
    A.set(tmp); for (let j = 1; j < NM - 1; j++) for (let i = 1; i < NM - 1; i++) { const k = j * NM + i; tmp[k] = Math.max(Sf[k], (A[k] * 4 + A[k - 1] + A[k + 1] + A[k - NM] + A[k + NM]) / 8); }
    for (let k = 0; k < NM * NM; k++) if (!INm[k] || tmp[k] < Sf[k]) tmp[k] = Sf[k]; }
  const out = { HY: new Float32Array(N1 * N1), SN: new Float32Array(N1 * N1), MG: new Uint8Array(N1 * N1), IN: new Uint8Array(N1 * N1), use: 0 };
  for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) { const k = (j + M) * NM + (i + M), o = j * N1 + i;
    let sn = SNm[k]; const fill = tmp[k] - Sf[k]; let mg = MGm[k];
    if (fill > 0 && INm[k] && mg !== ICE) { sn += fill; if (fill > 0.0015) mg = PACKED; else if (mg === ROCK && sn > 0.004) mg = SNOW; }
    out.SN[o] = sn; out.HY[o] = Math.max(Sf[k], tmp[k]) - sn; out.MG[o] = mg; out.IN[o] = INm[k]; } // HY: the surface less the snow's depth
  return out;
}
export function getTile(ti, tj) {
  const key = tileKey(ti, tj); let t = tiles.get(key);
  if (!t) { t = makeTile(ti, tj); tiles.set(key, t); t.use = ++useT; trimTiles(); }
  t.use = ++useT; return t;
}
function trimTiles() { while (tiles.size > MAXT) { let old = null, ou = Infinity; for (const [kk, v] of tiles) if (v.use < ou) { ou = v.use; old = kk; } tiles.delete(old); } }
export { makeTile };
export const hasTile = (ti, tj) => tiles.has(tileKey(ti, tj));
// tiles made off the main thread (a tile is ~100 ms of noise: made in a frame, it hitched the ride every time the ball crossed one).
// The page starts a few workers with this module's own bundle (tileworker.js); without them, tiles are made where asked, as before.
let TW = null; const twq = new Set();
export function startTileWorkers(src, n = 3) {
  if (TW || typeof Worker === 'undefined' || !src) return false; const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); TW = [];
  for (let i = 0; i < n; i++) { const w = new Worker(url); w.postMessage({ fill: FILL }); w.onmessage = (e) => { const d = e.data; twq.delete(d.key); if (tiles.has(d.key)) return;
    tiles.set(d.key, { HY: d.HY, SN: d.SN, MG: d.MG, IN: d.IN, use: ++useT }); trimTiles(); }; TW.push(w); }
  return true; }
export const tileWorkers = () => !!TW;
export function requestTile(ti, tj) { const key = tileKey(ti, tj); if (tiles.has(key)) { tiles.get(key).use = ++useT; return true; } if (!TW) { getTile(ti, tj); return true; }
  if (!twq.has(key)) { twq.add(key); TW[(Math.floor(ti / 3) + Math.floor(tj / 3) * 5 & 0xffff) % TW.length].postMessage({ ti, tj, key }); /* 3 x 3 blocks to one worker: neighbours share its raw tiles */ } return false; }
export const tileQueue = () => twq.size;
// keep the tiles round the ball and where it will be in a second coming (workers only; the nearest first)
export function prefetchTiles(x, z, vx = 0, vz = 0, rad = 1.2) {
  if (!TW) return; const pts = [[x, z], [x + vx * 1.2, z + vz * 1.2]], seen = new Set(), list = [], n = Math.ceil(rad / (TS * CELL));
  for (const [px, pz] of pts) { const [c0, c1] = tileOf(px, pz); for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) { const k = tileKey(c0 + di, c1 + dj); if (seen.has(k)) continue; seen.add(k); list.push([di * di + dj * dj, c0 + di, c1 + dj]); } }
  list.sort((p, q) => p[0] - q[0]); for (const [, ti, tj] of list) { if (twq.size > 24) break; requestTile(ti, tj); } }
export const tileOf = (x, z) => [Math.floor((x - X0) / (TS * CELL)), Math.floor((z - Z0) / (TS * CELL))];
export const tileOrigin = (ti, tj) => [X0 + ti * TS * CELL, Z0 + tj * TS * CELL];
// make the tiles round a point, for up to ms milliseconds (the fall does this while the ball hides the mountain); true when all are made
export function warmTiles(x, z, rad, ms = 6) {
  const t0 = performance.now(), [c0, c1] = tileOf(x, z), n = Math.ceil(rad / (TS * CELL));
  const list = []; for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) list.push([di * di + dj * dj, c0 + di, c1 + dj]);
  list.sort((p, q) => p[0] - q[0]);
  if (TW) { let all = true; for (const [, ti, tj] of list) if (!requestTile(ti, tj)) all = false; return all; }
  for (const [, ti, tj] of list) { if (hasTile(ti, tj)) { getTile(ti, tj); continue; } if (performance.now() - t0 > ms) return false; getTile(ti, tj); }
  return true;
}
export const buildWorld = () => {}; // (the old whole-grid build; tiles are made as needed)

export function mountain(x, z, o) {
  const dx = x - MT.x, dz = z - MT.z, r = Math.hypot(dx, dz);
  o.hole = false; o.fill = 0; o.ledge = -1;
  if (r > MT.R * 0.85) { const Ri = islandR(Math.atan2(dx, -dz)); if (r > Ri) { o.y = -200; o.snow = 0; o.sink = 0; o.edge = true; o.mat = ROCK; o.cover = 0; o.rockY = o.y; return o; } }
  o.edge = false;
  const fx = (x - X0) / CELL, fz = (z - Z0) / CELL, gi = Math.floor(fx), gj = Math.floor(fz), ti = Math.floor(gi / TS), tj = Math.floor(gj / TS);
  const t = getTile(ti, tj), i = gi - ti * TS, j = gj - tj * TS, u = fx - gi, v = fz - gj, k = j * N1 + i;
  const w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v, H = t.HY, SN = t.SN;
  const ry = H[k] * w00 + H[k + 1] * w10 + H[k + N1] * w01 + H[k + N1 + 1] * w11, sn = SN[k] * w00 + SN[k + 1] * w10 + SN[k + N1] * w01 + SN[k + N1 + 1] * w11;
  o.rockY = ry; o.snow = sn; o.y = ry + sn; o.cover = sn; o.mat = t.MG[(v < 0.5 ? k : k + N1) + (u < 0.5 ? 0 : 1)];
  o.sink = Math.min(BALL_R * 0.8, sn * 0.25);
  return o;
}
export const fillReady = () => {};
export const mountainTopY = () => { const o = {}; mountain(MT.x, MT.z, o); return o.y; };
export const exitPoint = (out = 2.5) => { const r = islandR(EXIT.a) + out; return [MT.x + Math.sin(EXIT.a) * r, MT.z - Math.cos(EXIT.a) * r]; };
export const throughExit = (x, z) => Math.abs(angd(Math.atan2(x - MT.x, -(z - MT.z)), EXIT.a)) < EXIT.half * 1.6;
export function roadAhead(x, z) { const [ex, ez] = exitPoint(); const dx = ex - x, dz = ez - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
export const WORLD = { N1, TS, CELL };
placeMountain(0, 0);
