// Portals (Backrooms): a ball that drops into a linked hole runs through a hidden tube under the board and is thrown out of
// the other hole, which is drilled at an angle (hole.bore: the way it points and its lean above the floor).
// The throw grows with how fast the ball came over the hole it fell into: rolling in fast, or dropping into it out of a jump.
//   out speed = sqrt(base^2 + (kick x in speed)^2)
// base is the least throw that carries the ball clear of its own hole's mouth, so a ball that dribbles in is still put back on the
// board. Falling into a throwing hole is a loss (core/board.js). kick is the level's (default 2.6): it is a game rule, not free physics (a plain U-tube
// gives back at most the speed that went in, which at the speeds a tilted board reaches lifts a ball 2 to 3 mm; a wall is 12).
// Pure rules: fixed steps, no clock, no random numbers, so ghosts and replays stay exact.
import { G } from '../core/materials.js';

const SINK = 0.14;   // s the ball is seen dropping down the hole it fell into before the tube takes it
const DARK = -60;    // mm: how deep it must be by then (the board's dark has it)
const RUN = 0.10;    // s in the tube for the first...
const PER_MM = 1 / 1500; // ...and per mm between the two holes (a far hole takes a moment longer)

export function throwSpeed(hole, R, vIn, kick) { // hole: the one that throws; kick: the one the ball fell into
  const a = hole.bore.lean, base = Math.sqrt((hole.r + R) * G / Math.sin(2 * a)) * 1.05;
  return Math.min(1100, Math.hypot(base, (kick || 0) * vIn));
}

// the ball has just dropped below the floor in hole h (the run's 'fell' event): the tube takes it
export function enter(b, h, out) {
  const to = h.link, vIn = b.vIn || Math.hypot(b.v.x, b.v.z), vOut = throwSpeed(to, b.r, vIn, h.kick);
  b.tube = { ph: 'sink', t: 0, from: h, to, vIn, vOut, T: RUN + Math.hypot(to.x - h.x, to.z - h.z) * PER_MM };
  out.push({ kind: 'drop', hole: h, speed: vIn });
}

// one fixed step of a ball in a portal. Returns true while the tube moves the ball (the ball's own physics then waits).
export function stepTube(b, board, dt, out) {
  const T = b.tube; if (!T) return false; T.t += dt;
  if (T.ph === 'sink') { if (T.t < SINK && b.p.y > DARK) return false; T.ph = 'run'; T.t = 0; b.p.y = -190; /* out of sight down the hole it fell in */ b.v.x = b.v.y = b.v.z = 0; return true; }
  const { ux, uz, lean } = T.to.bore, ax = ux * Math.cos(lean), ay = Math.sin(lean), az = uz * Math.cos(lean);
  const L = (board.floorT + 2.2 * b.r) / ay; // the length of slanted bore it is seen coming up
  if (T.ph === 'run') { if (T.t < T.T) return true; T.ph = 'rise'; T.t = 0; out.push({ kind: 'rush', hole: T.to, speed: T.vOut }); }
  // up the slanted bore at the throw speed, to the mouth
  const s = Math.min(L, T.t * T.vOut), k = s - L, ex = T.to.x, ey = b.r + 0.05, ez = T.to.z;
  b.p.x = ex + ax * k; b.p.y = ey + ay * k; b.p.z = ez + az * k; b.v.x = ax * T.vOut; b.v.y = ay * T.vOut; b.v.z = az * T.vOut;
  { const sp = T.vOut * dt / b.r, h = Math.sin(sp / 2); b.q = qturn(b.q, [az * h, 0, -ax * h, Math.cos(sp / 2)]); }
  if (s < L) return true;
  b.tube = null; b.hole = null; b.over = T.to; b.air = true; b.contact = false;
  out.push({ kind: 'launch', hole: T.to, speed: T.vOut, vIn: T.vIn }); return false;
}

function qturn(q, r) {
  const [ax, ay, az, aw] = r, [bx, by, bz, bw] = q;
  const o = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
  const n = Math.hypot(o[0], o[1], o[2], o[3]) || 1; return [o[0] / n, o[1] / n, o[2] / n, o[3] / n];
}
