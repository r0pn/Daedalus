// Routes down the mountain, for the bots: a route is a list of waypoints (bearing from the summit, radius) ending at the lip.
// The hand that rides one tilts fully toward the next waypoint (the carve turns the ball) and digs when faster than its limit.
import { MT, exitPoint, islandR, EXIT } from './world.js';
import { TILT_MAX } from '@engine/rules/run.js';

export const wpXY = (w) => [MT.x + Math.sin(w[0]) * w[1], MT.z - Math.cos(w[0]) * w[1]];
// the policy: returns [[lx, lz], dig] and moves the route's cursor on
export function follow(route, st) {
  return (run) => {
    const pts = route.pts;
    while (st.i < pts.length) {
      const [wx, wz] = wpXY(pts[st.i]), d = Math.hypot(wx - run.p.x, wz - run.p.z), rr = Math.hypot(run.p.x - MT.x, run.p.z - MT.z);
      if (d < 0.18 || rr > pts[st.i][1] + 0.05) st.i++; else break; // reached, or already past it on the way down
    }
    const [tx, tz] = st.i < pts.length ? wpXY(pts[st.i]) : exitPoint(0.4);
    const dx = tx - run.p.x, dz = tz - run.p.z, l = Math.hypot(dx, dz) || 1;
    return [[dx / l, dz / l], run.speed > route.vmax];
  };
}
// a ride from a landed run (copied), up to max seconds: time, whether it left through the lip, its path and its turns
export function ride(run0, route, tick, max = 70) {
  const run = clone(run0), st = { i: 0 }, pol = follow(route, st), t0 = run.t; const path = []; let n = 0;
  while (run.state !== 'done' && run.t - t0 < max && run.stage !== 'sky') {
    const [l, d] = pol(run); run.want = [l[0] * TILT_MAX, l[1] * TILT_MAX]; run.dig = d; tick(run);
    if (n++ % 60 === 0) path.push([run.p.x, run.p.z]);
  }
  const ok = run.stage === 'sky' || run.state === 'done' ? !!run.exitOK : false;
  return { t: run.t - t0, ok, left: run.stage === 'sky' || run.state === 'done', path, turns: turns(path) };
}
// turns: heading reversals, counting a swing only once it has turned 25 degrees the other way
export function turns(path) {
  let c = 0, dir = 0, acc = 0, ph = null;
  for (let i = 2; i < path.length; i++) {
    const h = Math.atan2(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); if (Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) < 0.01) continue;
    if (ph !== null) { let d = h - ph; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const sg = Math.sign(d);
      if (sg !== 0 && sg !== dir) { acc += Math.abs(d); if (acc > 25 * Math.PI / 180) { if (dir !== 0) c++; dir = sg; acc = 0; } } else if (sg === dir) acc = 0; }
    ph = h;
  }
  return c;
}
// how far apart two paths are: mean distance between points at the same share of the way
export function apart(a, b) { let s = 0; const N = 24; for (let i = 0; i < N; i++) { const pa = a[Math.floor(i / N * (a.length - 1))], pb = b[Math.floor(i / N * (b.length - 1))]; s += Math.hypot(pa[0] - pb[0], pa[1] - pb[1]); } return s / N; }
function clone(r) { const T = r.T; r.T = null; const c = structuredClone(r); r.T = T; c.T = T; return c; }
// a random route: 0-6 waypoints swinging round the mountain, each further out, then the lip
export function randomRoute(rnd) {
  const K = Math.floor(rnd() * 7), pts = []; let a = EXIT.a + (rnd() - 0.5) * 3.2;
  for (let i = 0; i < K; i++) { const r = MT.R * (0.12 + 0.8 * (i + 0.3 + 0.7 * rnd()) / (K + 0.5)); a += (rnd() - 0.5) * 2.2; a = EXIT.a + Math.max(-2.6, Math.min(2.6, angd(a, EXIT.a))); pts.push([a, Math.min(r, islandR(a) - 0.25)]); }
  return { pts, vmax: rnd() < 0.3 ? 99 : 0.6 + rnd() * 2.2 };
}
export function mutate(route, rnd) {
  const pts = route.pts.map((p) => [p[0] + (rnd() - 0.5) * 0.25, Math.max(0.1, p[1] + (rnd() - 0.5) * 0.2)]);
  if (rnd() < 0.15 && pts.length) pts.splice(Math.floor(rnd() * pts.length), 1);
  if (rnd() < 0.15) { const i = Math.floor(rnd() * (pts.length + 1)), a = EXIT.a + (rnd() - 0.5) * 3, r = MT.R * (0.15 + 0.75 * rnd()); pts.splice(i, 0, [a, Math.min(r, islandR(a) - 0.25)]); pts.sort((p, q) => p[1] - q[1]); }
  return { pts, vmax: Math.max(0.5, route.vmax + (rnd() - 0.5) * 0.4) };
}
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
export const straightRoute = (vmax = 99) => ({ pts: [], vmax });

// a stalled test bot tries 8 tilts for a second on a copy of the ride and takes the one that ends nearest the lip
export function escapeDir(r, tick, TM = TILT_MAX) { const T0 = r.T; r.T = null; const s0 = structuredClone(r); r.T = T0; const [ex, ez] = exitPoint(0.4); let best = null, bd = 1e9;
  for (let d = 0; d < 8; d++) { const a = d * Math.PI / 4, w = [Math.sin(a), -Math.cos(a)], c = structuredClone(s0); c.T = T0; c.events = [];
    for (let k = 0; k < 240 && c.state !== 'done'; k++) { c.want = [w[0] * TM, w[1] * TM]; c.dig = false; tick(c); }
    const dd = Math.hypot(c.p.x - ex, c.p.z - ez) - (Math.hypot(c.p.x - s0.p.x, c.p.z - s0.p.z) > 0.05 ? 0.2 : 0); if (dd < bd) { bd = dd; best = w; } }
  return best; }
