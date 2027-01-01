// Routes down the mountain, for the bots: a route is a list of waypoints (bearing from the summit, radius) ending at the lip.
// The hand that rides one tilts fully toward the next waypoint (the carve turns the ball) and digs when faster than its limit.
import { MT, exitPoint, islandR, EXIT, sampleAt, mountain } from './world.js';
import { PIT_TILT as TILT_MAX } from './roll.js';
import { FN } from './funnel.js';
const K = MT.R / 4; // the Dec 31 peak was 4 m round: distances below were set for it

export const wpXY = (w) => [MT.x + Math.sin(w[0]) * w[1], MT.z - Math.cos(w[0]) * w[1]];
// the policy: returns [[lx, lz], dig] and moves the route's cursor on
// The hand leans toward the next waypoint, blended with the fall line read over a metre (a skier follows the gullies and picks a side;
// straight at a waypoint it pushed the ball into every arete): route.mix is how much it holds to the waypoint
const fa = {}, fb = {};
function fallLine(x, z, e = 0.12) { /* the ground the ball rolls on (drifts and fills in it), read over e each way and at half that */
  let gx = 0, gz = 0; for (const f of [1, 0.5]) { mountain(x + e * f, z, fa); mountain(x - e * f, z, fb); gx += (fa.y - fb.y) / f; mountain(x, z + e * f, fa); mountain(x, z - e * f, fb); gz += (fa.y - fb.y) / f; }
  const l = Math.hypot(gx, gz) || 1; return [-gx / l, -gz / l]; }
// The hand, as a player rides: it leans down the fall line (read over a metre) and drifts sideways toward the bearing its route picks for
// the ring it is on (route.segs: a bearing off the lip's, one per 3 m of radius, eased between): a skier picking a side of each crag,
// then the gap, then the lip. Digs past route.vmax. A stalled ball (under 3 cm in half a second) tries 8 tilts on a copy of itself.
export const RING = 3;
export function follow(route, st, tick) {
  let n = 0, fl = [0, 0], px = 0, pz = 0, slow = 0, out = 0, esc = [0, 0];
  return (run) => {
    if (run.stage === 'funnel') { const dx = FN.x - run.p.x, dz = FN.z - run.p.z, l = Math.hypot(dx, dz) || 1; return [[dx / l * 0.6, dz / l * 0.6], run.speed > 2.2]; } // the funnel: lean a little in, let it circle
    if (run.stage !== 'mountain' || !run.landed) { const w = route.fall || [0, 0]; return [w, false]; } // falling: the side of the peak you land on
    if (++slow >= 120) { if (Math.hypot(run.p.x - px, run.p.z - pz) < 0.03 && out <= 0 && tick) { out = 240; esc = escapeDir(run, tick); } slow = 0; px = run.p.x; pz = run.p.z; }
    if (out > 0) { out--; return [esc, false]; }
    if (n++ % 24 === 0) fl = fallLine(run.p.x, run.p.z);
    const bx = run.p.x - MT.x, bz = run.p.z - MT.z, rr = Math.hypot(bx, bz), a = Math.atan2(bx, -bz);
    const f = Math.min(route.segs.length - 1.001, rr / RING), i = Math.floor(f), u = f - i, want = EXIT.a + route.segs[i] * (1 - u) + route.segs[i + 1] * u;
    const off = Math.atan2(Math.sin(a - want), Math.cos(a - want)) * Math.max(rr, 1); /* metres of arc off the bearing it wants */
    const side = Math.max(-1.6, Math.min(1.6, -off / 2.5)), t0x = Math.cos(a), t0z = Math.sin(a), d = t0x * fl[0] + t0z * fl[1];
    let tx = t0x - d * fl[0], tz = t0z - d * fl[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; /* sideways across the fall line only: a traverse that leaned uphill stalled */
    const ax = fl[0] + side * tx, az = fl[1] + side * tz, al = Math.hypot(ax, az) || 1;
    return [[ax / al, az / al], run.speed > route.vmax];
  };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a ride from a landed run (copied), up to max seconds: time, whether it left through the lip, its path and its turns
export function ride(run0, route, tick, max = 300) {
  const run = clone(run0), st = { i: 0 }, pol = follow(route, st, tick), t0 = run.t; const path = []; let n = 0, cx = run.p.x, cz = run.p.z;
  while (run.state !== 'done' && run.t - t0 < max && run.stage !== 'sky') {
    const [l, d] = pol(run); run.want = [l[0] * TILT_MAX, l[1] * TILT_MAX]; run.dig = d; tick(run);
    if (n++ % 60 === 0) path.push([run.p.x, run.p.z]);
    if (n % 4800 === 0 && run.landed) { if (Math.hypot(run.p.x - cx, run.p.z - cz) < 0.6) break; cx = run.p.x; cz = run.p.z; } /* a ride that has not gone 60 cm in 20 s is over */
  }
  const ok = run.stage === 'sky' || run.state === 'done' ? !!run.exitOK : false;
  const [lx, lz] = exitPoint(0); let reach = 0; for (const [x, z] of path) reach = Math.max(reach, 60 - Math.hypot(x - lx, z - lz)); /* 60 less its closest pass by the lip */
  return { t: run.t - t0, ok, left: run.stage === 'sky' || run.state === 'done', path, turns: turns(path), reach }; // reach: how far down it got in the lip's sector (the search breeds from it while nothing finishes)
}
// turns: heading reversals, counting a swing only once it has turned 25 degrees the other way
export function turns(path) {
  let c = 0, dir = 0, acc = 0, ph = null;
  for (let i = 2; i < path.length; i++) {
    const h = Math.atan2(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); if (Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) < 0.01 * K) continue;
    if (ph !== null) { let d = h - ph; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const sg = Math.sign(d);
      if (sg !== 0 && sg !== dir) { acc += Math.abs(d); if (acc > 25 * Math.PI / 180) { if (dir !== 0) c++; dir = sg; acc = 0; } } else if (sg === dir) acc = 0; }
    ph = h;
  }
  return c;
}
// how far apart two paths are: mean distance between points at the same share of the way
export function apart(a, b) { let s = 0; const N = 24; for (let i = 0; i < N; i++) { const pa = a[Math.floor(i / N * (a.length - 1))], pb = b[Math.floor(i / N * (b.length - 1))]; s += Math.hypot(pa[0] - pb[0], pa[1] - pb[1]); } return s / N; }
function clone(r) { const T = r.T; r.T = null; const c = structuredClone(r); r.T = T; c.T = T; return c; }
// a random route: a bearing per ring (a wandering line, tied to the lip's bearing over the last rings), a dig speed, a lean in the fall
const NSEG = 15;
export function randomRoute(rnd) {
  const segs = []; let th = (rnd() - 0.5) * 1.2; /* the face is picked at the top: lower down the aretes allow no traverse */ for (let i = 0; i < NSEG; i++) { th += (rnd() - 0.5) * 1.4; th = Math.max(-1.3, Math.min(1.3, th)); segs.push(+(th * Math.min(1, (NSEG - 1 - i) / 3)).toFixed(3)); }
  const fa = EXIT.a + segs[0] + (rnd() - 0.5) * 0.6, fm = 0.3 + 0.7 * rnd();
  return { segs, vmax: rnd() < 0.3 ? 99 : 0.6 + rnd() * 1.6, fall: [+(Math.sin(fa) * fm).toFixed(3), +(-Math.cos(fa) * fm).toFixed(3)] };
}
export function mutate(route, rnd) {
  const segs = route.segs.slice(), i0 = Math.floor(rnd() * segs.length), len = 1 + Math.floor(rnd() * 4), d = (rnd() - 0.5) * 0.9;
  for (let i = i0; i < Math.min(segs.length - 1, i0 + len); i++) segs[i] = +Math.max(-1.3, Math.min(1.3, segs[i] + d)).toFixed(3);
  const f = route.fall.map((v) => +Math.max(-1, Math.min(1, v + (rnd() < 0.3 ? (rnd() - 0.5) * 0.3 : 0))).toFixed(3));
  return { segs, vmax: Math.max(0.5, route.vmax + (rnd() < 0.3 ? (rnd() - 0.5) * 0.3 : 0)), fall: f };
}
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
export const straightRoute = (vmax = 99) => ({ segs: new Array(NSEG).fill(0), vmax, fall: [Math.sin(EXIT.a), -Math.cos(EXIT.a)] }); // the lip's bearing all the way

// a stalled test bot tries 8 tilts for a second on a copy of the ride and takes the one that ends nearest the lip
export function escapeDir(r, tick, TM = TILT_MAX) { const T0 = r.T; r.T = null; const s0 = structuredClone(r); r.T = T0; const [ex, ez] = exitPoint(0.4 * K); let best = null, bd = 1e9;
  for (let d = 0; d < 8; d++) { const a = d * Math.PI / 4, w = [Math.sin(a), -Math.cos(a)], c = structuredClone(s0); c.T = T0; c.events = [];
    for (let k = 0; k < 240 && c.state !== 'done'; k++) { c.want = [w[0] * TM, w[1] * TM]; c.dig = false; tick(c); }
    const dd = Math.hypot(c.p.x - ex, c.p.z - ez) - (Math.hypot(c.p.x - s0.p.x, c.p.z - s0.p.z) > 0.05 ? 0.2 * K : 0); if (dd < bd) { bd = dd; best = w; } }
  return best; }
