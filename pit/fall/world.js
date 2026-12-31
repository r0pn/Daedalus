// What lies under the board (robert's sketches, Dec 31 3:47 PM): a tall, steep peak floating in the dark, ridden down in switchback
// ledges cut into its side, seen only from straight above as a jagged island round its summit. Metres, x right, z toward the bottom of
// the screen (south), y up. The board leg is the game engine itself (its level 1, read from its branch at build time).
import { MAT } from '@engine/core/materials.js';
export const BALL_R = 0.0056;                 // the maze's own ball (11.2 mm): the engine's level 1 ball, in metres

// The peak, under the hole but a little off its axis (so the ball lands near the summit, on one side).
//   top: summit height; S: the rock's slope (rise per metre out); R: the island's mean radius (its outline is jagged, up to +-JAG)
export const MT = { x: 0.06, z: 0.08, top: -12, S: 1.35, R: 0.82, JAG: 0.1, H: 1.25, under: 1.6 };
export const MT_OFF = { x: 0.04, z: 0.035 };  // the summit's place from the hole the ball fell down
export function placeMountain(hx, hz) { MT.x = hx + MT_OFF.x; MT.z = hz + MT_OFF.z; }
export const EDGE = MT.R + MT.JAG + 0.12;      // half size of the track map square, centred on the peak

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.03 + 7, y * 2.03) * 0.28 + vn(x * 4.1, y * 4.1 + 3) * 0.17;

export const SNOW = 0, ROCK = 1;
// The grounds, as rows of the engine's one material table (core/materials.js: roll and rest as shares of g, dragQ ploughing that grows with
// the square of speed, bounce). They start from the engine's own snow and birch rows; the numbers that cannot carry over are the pit's: the
// engine's snow is a 3 mm layer met at 0.3 m/s. deepRoll, deepDragQ: extra per metre of loose snow under the ball (up to 8 cm); dig: the finger.
export const GROUND = [
  { ...MAT.snow, name: 'snow', roll: 0.030, rest: MAT.snow.rest, drag: 0, dragQ: 0.08, deepRoll: 0.6, deepDragQ: 9, dig: 0.45 },
  { ...MAT.birch, name: 'rock', roll: 0.030, rest: MAT.birch.rest, drag: 0, dragQ: 0.08, deepRoll: 0, deepDragQ: 0, dig: 0.03, bounce: 0.42 },
];

// ---- the road down: wide ledges (7.5 cm, with 1 cm of rock between one ledge's edge and the next one's wall, so the face is a stair of
// sheer drops: rolling off is a real fall, caught by the snow of the ledge below) cut into the peak's south-east face (the low north-west light throws each ledge's cliff shadow onto the
// ledge below, which is what tells height from straight above). Ledge i runs round the face at radius rc, alternately one way and the
// other, falling as it goes; a hairpin platform joins its end to the next ledge's start. Near the summit the face is too small for a
// zigzag, so the first ledges wind further round. Rolling off a ledge's outer edge drops you onto the ledge below: a shortcut, if you dare.
const RC = 0.16; // the summit: a little plateau of powder the ball lands on from the dark, then the rock falls away steeply
const W = 0.075, PITCH = 0.085, R0 = 0.18, FACE = 140 * Math.PI / 180, LEN = 0.7, N_LEDGE = Math.floor((MT.R - 0.08 - R0) / PITCH) + 1;
export const LEDGES = [];
{ // each ledge starts where the last one ended (the hairpin); spans shrink with radius so every ledge is about LEN long (a steady grade)
  const spans = [], hs = [0]; for (let i = 0; i < N_LEDGE; i++) { const rc = R0 + i * PITCH; spans.push(Math.min(5.6, LEN / rc)); hs.push(hs[i] + (i % 2 ? -1 : 1) * spans[i]); }
  const low = hs.slice(2), mid = (Math.min(...low) + Math.max(...low)) / 2, h0 = FACE - mid; // the zigzag below the first winding sits on the face
  for (let i = 0; i < N_LEDGE; i++) {
    const rc = R0 + i * PITCH, dir = i % 2 ? -1 : 1, a0 = h0 + hs[i], a1 = h0 + hs[i + 1];
    const lip = coneY(rc + W / 2), drop = MT.S * PITCH;             // the level the ledge is cut at, and how far it falls end to end
    LEDGES.push({ i, rc, span: spans[i], dir, a0, a1, y0: i === 0 ? coneY(rc - W / 2) : lip + drop / 2, y1: i === N_LEDGE - 1 ? lip + 0.01 : lip - drop / 2 }); // the first leaves flush from the summit's snow cap; the last stays proud of the rock to its end, so you roll off it and down to the rim
  }
}
function coneY(r) { const e = 0.004, q = r - RC, sp = (q + Math.sqrt(q * q + e * e)) / 2; return MT.top - 0.005 * Math.min(r, RC) - MT.S * sp; } // the plateau is all but level: the ball can be tilted across it any way
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
export const islandR = (a) => MT.R * (1 + 0.07 * fbm(a * 3.0, 1.7) + 0.05 * fbm(a * 9.0, 4.2)) + 0.02 * Math.abs(fbm(a * 23.0, 8.1)) * 3 - 0.03; // jagged outline

export function mountain(x, z, o) {
  const dx = x - MT.x, dz = z - MT.z, r = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
  o.hole = false; o.fill = 0; o.ledge = -1;
  const Ri = islandR(a);
  if (r > Ri) { o.y = -60; o.snow = 0; o.sink = 0; o.edge = true; o.mat = ROCK; o.cover = 0; o.rockY = o.y; return o; }
  o.edge = false;
  // rock: the steep cone, broken by crags (only on the rock, never on a ledge), and a rounded shoulder at the island's rim
  const crag = (0.012 * fbm(x * 14, z * 14) + 0.02 * fbm(x * 5 + 3, z * 5)) * sstep(RC, RC + 0.03, r); // none on the summit's cap (its bumps made cups)
  let y = coneY(r) + crag - 0.25 * sstep(Ri - 0.05, Ri, r) * (r - (Ri - 0.05));
  let snow = 0.005 * sstep(RC + 0.01, RC - 0.02, r); // the summit's cap of powder: where the ball lands from the dark
  { // a cornice of snow round the summit's cap, open only where the first ledge leaves it: the cap holds the ball until you take the road
    const L0 = LEDGES[0]; let s0 = ((a - L0.a0) * L0.dir) % (2 * Math.PI); if (s0 < 0) s0 += 2 * Math.PI; const open = sstep(0.0, 0.08, s0) * sstep(0.55, 0.45, s0);
    const kc = sstep(RC - 0.03, RC - 0.012, r) * sstep(RC + 0.004, RC - 0.006, r) * (1 - open); y += 0.016 * kc; snow += 0.016 * kc; }
  for (const L of LEDGES) {
    const inR = Math.abs(r - L.rc);
    if (inR > W / 2 + PITCH) continue;
    let s = ((a - L.a0) * L.dir) % (2 * Math.PI); if (s < 0) s += 2 * Math.PI; if (s > L.span + 0.02 && s > 2 * Math.PI - 0.03) s -= 2 * Math.PI; // how far along this ledge, radians
    // the ledge: a shelf W wide, banked a little toward the mountain dished: the outer edge stands 22 mm proud, so a ball can carry some speed round the mountain's curve (flat at the hairpins, where ledges meet); 2.5 cm of snow lies on it
    if (inR < W / 2 && s >= -0.02 && s <= L.span + 0.02) {
      const t = Math.min(1, Math.max(0, s / L.span)), fade = sstep(0, 0.1 / L.rc, s) * sstep(L.span, L.span - 0.1 / L.rc, s), yl = L.y0 + (L.y1 - L.y0) * t + 0.022 * fade * sstep(-W / 2, W / 2, r - L.rc) ** 2;
      const k = sstep(W / 2, W / 2 - 0.004, inR) * sstep(-0.02, 0.0, s) * sstep(L.span + 0.02, L.span, s);
      const yy = y + (yl - y) * k; if (k > 0.5 || yy < y) { y = yy; snow = 0.025 * k; o.ledge = L.i; }
    }
    // the hairpin: a platform at the ledge's end level reaching out over the gap to the next ledge's start
    const N1 = LEDGES[L.i + 1];
    if (N1) { const se = angd(a, L.a1) * L.dir, mid = (L.rc + N1.rc) / 2, half = (N1.rc - L.rc) / 2 + W / 2;
      if (Math.abs(r - mid) < half && se > -W / r && se < 0.6 * W / r) {
        const k = sstep(half, half - 0.004, Math.abs(r - mid)) * sstep(0.6 * W / r, 0.6 * W / r - 0.006 / r, se);
        const yy = y + (L.y1 - y) * k; if (k > 0.5 || yy < y) { y = yy; snow = Math.max(snow, 0.025 * k); o.ledge = L.i; } }
      // a berm of rock round the hairpin's far end: a ball running along the ledge is turned (or knocked back), not thrown off
      const b0 = 0.6 * W / r, bw = 0.012 / r;
      if (Math.abs(r - mid) < half && se >= b0 - 0.006 / r && se < b0 + bw) { const k = sstep(half, half - 0.004, Math.abs(r - mid)) * sstep(b0 - 0.006 / r, b0, se) * sstep(b0 + bw, b0 + bw * 0.5, se); y = Math.max(y, L.y1 + 0.018 * k); } }
  }
  o.rockY = y - snow; o.y = y; o.snow = snow; o.cover = Math.max(snow, 0.03 * sstep(RC + 0.005, RC - 0.01, r)); o.mat = snow > 0.006 ? SNOW : ROCK; // the cap looks snowed over (its powder is thin underfoot)
  o.sink = Math.min(BALL_R * 0.8, snow * 0.25);
  return o;
}
export const fillReady = () => {};
// The way down from here, for bots and checks: a flat unit direction along the road (round the summit's cap to the first ledge's start,
// along a ledge toward its hairpin, across a hairpin onto the next ledge), or straight out where there is no road.
export function roadAhead(x, z) {
  const dx = x - MT.x, dz = z - MT.z, r = Math.hypot(dx, dz) || 1e-6, a = Math.atan2(dx, -dz), o = {}; mountain(x, z, o);
  const pt = (L, s) => { const aa = L.a0 + L.dir * s; return [MT.x + Math.sin(aa) * L.rc, MT.z - Math.cos(aa) * L.rc]; };
  let tx, tz;
  if (o.ledge < 0 && r < RC + 0.01) { [tx, tz] = pt(LEDGES[0], 0.25); }
  else if (o.ledge >= 0) { const L = LEDGES[o.ledge]; let s = ((a - L.a0) * L.dir) % (2 * Math.PI); if (s < 0) s += 2 * Math.PI; if (s > L.span + 0.3) s -= 2 * Math.PI;
    const N1 = LEDGES[L.i + 1], step = 0.06 / L.rc;
    if (s < L.span - step) [tx, tz] = pt(L, s + step); else if (N1) { const close = Math.abs(r - N1.rc) < W / 2; [tx, tz] = close ? pt(N1, 0.06 / N1.rc) : pt(N1, -0.01); } else [tx, tz] = [MT.x + dx / r * (r + 0.1), MT.z + dz / r * (r + 0.1)]; }
  else [tx, tz] = [MT.x + dx / r * (r + 0.1), MT.z + dz / r * (r + 0.1)];
  const ex = tx - x, ez = tz - z, l = Math.hypot(ex, ez) || 1; return [ex / l, ez / l];
}
export const mountainTopY = () => { const o = {}; mountain(MT.x, MT.z, o); return o.y; };
