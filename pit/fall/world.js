// Leg 1 of the pit sequence: the birch maze board at the top, the dark below it, the floating night mountain under the hole.
// Metres, y up, north = -z. One ground question per stage: the ball reads the board until it drops through the hole, then the mountain.
export const BALL_R = 0.0056;                 // the maze's own ball (11.2 mm)
export const HOLE = { x: 0.035, z: -0.06, r: 0.0063 };
export const BOARD = { w: 0.30, h: 0.42, wall: 0.014, t: 0.012 }; // birch floor at y = 0
// inner walls (x0, z0, x1, z1): a few maze reminders round the hole, never a puzzle
export const WALLS = [[-0.15, 0.06, -0.10, 0.07], [0.10, 0.02, 0.15, 0.03], [-0.07, -0.17, -0.06, -0.08], [0.09, -0.15, 0.10, -0.10]];
export const START = { x: -0.09, z: 0.15 };
const TILT0 = [0.018, -0.030]; // the board leans a little toward the hole, so an untouched ball still finds it

// The mountain: apex up, under the hole but a little off its axis (so the ball always picks a side), floating in the dark.
export const MT = { x: 0.30, z: 0.22, top: -12, H: 1.5, R: 9.0, under: 3.2 };
export const EDGE = MT.R + 0.3; // half size of the track map square, centred on the mountain

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.03 + 7, y * 2.03) * 0.28 + vn(x * 4.1, y * 4.1 + 3) * 0.17;

export const SNOW = 0, ROCK = 1, BIRCH = 2;
export const GROUND = [
  // mu: rolling drag (share of g) on packed/thin cover; deep: extra drag per metre of loose snow under the ball; dig: the finger
  { name: "snow", mu: 0.035, deep: 1.2, dig: 0.45 },
  { name: 'rock', mu: 0.030, deep: 0, dig: 0.03 },
  { name: 'birch', mu: 0.012, deep: 0, dig: 0.03 },
];

// ---- the board: flat birch, walls are height, the hole is open
export function board(x, z, o) {
  o.mat = BIRCH; o.snow = 0; o.sink = 0;
  const hw = BOARD.w / 2, hh = BOARD.h / 2;
  if (Math.abs(x) > hw - BOARD.wall || Math.abs(z) > hh - BOARD.wall) { o.y = BOARD.wall; return o; }
  for (const [x0, z0, x1, z1] of WALLS) if (x > x0 && x < x1 && z > z0 && z < z1) { o.y = BOARD.wall; return o; }
  if (Math.hypot(x - HOLE.x, z - HOLE.z) < HOLE.r) { o.y = -60; o.hole = true; return o; }
  o.hole = false; o.y = 0; // flat; the board's lean toward the hole is in the gravity (tilt0)
  return o;
}
export const tilt0 = TILT0;

// ---- the mountain: a concave cone (steep near the top like a real peak), ridges and gullies running down it, rock outcrops,
// snow lying deep in the gullies and thin on the ridges. Only shapes of 25 cm and up live here (the mesh carries them); finer grain is drawn.
function ridgeAt(s1, r) { const wx = fbm(s1 * 0.5 + 3, r * 0.5) * 0.7, wz = fbm(s1 * 0.5 - 9, r * 0.5 + 4) * 0.3; return 1 - Math.abs(fbm(s1 * 0.85 + wx, r * 0.32 + wz)); }
function rawMountain(x, z, o) {
  const dx = x - MT.x, dz = z - MT.z, r = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
  o.mat = SNOW; o.hole = false;
  if (r > MT.R) { o.y = -60; o.snow = 0; o.sink = 0; o.edge = true; return o; }
  o.edge = false;
  const u0 = r / MT.R, u = Math.sqrt(u0 * u0 + 0.0009) - 0.03, base = MT.top - MT.H * (1 - Math.pow(Math.max(0, 1 - u), 1.4));
  // ridges: noise along the arc and down the slope (arc length, so they keep their spacing in metres and never meet in a starburst),
  // warped so they wander and branch like a real mountain's spurs and gullies
  // arc length is not periodic: due south (a = +-pi) it jumps by 2 pi r, which made a cliff along that line (a cup the Mac's ball sat in).
  // So over the last radian before the seam the ridges blend into the ones continued past it.
  const w = 1 - sstep(-Math.PI, -Math.PI + 1, a);
  const ridge = w > 0 ? ridgeAt(a * r, r) * (1 - w) + ridgeAt((a + 2 * Math.PI) * r, r) * w : ridgeAt(a * r, r); // 0..1, 1 = crest
  const amp = 0.15 * sstep(0.02, 0.2, u) * (1 - 0.5 * u); // never deep enough to make a closed hollow: downhill always wins (bot found a trap at 0.24)
  let rock = base + amp * (ridge - 0.55) * 2 + 0.06 * fbm(x * 1.3, z * 1.3);
  // outcrops: lumps of rock that break the snow, more of them on the crests
  const out = Math.max(0, fbm(x * 0.9 + 40, z * 0.9 - 13) + 0.3 * ridge - 0.28) * sstep(0.06, 0.25, u);
  rock += out * 0.2; // low lumps: they show as bare rock and bump the ball, but never dam it (bot got stuck behind 25 cm lumps)
  // snow: deep in gullies and hollows, thin on crests and outcrops, a soft cap near the summit (where the ball lands)
  let snow = 0.07 * Math.pow(1 - ridge, 1.5) + 0.012 + 0.015 * fbm(x * 2.1 - 5, z * 2.1) - out * 0.45;
  snow += 0.06 * (1 - sstep(0.0, 0.08, u));
  snow = Math.max(0, snow) * sstep(1.0, 0.96, u);
  o.snow = snow; o.y = rock + snow; o.rockY = rock;
  o.mat = snow < 0.008 ? ROCK : SNOW;
  // how far an 11 mm ball sinks in loose snow: deep powder holds it, a thin crust barely
  o.sink = Math.min(BALL_R * 0.8, snow * 0.25);
  return o;
}

// Drifted snow fills every hollow: walking each line down the mountain from the rim up to the summit, the resting height must climb by
// at least FILL_S per metre, so from any point the way out (downhill, away from the summit) is never uphill. With full tilt (8 deg) the
// ball always gets out of the deepest powder (Mac found balls caught for good in cups of 1 cm over 10 cm).
export const FILL_S = 0.08;
const NA = 2048, NR = 901, DR = MT.R / (NR - 1);
let FILL = null;
function makeFill() {
  FILL = new Float32Array(NA * NR); const o = {}, h = new Float32Array(NR);
  for (let k = 0; k < NA; k++) {
    const a = (k / NA) * 2 * Math.PI - Math.PI, sa = Math.sin(a), ca = Math.cos(a);
    for (let i = 0; i < NR; i++) { const r = Math.min(i * DR, MT.R - 1e-4); rawMountain(MT.x + sa * r, MT.z - ca * r, o); h[i] = o.y - o.sink; }
    let need = h[NR - 1];
    for (let i = NR - 1; i >= 0; i--) { if (i < NR - 1) need = Math.max(h[i], need + FILL_S * DR); FILL[k * NR + i] = need - h[i]; }
  }
}
function fillAt(dx, dz, r) {
  if (!FILL) makeFill();
  const fa = ((Math.atan2(dx, -dz) + Math.PI) / (2 * Math.PI)) * NA, fr = Math.min(NR - 1.001, r / DR);
  const k0 = Math.floor(fa) % NA, k1 = (k0 + 1) % NA, u = fa - Math.floor(fa), i = Math.floor(fr), w = fr - i;
  const A = FILL[k0 * NR + i] * (1 - w) + FILL[k0 * NR + i + 1] * w, B = FILL[k1 * NR + i] * (1 - w) + FILL[k1 * NR + i + 1] * w;
  return A * (1 - u) + B * u;
}
export function mountain(x, z, o) {
  rawMountain(x, z, o); o.fill = 0; o.cover = o.snow; if (o.edge) return o;
  const dx = x - MT.x, dz = z - MT.z, f = fillAt(dx, dz, Math.hypot(dx, dz));
  if (f > 0) { o.y += f; o.fill = f; o.cover = o.snow + f; if (f > 0.003) o.mat = SNOW; }
  return o;
}
export const fillReady = () => { if (!FILL) makeFill(); };
// round the summit: the apex itself is smoothed so the ball never balances on a point
export const mountainTopY = () => { const o = {}; mountain(MT.x, MT.z, o); return o.y; };
