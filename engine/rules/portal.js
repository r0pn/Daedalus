// Portals (Backrooms): a ball that drops into a linked hole runs through a hidden tube under the board and is thrown out of
// the other hole, which is drilled at an angle (hole.bore: the way it points and its lean above the floor).
// The throw grows with how fast the ball came over the hole it fell into: rolling in fast, or dropping into it out of a jump.
//   out speed = sqrt(base^2 + (kick x in speed)^2)
// base is the least throw that carries the ball clear of its own hole's mouth, so a ball that dribbles in is still put back on the
// board. Falling into a throwing hole is a loss (core/board.js). kick is the level's (default 2.6): it is a game rule, not free physics (a plain U-tube
// gives back at most the speed that went in, which at the speeds a tilted board reaches lifts a ball 2 to 3 mm; a wall is 12).
// Two kinds (robert Dec 31: 'the ball should keep its angle it came from when it entered, otherwise it is too easy'):
//   a pair (no dir in the level): works both ways. The ball leaves the other hole heading the way it was rolling when it came over this one,
//     turned by the pair's turn if it has one (+turn one way, -turn back), thrown up at the pair's lean. Its speed in decides how high and far.
//   a pipe (dir given): one way, always thrown the way its bore points (the first Backrooms board); dropping into its throwing end is a loss.
// Pure rules: fixed steps, no clock, no random numbers, so ghosts and replays stay exact.
import { G } from '../core/materials.js';

export const FULL = 760; // mm/s: a pair's full throw
const SINK = 0.14;   // s the ball is seen dropping down the hole it fell into before the tube takes it
const DARK = -60;    // mm: how deep it must be by then (the board's dark has it)
const RUN = 0.10;    // s in the tube for the first...
const PER_MM = 1 / 1500; // ...and per mm between the two holes (a far hole takes a moment longer)
export const REST = 1.5; // s a pair is shut after it throws: both holes are plugged and are floor (hole.lid, the same switch as a lid of ice). Without it a ball thrown at a near wall rolled or fell straight back in, counted as a fresh run-up, and two facing walls threw it back and forth for ever (Mac check, Dec 31). It opens again once the time is up and the ball is clear of both holes.

export function throwSpeed(hole, R, vIn, kick) { // hole: the one that throws; kick: the one the ball fell into
  const a = hole.bore ? hole.bore.lean : hole.lean, base = Math.sqrt((hole.r + R) * G / Math.sin(2 * a)) * 1.05;
  return Math.min(hole.bore ? 1100 : FULL, Math.hypot(base, (kick || 0) * vIn)); /* a pair has a full throw: past it, more speed in gives no more out, so the longest jump is one known length */
}

// the ball has just dropped below the floor in hole h (the run's 'fell' event): the tube takes it
export function enter(b, h, out) {
  const to = h.link, vIn = b.vIn || Math.hypot(b.v.x, b.v.z), vOut = throwSpeed(to, b.r, vIn, h.kick);
  const hd = to.bore ? Math.atan2(to.bore.uz, to.bore.ux) : (b.hIn === undefined ? Math.atan2(b.v.z, b.v.x) : b.hIn) + (h.turn || 0);
  b.tube = { ph: 'sink', t: 0, from: h, to, vIn, vOut, hd, T: RUN + Math.hypot(to.x - h.x, to.z - h.z) * PER_MM };
  out.push({ kind: 'drop', hole: h, speed: vIn });
}

// one fixed step of a ball in a portal. Returns true while the tube moves the ball (the ball's own physics then waits).
export function stepTube(b, board, dt, out) {
  const T = b.tube; if (!T) { const S = b.shut; if (S && (S.t -= dt) <= 0 && (S.t <= -REST || S.holes.every((h) => Math.hypot(b.p.x - h.x, b.p.z - h.z) > h.r + b.r))) /* a plug waits for the ball to be clear, but only as long again: a ball left standing on it (in a pen that is all hole) goes down with it */ { for (const h of S.holes) h.lid = 0; b.shut = null; out.push({ kind: 'open', hole: S.holes[0] }); } return false; } T.t += dt;
  if (T.ph === 'sink') { if (T.t < SINK && b.p.y > DARK) return false; T.ph = 'run'; T.t = 0; b.p.y = -190; /* out of sight down the hole it fell in */ b.v.x = b.v.y = b.v.z = 0; return true; }
  const kept = !T.to.bore, lean = kept ? T.to.lean : T.to.bore.lean, ux = Math.cos(T.hd), uz = Math.sin(T.hd), lx = ux * Math.cos(lean), ly = Math.sin(lean), lz = uz * Math.cos(lean);
  const ax = kept ? 0 : lx, ay = kept ? 1 : ly, az = kept ? 0 : lz; /* a pair's holes are drilled straight: the ball comes straight up the sleeve and takes its heading at the mouth; a pipe's bore is slanted the way it throws */
  const L = (board.floorT + 2.2 * b.r) / ay; // the length of bore it is seen coming up
  if (T.ph === 'run') { if (T.t < T.T) return true; T.ph = 'rise'; T.t = 0; out.push({ kind: 'rush', hole: T.to, speed: T.vOut }); }
  // up the slanted bore at the throw speed, to the mouth
  const s = Math.min(L, T.t * T.vOut), k = s - L, ex = T.to.x, ey = b.r + 0.05, ez = T.to.z;
  b.p.x = ex + ax * k; b.p.y = ey + ay * k; b.p.z = ez + az * k; b.v.x = ax * T.vOut; b.v.y = ay * T.vOut; b.v.z = az * T.vOut;
  { const sp = T.vOut * dt / b.r, h = Math.sin(sp / 2); b.q = qturn(b.q, [uz * h, 0, -ux * h, Math.cos(sp / 2)]); }
  if (s < L) return true;
  b.v.x = lx * T.vOut; b.v.y = ly * T.vOut; b.v.z = lz * T.vOut;
  b.tube = null; b.hole = null; b.over = T.to; b.air = true; b.flew = true; b.contact = false; if (kept) { T.to.lid = T.from.lid = 1; b.shut = { t: REST, holes: [T.to, T.from] }; }
  out.push({ kind: 'launch', hole: T.to, speed: T.vOut, vIn: T.vIn, hd: T.hd }); return false;
}

function qturn(q, r) {
  const [ax, ay, az, aw] = r, [bx, by, bz, bw] = q;
  const o = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
  const n = Math.hypot(o[0], o[1], o[2], o[3]) || 1; return [o[0] / n, o[1] / n, o[2] / n, o[3] / n];
}
