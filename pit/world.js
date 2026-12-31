// The pit's ground: one height function and one ground question, read by the ball AND the picture.
// Metres, y up, the pit's axis at x = z = 0, the rim at y = 0. North is -z (top of the screen).
// Two bowls nested on one axis: bowl 1 is a ring from the rim (R0) down to a brass lip (R1);
// off the lip the ball drops into bowl 2, which narrows to the brass throat (RT). Lower stays inside upper,
// so the whole way down and your track on it stay in view from above.
// Layout is drawn at a 2 m pit and scaled by K; heights of bumps, ribs and rocks stay real (they are set by the ball's size).
export const K = 1.6;
const L0 = 2.0, L1 = 0.8, LT = 0.07;
export const R0 = L0 * K, R1 = L1 * K, RT = LT * K, D1 = 0.30, DROP = 0.09, D2 = 0.30;
export const Y1 = -D1, Y2 = -D1 - DROP, YT = Y2 - D2; // lip top, bowl 2 rim, throat
export const BALL_R = 0.009; // 18 mm, the game's ball
export const EDGE = 2.2 * K; // half size of the square the track maps cover

// grounds: one table for feel and look
export const SNOW = 0, SAND = 1, MUD = 2, ROCK = 3, SMOOTH = 4, BRASS = 5;
export const GROUND = [
  // mu: rolling drag (share of g); dig: extra drag while the finger digs; pack: drag left on an old track; rut: how deep an old track is (m)
  { name: 'snow', mu: 0.050, dig: 0.40, pack: 0.022, rut: 0.004, col: [0.93, 0.92, 0.90], rough: 0.80 },
  { name: 'sand', mu: 0.085, dig: 0.55, pack: 0.060, rut: 0.004, col: [0.80, 0.62, 0.38], rough: 0.95 },
  { name: 'mud', mu: 0.110, dig: 0.60, pack: 0.090, rut: 0.007, col: [0.40, 0.29, 0.20], rough: 0.45 },
  { name: 'rock', mu: 0.030, dig: 0.04, pack: 0.028, rut: 0.0005, col: [0.63, 0.50, 0.38], rough: 0.90 },
  { name: 'smooth rock', mu: 0.010, dig: 0.03, pack: 0.010, rut: 0.0003, col: [0.72, 0.60, 0.48], rough: 0.70 },
  { name: 'brass', mu: 0.008, dig: 0.0, pack: 0.008, rut: 0, col: [0.69, 0.53, 0.24], rough: 0.35 },
];

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const wrap = (a) => { a %= TAU; return a < -Math.PI ? a + TAU : a > Math.PI ? a - TAU : a; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const compass = (x, z) => Math.atan2(x, -z); // 0 = north, clockwise

// value noise, deterministic
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const rockN = (x, z) => 0.65 * vnoise(x / 0.11 + 17, z / 0.11) + 0.35 * vnoise(x / 0.045, z / 0.045 + 31);

// Faces: ribs run from rim to lip, swirling as they go down (the helix feel). Each bowl's faces in compass order.
const B1 = { faces: [SNOW, ROCK, MUD, SAND], ribs: [45, 135, 225, 315].map((d) => d * DEG), swirl: 0.45, notch: [1.45, 1.15, 1.55, 1.25] };
const B2 = { faces: [SNOW, ROCK], ribs: [20, 200].map((d) => d * DEG), swirl: -1.1, notch: [0.45, 0.5] };
// Smooth lines hidden in rock: phi(s) = phi0 + c * s, s = 0 at the bowl's top, 1 at its bottom. Two that cross in each rock face.
export const LINES1 = [[52, 62], [128, -62]].map(([a, c]) => [a * DEG, c * DEG]);
export const LINES2 = [[30, 140], [190, -140]].map(([a, c]) => [a * DEG, c * DEG]);
export const LINE_W = 0.032, LAYOUT = { L0, L1, LT };
// Boulders (x, z, radius, height): a slalom on bowl 1's snow, a field on bowl 2's rock.
export const BOULDERS = [
  [0.25, -1.55, 0.05, 0.035], [-0.22, -1.32, 0.045, 0.03], [0.18, -1.08, 0.05, 0.035], [-0.30, -0.98, 0.04, 0.028],
  [-1.5, 0.62, 0.06, 0.04], [1.0, 1.25, 0.05, 0.035],
  [0.42, -0.25, 0.04, 0.03], [0.55, 0.12, 0.035, 0.026], [0.30, 0.42, 0.045, 0.03], [0.12, -0.52, 0.035, 0.025], [0.62, -0.42, 0.03, 0.022],
];
// The gap on bowl 1's rock face: a kicker, then a trench to fly over.
export const GAP = { r: 1.22, w: 0.075, depth: 0.05, kick: 0.028, a0: 62 * DEG, a1: 118 * DEG };

function bowlAt(r) { return r >= L1 ? 1 : 2; }
function sOf(r, b) { return b === 1 ? (L0 - r) / (L0 - L1) : (L1 - r) / (L1 - LT); }
function baseY(r) { // r in layout metres
  if (r > L0) { const u = Math.min(1, (r - L0) / 0.1); return 0.12 * u * u * (3 - 2 * u); } // the rim wall up to the plateau
  if (r >= L1) { const s = (L0 - r) / (L0 - L1); return -D1 * (0.6 * s + 0.4 * s * s); }
  if (r >= LT) { const s = (L1 - r) / (L1 - LT); return Y2 - D2 * (0.5 * s + 0.5 * s * s); }
  return -10; // the throat: open
}

// which face of a bowl a point is on, and how far (m) from the nearest rib
function faceOf(B, phi, r, s) {
  let best = 1e9, side = 0, idx = 0;
  const n = B.ribs.length;
  for (let i = 0; i < n; i++) {
    const a = B.ribs[i] + B.swirl * s, d = wrap(phi - a);
    if (Math.abs(d) < Math.abs(best)) { best = d; idx = i; }
  }
  // faces[i] lies between rib i-1 and rib i (clockwise)
  side = best >= 0 ? (idx + 1) % n : idx; // past rib idx clockwise = the face after it
  const other = best >= 0 ? idx : (idx + 1) % n;
  return { face: B.faces[side], other: B.faces[other], dist: Math.abs(best) * r, rib: idx };
}
function lineDist(lines, phi, r, s) {
  let d = 1e9;
  for (const [a, c] of lines) d = Math.min(d, Math.abs(wrap(phi - (a + c * s))) * r);
  return d;
}

// The one ground question: height (m) and ground weights at (x, z). out: { y, mat, mat2, mix, smooth, rock } reused.
const Q = { y: 0, mat: ROCK, mat2: ROCK, mix: 0, smooth: 0, rib: 0, b: 0 };
export function ground(x, z, o = Q) {
  const X = x / K, Z = z / K, r = Math.hypot(X, Z), phi = compass(x, z);
  let y = baseY(r);
  o.mix = 0; o.smooth = 0; o.rib = 0;
  if (r > L0) { o.mat = ROCK; o.mat2 = ROCK; o.b = 0; y += 0.008 * rockN(x, z) * Math.min(1, (r - L0) / 0.05); o.y = y; return o; }
  if (r < LT) { o.mat = BRASS; o.mat2 = BRASS; o.b = 3; o.y = y; return o; }
  const b = bowlAt(r), B = b === 1 ? B1 : B2, s = sOf(r, b);
  const f = faceOf(B, phi, r * K, s); // rib distances in real metres
  o.b = b; o.mat = f.face; o.mat2 = f.other; o.mix = 0.5 * (1 - sstep(0, 0.03, f.dist)); // blend across the rib
  // the rib: a rounded ridge with one notch, fading out at the top and bottom of the bowl
  const notchR = B.notch[f.rib], notch = 1 - Math.exp(-(((r - notchR) * K) ** 2) / (2 * 0.035 ** 2));
  const ribH = 0.024 * Math.exp(-(f.dist ** 2) / (2 * 0.022 ** 2)) * notch * sstep(0.0, 0.08, s) * sstep(1.0, 0.85, s);
  o.rib = ribH; y += ribH;
  // ground relief: rock is rough except on its smooth lines; snow waves; sand ripples round the bowl; mud lumps
  const lineD = f.face === ROCK ? lineDist(b === 1 ? LINES1 : LINES2, phi, r * K, s) : 1e9;
  const smooth = 1 - sstep(LINE_W * 0.6, LINE_W, lineD);
  o.smooth = smooth;
  const relief = (m) => m === ROCK ? 0.010 * rockN(x, z) : m === SNOW ? 0.0025 * vnoise(x / 0.2 + 5, z / 0.2) : m === SAND ? 0.0018 * Math.sin(r * K / 0.03 + 2 * vnoise(x / 0.3, z / 0.3)) : 0.003 * vnoise(x / 0.07 + 9, z / 0.07 + 3);
  let rel = relief(f.face) * (f.face === ROCK ? 1 - 0.9 * smooth : 1);
  if (o.mix > 0.01) rel = rel * (1 - o.mix) + relief(f.other) * o.mix;
  y += rel * sstep(0, 0.04, s) * (b === 2 ? sstep(1, 0.9, s) : 1);
  if (smooth > 0.5 && f.face === ROCK) o.mat = SMOOTH;
  // boulders
  for (let i = 0; i < BOULDERS.length; i++) { const q = BOULDERS[i], d = Math.hypot(X - q[0], Z - q[1]); if (d < q[2]) { const u = d / q[2]; y += q[3] * Math.sqrt(1 - u * u) * (0.85 + 0.15 * vnoise(x / 0.02, z / 0.02)); } }
  // the gap: kicker uphill of a trench, across the rock face
  if (b === 1) {
    const inA = sstep(GAP.a0 - 0.08, GAP.a0, phi) * sstep(GAP.a1 + 0.08, GAP.a1, phi);
    if (inA > 0) {
      const dr = (r - GAP.r) * K; // >0 uphill, real metres
      const kickU = (dr - GAP.w / 2) / 0.12; // 1 at the foot of the kicker, 0 at its lip over the trench
      const kick = kickU > 0 && kickU < 1 ? GAP.kick * Math.pow(1 - kickU, 1.5) : 0;
      const tr = Math.abs(dr) < GAP.w / 2 ? -GAP.depth * Math.cos(Math.PI * dr / GAP.w) : 0;
      y += (kick + tr) * inA;
    }
  }
  // brass lip at the edge of bowl 1
  if (b === 1 && r * K < R1 + 0.012) { const u = (r * K - R1) / 0.012; y += 0.0015 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); o.mat = BRASS; } // flush brass edge: a raised lip trapped slow balls (bot, Dec 31)
  o.y = y;
  return o;
}
export const heightAt = (x, z) => ground(x, z, Q).y;

// start: on the plateau edge at the north rim, nudged in
export const START = { x: 0.0, z: -(R0 + 0.07), vx: 0, vz: 0.45 };
