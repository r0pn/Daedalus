// The funnel (robert Jan 1: "build one entonnoir too"; his sketch: a wide crater, winding ridges, rough walls). Below the mountain's lip,
// in daylight: a giant birch bowl whose sides steepen toward a hole at the centre, like a coin funnel, so a ball that comes in sideways
// circles, faster and lower, round and round. Spiral ridges of wood wind down it (curved walls, as on the maze) with breaks in them:
// riding a groove is safe and slow, cutting through a break drops you a turn lower. Its centre hole is the way on.
// Heights are one formula (no tiles): the ball and the mesh read the same funnelAt.
import { MT, EXIT, exitPoint } from './world.js';

export const BIRCH = 4; // GROUND row (world.js)
export const FN = { x: 0, z: 0, top: 0, R: 22, H: 13, rh: 0.32, lip: 0.5 };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }

// where it lies: under the lip, its centre off to one side of the line you leave the mountain on, so you come in across its slope and circle
export function placeFunnel() {
  const [lx, lz] = exitPoint(3), fx = Math.sin(EXIT.a), fz = -Math.cos(EXIT.a), side = 0.62 * FN.R;
  FN.x = lx + fx * 2 - fz * side; FN.z = lz + fz * 2 + fx * side; FN.top = MT.top - MT.H - 34;
}
placeFunnel();

const C = FN.H / (1 / FN.rh - 1 / FN.R); // the coin funnel's 1/r fall, scaled so the hole is H down
const S0 = 0.15; // and a steady 11 degrees on top (Jan 1 Mac: at 6 the ball stopped dead on the outer wall), so the wide outer rings still roll
// o: y (the surface), edge (past the rim or in the hole), hole, mat, snow 0, r, a, ridge (0..1 on a ridge)
export function funnelAt(x, z, o, fine = true) {
  const dx = x - FN.x, dz = z - FN.z, r = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
  o.snow = 0; o.sink = 0; o.mat = BIRCH; o.r = r; o.a = a; o.cover = 0; o.hole = r < FN.rh; o.edge = r > FN.R + 1.5 || o.hole;
  const rr = Math.max(r, FN.rh);
  let y = FN.top - C * (1 / rr - 1 / FN.R) - S0 * (FN.R - Math.min(rr, FN.R));
  y += FN.lip * sstep(FN.R - 1.6, FN.R, r) - 0.6 * sstep(FN.R + 0.3, FN.R + 1.5, r); // a rounded rim that throws you back in, then its outer fall
  // spiral ridges: three arms winding in, a breaking noise along each so some turns have a gap to cut through
  const ph = 3 * a + 14 * Math.log(rr), c = Math.cos(ph), env = sstep(1.2, 2.6, r) * sstep(FN.R - 2.0, FN.R - 10.0, r); /* Jan 1: the ridges grow from nothing over the outer 10 m (the ball three times bigger landed by the rim, slow, in the crook behind a full-height ridge and rocked there for good) */ // a ridge every x1.57 out, each arm ~2 turns
  const brk = sstep(0.2, 0.5, vn(Math.log(rr) * 9, Math.round(ph / (2 * Math.PI)) * 7.3 + 0.5));
  const rh = Math.pow(Math.max(0, c), 8) * env * (1 - brk) * (0.07 + 0.008 * rr); // low enough to ride over with speed, high enough to steer along o.ridge = rh > 0.02 ? 1 : 0; o.rh = rh;
  y += rh;
  // rough: the wood's slow swells, and its grain where the ball can feel it
  y += (0.008 * vn(dx * 0.9 + 3, dz * 0.9) + 0.004 * vn(dx * 3.1, dz * 3.1 - 5)) * sstep(0.8, 2.5, r); // gentle: 25 mm swells held the ball in cups
  if (fine) y += 0.0015 * vn(dx * 40, dz * 40);
  o.y = y; o.rock = y; o.rockY = y; return o;
}
