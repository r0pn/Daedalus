// The flow core of the level generator: the fastest clean line through a board, the speed along it, and bots that
// roll it on the engine's own run (rules/run.js). Reads core/ and rules/, writes nothing. Design: README.md here.
//   racingLine(board)    relaxes the engine's road toward a quick line, never closer than a margin to walls and rims
//   minTime(board, p)    nudges it wherever the planned run gets quicker
//   profile(g)           speed the ball can carry at every point (corner grip, then launch and braking limits)
//   drive(level, g, pr)  rolls it: feed-forward tilt plus corrections; counts every wall touch and rim contact
//   author(level)        the quickest run that touches nothing, robust to a small start and tilt error
//   cleanPace(level, k)  the pace at which a simulated expert / regular / casual hand runs clean half the time
import { G, mat } from '../core/materials.js';
import { makeBoard, SHAPE } from '../core/board.js';
import { makeRun, start, tick, STEP, TILT_MAX } from '../rules/run.js';
import { route } from '../rules/route.js'; import { WAX, TURBO } from '../core/ball.js';
// The generator's screen. The engine fits the box to the player's screen: positions stretch along z with it while holes, rings and walls keep their size
// (core/board.js). Since Dec 30 the board has one shape on every screen, 65 x 104 mm (SHAPE 1.6), and everything here is designed and proven on it.
// (Before that the shape followed the screen: run 1 was designed at the box's own shape and reached robert's Safari 26% shorter, rings over holes.)
export const BOXH = 141.3, BOXW = 65, squeeze = () => BOXW * SHAPE / BOXH; /* the board has one shape on every screen (core/board.js SHAPE, robert Dec 30): stored z is shown squeezed by this much */
export { makeBoard };
export const A = (5 / 7) * G, AMAX = A * Math.sin(TILT_MAX), LAG = 0.052;

// free room for a ball centred here: [ball's edge to the nearest wall, centre to the nearest hazard rim]
export function room(B, x, z) { const R = B.ball.r; let dw = 1e9, dh = 1e9;
  for (const w of B.walls) dw = Math.min(dw, Math.hypot(x - Math.max(w.x0, Math.min(w.x1, x)), z - Math.max(w.z0, Math.min(w.z1, z))));
  for (const h of B.holes) if (!h.end) dh = Math.min(dh, Math.hypot(x - h.x, z - h.z) - h.r);
  return [dw - R, dh]; }

export function resample(p, ds) { const out = [p[0]]; let need = ds; // walk the polyline, drop a point every ds
  for (let i = 1; i < p.length; i++) { let a = p[i - 1]; const b = p[i]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (l >= need && l > 0) { const t = need / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; out.push(a); l -= need; need = ds; } need -= l; }
  const e = p[p.length - 1], q = out[out.length - 1]; if (out.length > 1 && Math.hypot(e[0] - q[0], e[1] - q[1]) < ds * 0.3) out[out.length - 1] = e; else out.push(e); return out; }

// opt.margin: mm the ball's edge keeps from walls; opt.hole: mm its centre keeps from hazard rims;
// opt.short 0..1: 0 = widest arcs, 1 = shortest way (the quickest line sits between; author() tries two)
export function racingLine(B, opt = {}) { const S = opt.pull ?? 1, mW = opt.margin ?? 1.5 * S, mH = opt.hole ?? 3 * S, lam = opt.short ?? 0.25, ds = opt.ds ?? 1.5 * S; // S: the board's scale (ball / 11.2 mm); every length follows it
  let p = opt.from || route(B); if (!p) return null;
  const ok = (q) => { const [dw, dh] = room(B, q[0], q[1]); return dw >= mW && dh >= mH; };
  const seg = (a, c) => { const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / (0.5 * S)); for (let k = 1; k < n; k++) if (!ok([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n])) return false; return true; };
  const relax = (p, step) => { p = resample(p, step);
    for (let it = 0; it < (opt.iters ?? 300); it++) {
      for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], c = p[i + 1], a2 = p[i - 2] || a, c2 = p[i + 2] || c;
        const lx = (a[0] + c[0]) / 2 - p[i][0], lz = (a[1] + c[1]) / 2 - p[i][1];
        const bx = (-a2[0] + 4 * a[0] + 4 * c[0] - c2[0]) / 6 - p[i][0], bz = (-a2[1] + 4 * a[1] + 4 * c[1] - c2[1]) / 6 - p[i][1];
        let sx = 0.5 * ((1 - lam) * bx + lam * lx), sz = 0.5 * ((1 - lam) * bz + lam * lz);
        for (let k = 0; k < 3; k++) { const q = [p[i][0] + sx, p[i][1] + sz]; if (ok(q) && seg(a, q) && seg(q, c)) { p[i] = q; break; } sx *= 0.4; sz *= 0.4; } }
      if (it % 25 === 24) p = resample(p, step); }
    return p; };
  const fix = (p) => p.map((q, i) => { if (i === 0 || i === p.length - 1 || ok(q)) return q; for (let r = 0.5 * S; r < 8 * S; r += 0.5 * S) for (let a = 0; a < 6.3; a += 0.4) { const c = [q[0] + r * Math.cos(a), q[1] + r * Math.sin(a)]; if (ok(c)) return c; } return q; });
  p = fix(resample(p, S)); for (const step of [5 * S, 2.5 * S, ds]) p = fix(resample(relax(p, step), S));
  return resample(p, ds); }

function chaikin(c) { const o = [c[0]]; for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(c[c.length - 1]); return o; }
export function minTime(B, p0, opt = {}) { const S = opt.pull ?? 1, mW = (opt.margin ?? 1.5 * S) - 0.3 * S, mH = (opt.hole ?? 3 * S) - 0.3 * S, ds = opt.ds ?? 1.5 * S; if (p0.length > (opt.maxPts ?? 500)) return p0; // long lines skip the polish (it grows with the square of the length)
  const ok = (q, i, n) => { if (i < 3 || i > n - 4) return true; const [dw, dh] = room(B, q[0], q[1]); return dw >= mW && dh >= mH; };
  const build = (c) => resample(chaikin(c), ds), cost = (c) => { const p = build(c); if (!p.every((q, i) => ok(q, i, p.length))) return 1e9; return profile(geom(p), { grip: 0.85, vEnd: opt.vEnd, roll: opt.roll, pull: B.pull }).t; };
  let c = resample(p0, 2.5 * S), best = cost(c); if (best >= 1e9) return p0;
  for (const d of [3 * S, 1.5 * S, 0.8 * S, 0.4 * S]) for (let sweep = 0; sweep < 6; sweep++) { let moved = false;
    for (let i = 1; i < c.length - 1; i++) { const a = c[i - 1], b = c[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, keep = c[i];
      for (const sgn of [1, -1]) { c[i] = [keep[0] + sgn * d * nx, keep[1] + sgn * d * nz]; const t = cost(c); if (t < best - 1e-4) { best = t; moved = true; break; } c[i] = keep; } }
    if (!moved) break; }
  return build(c); }

export function geom(p) { const n = p.length, s = new Float64Array(n), k = new Float64Array(n), tx = new Float64Array(n), tz = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], c = p[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; tx[i] = (c[0] - a[0]) / l; tz[i] = (c[1] - a[1]) / l; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), c = Math.min(n - 1, i + 2); let d = Math.atan2(tz[c], tx[c]) - Math.atan2(tz[a], tx[a]); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; k[i] = d / ((s[c] - s[a]) || 1); }
  return { p, s, k, tx, tz, len: s[n - 1] }; }

// opt.grip: share of the pull the plan uses (the rest is for corrections); opt.vEnd: speed cap into the finish hole
export function profile(g, opt = {}) { const n = g.p.length, am = AMAX * (opt.pull ?? 1) * (opt.grip ?? 0.85), v = new Float64Array(n), fr = (opt.roll ?? 0.0015) * G;
  for (let i = 0; i < n; i++) v[i] = Math.min(opt.vMax ?? 900, Math.sqrt(am / Math.max(1e-6, Math.abs(g.k[i]))));
  v[0] = 0; if (opt.vEnd != null) v[n - 1] = Math.min(v[n - 1], opt.vEnd);
  const at = (i) => Math.sqrt(Math.max(0, am * am - (v[i] * v[i] * g.k[i]) ** 2));
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * Math.max(0, at(i - 1) - fr) * (g.s[i] - g.s[i - 1])));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * (at(i + 1) + fr) * (g.s[i + 1] - g.s[i])));
  let t = 0; for (let i = 1; i < n; i++) t += 2 * (g.s[i] - g.s[i - 1]) / Math.max(1, v[i] + v[i - 1]);
  return { v, t }; }

// Roll the line on the engine's run. The hand moves 60 times a second; the run steps 240.
// opt.noise (t) -> [dx, dz] tilt error in radians; opt.lag: seconds the corrections run behind (a hand); opt.offset [x, z] start error
export function drive(level, g, pr, opt = {}) {
  const run = makeRun(level), B = run.board, b = run.ball, n = g.p.length, dt = 4 * STEP, TL = LAG + dt / 2, kp = opt.kp ?? 150, kd = opt.kd ?? 22, fr = mat(level.floor).roll * G, lagN = Math.round((opt.lag ?? 0) / dt), hist = [], P0 = B.pull; let P = P0; // P: the engine's own pull rule (rules/run.js: gravity along the board x ball.r / 5.6). The driver does not scale tilt itself any more (it did until Dec 28, and the pull was then counted twice)
  if (opt.offset) { b.p.x += opt.offset[0]; b.p.z += opt.offset[1]; } start(run);
  let i0 = 0, touches = 0, hard = 0, rim = 0, vTop = 0, cx0 = 0, cz0 = 0, minW = 1e9, minH = 1e9, stuck = 0; const tr = [];
  const idx = (s) => { let i = i0; while (i < n - 1 && g.s[i] < s) i++; return i; };
  // gates: strips against the way, stronger than the hand. Anyone leans full on them from a run-up, and backs off for another go when pushed back
  const gates = []; if (B.pushes.some((t) => t.k > Math.sin(TILT_MAX))) for (let i = 0; i < n; i++) { const T = B.pushAt(g.p[i][0], g.p[i][1]); if (!T || !(T.k > Math.sin(TILT_MAX)) || T.ux * g.tx[i] + T.uz * g.tz[i] > -0.5) continue; const q = gates[gates.length - 1]; if (q && q.T === T) q.s1 = g.s[i]; else gates.push({ T, s0: g.s[i], s1: g.s[i] }); }
  for (const q of gates) q.run = q.s0 - 5 - 1.5 * (q.s1 - q.s0) * (q.T.k / Math.sin(TILT_MAX) - 1); let back = -1;
  while (run.state === 'play' && run.t < (opt.maxT ?? 40)) { const p = b.p, v = b.v;
    let best = 1e9, bi = i0; for (let i = Math.max(0, i0 - 3); i < Math.min(n, i0 + 40); i++) { const d = (p.x - g.p[i][0]) ** 2 + (p.z - g.p[i][1]) ** 2; if (d < best) { best = d; bi = i; } } i0 = Math.max(i0, bi);
    const sp = Math.hypot(v.x, v.z), j = idx(g.s[i0] + sp * TL), j2 = Math.min(n - 1, j + 1);
    const dv = (pr.v[j2] ** 2 - pr.v[j] ** 2) / (2 * ((g.s[j2] - g.s[j]) || 1)), vv = pr.v[j] ** 2 * g.k[j]; // along, sideways
    let ax = dv * g.tx[j] - vv * g.tz[j], az = dv * g.tz[j] + vv * g.tx[j];
    P = P0 * (B.waxed.length && B.waxAt(p.x, p.z) ? WAX : 1); { const T = B.pushes.length ? B.pushAt(p.x, p.z) : null; if (T) { const k = T.k || TURBO; ax -= A * k * P0 * T.ux; az -= A * k * P0 * T.uz; } } /* a hand leans harder on wax and against a strip */
    if (sp > 2) { ax += fr * v.x / sp; az += fr * v.z / sp; }
    // corrections come from what was seen `lag` ago, read forward with the tilts given since (a hand feels its own moves)
    hist.push([p.x, p.z, v.x, v.z, A * P * Math.sin(run.tilt.ax), A * P * Math.sin(run.tilt.az)]); if (hist.length > lagN + 1) hist.shift();
    let [ox, oz, ovx, ovz] = hist[0]; for (let q = 0; q < hist.length - 1; q++) { ovx += hist[q][4] * dt; ovz += hist[q][5] * dt; ox += ovx * dt; oz += ovz * dt; }
    const ex = g.p[i0][0] - ox, ez = g.p[i0][1] - oz, lat = -ex * g.tz[i0] + ez * g.tx[i0]; // offset across the line only
    ax += kp * lat * -g.tz[i0] + kd * (pr.v[i0] * g.tx[i0] - ovx); az += kp * lat * g.tx[i0] + kd * (pr.v[i0] * g.tz[i0] - ovz);
    if (gates.length) { const s0 = g.s[i0], q = gates.find((o) => s0 >= o.run && s0 <= o.s1), al = v.x * g.tx[i0] + v.z * g.tz[i0]; if (q && back < 0 && s0 >= q.s0 - 1 && al < 0) back = Math.max(0, g.s.findIndex((x) => x >= q.run));
      if (back >= 0) { const dx = g.p[back][0] - p.x, dz = g.p[back][1] - p.z; ax = 12 * dx - 6 * v.x; az = 12 * dz - 6 * v.z; if (Math.hypot(dx, dz) < 3 && sp < 30) { i0 = back; back = -1; } }
      else if (q) { const m = A * P0 * Math.sin(TILT_MAX) - (ax * g.tx[i0] + az * g.tz[i0]); ax += m * g.tx[i0]; az += m * g.tz[i0]; } }
    const TM = TILT_MAX, cl = (a) => Math.max(-TM, Math.min(TM, a));
    const cx = cl(Math.asin(Math.max(-1, Math.min(1, ax / (A * P))))), cz = cl(Math.asin(Math.max(-1, Math.min(1, az / (A * P)))));
    let ux = cx + (cx - cx0) * (LAG / dt) * 0.8, uz = cz + (cz - cz0) * (LAG / dt) * 0.8; cx0 = cx; cz0 = cz; // lead: the board follows the hand late
    if (opt.noise) { const [nx, nz] = opt.noise(run.t); ux += nx; uz += nz; } // a hand's tilt error is the same in degrees whatever the ball
    stuck = sp < 5 && run.t > 0.3 ? stuck + dt : Math.max(0, stuck - 2 * dt); if (stuck > 0.4) { const lean = Math.min(TM, (stuck - 0.4) * 2 * Math.PI / 180 * 3); ux += lean * g.tx[i0]; uz += lean * g.tz[i0]; } /* a ball that will not move: any hand leans harder along the way it wants to go, 6 degrees more each second (mud that holds a stopped ball, Dec 30) */
    ux = cl(ux); uz = cl(uz); vTop = Math.max(vTop, sp);
    for (let k = 0; k < 4 && run.state === 'play'; k++) { run.events.length = 0; tick(run, ux, uz);
      for (const e of run.events) { if (e.kind === 'hit') { touches++; if (e.speed > 140) hard++; } else if (e.kind === 'rim' && !e.hole.end) rim += STEP; } }
    if (opt.trace || opt.rooms) { const [dw, dh] = room(B, p.x, p.z); minW = Math.min(minW, dw); minH = Math.min(minH, dh); if (opt.trace) tr.push([p.x, p.z, sp]); }
  }
  return { out: run.state === 'play' ? 'stall' : run.state, t: run.t, touches, hard, rim, vTop, minW, minH, clean: run.state === 'won' && rim === 0 && (opt.soft ? touches <= opt.soft && hard === 0 : touches === 0), /* opt.soft: on soft or iced ground a few gentle wall touches are part of the play (run 3) */ trace: tr, fell: b.hole ? B.holes.indexOf(b.hole) : -1 }; }

// The author run: line shapes x grip levels, the quickest clean one that stays clean 1 mm off and with a small steady tilt error.
export function author(level, opt = {}) { const S = opt.pull ?? 1, B = makeBoard(level), roll = mat(level.floor).roll, vEnd = opt.vEnd ?? 250 * S; let best = null; const tries = [];
  for (const hole of opt.holes ?? [3 * S, 2 * S]) for (const short of opt.shorts ?? [0.1, 0.5]) { let p = racingLine(B, { ...opt, hole, short }); if (!p) return { out: 'no road', tries }; p = minTime(B, p, { ...opt, hole, vEnd, roll }); const g = geom(p);
    for (const grip of opt.grips ?? [1.15, 1.05, 0.95, 0.85, 0.75, 0.6, 0.45]) { const pr = profile(g, { grip, vEnd, roll, pull: B.pull }), r = drive(level, g, pr, { rooms: true, pull: S, maxT: opt.maxT, soft: opt.soft });
      tries.push({ short, grip, t: r.t, out: r.out, touches: r.touches, rim: r.rim }); if (!r.clean) continue; if (best && r.t >= best.t) break; const e = 0.06 * Math.PI / 180;
      const rob = [[e, 0], [-e, 0], [0, e], [0, -e]].every(([a, c]) => drive(level, g, pr, { noise: () => [a, c], pull: S, maxT: opt.maxT, soft: opt.soft }).clean) && drive(level, g, pr, { offset: [0.7 * S, 0.7 * S], pull: S, maxT: opt.maxT, soft: opt.soft }).clean && drive(level, g, pr, { offset: [-0.7 * S, -0.7 * S], pull: S, maxT: opt.maxT, soft: opt.soft }).clean;
      if (rob) { best = { ...r, short, grip, g, pr }; break; } } }
  return best ? { ...best, tries } : { out: 'none', tries }; }

// A hand, not a robot: the same driver with a person's tilt error and delay (first guesses, to tune on real phone runs).
export const HANDS = { expert: { aim: 0.20, period: 0.11, tremor: 0.08, lag: 0.2, kp: 25, kd: 8 }, regular: { aim: 0.32, period: 0.17, tremor: 0.14, lag: 0.28, kp: 12, kd: 6 }, casual: { aim: 0.45, period: 0.24, tremor: 0.20, lag: 0.38, kp: 7, kd: 4.5 } };
export function handNoise(kind, seed) { const K = HANDS[kind], D = Math.PI / 180; let s = (seed * 2654435761 >>> 0) || 1; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, ga = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.2832 * r());
  let next = 0, a = [0, 0], tx = 0, tz = 0; const k = Math.exp(-(1 / 60) / 0.3), q = Math.sqrt(1 - k * k);
  return (t) => { if (t >= next) { next = t + K.period * (0.7 + 0.6 * r()); a = [K.aim * D * ga(), K.aim * D * ga()]; } tx = tx * k + K.tremor * D * q * ga(); tz = tz * k + K.tremor * D * q * ga(); return [a[0] + tx, a[1] + tz]; }; }
// The quickest pace at which this kind of hand runs clean at least `share` of the time (null: never). opt.finish 'any' counts
// every finished run, touched or not (the bronze question).
export function cleanPace(level, kind, opt = {}) { const S = opt.pull ?? 1, B = makeBoard(level), roll = mat(level.floor).roll, n = opt.n ?? 12, share = opt.share ?? 0.5, vEnd = 250 * S, H = HANDS[kind]; let best = null;
  for (const margin of opt.margins ?? [1.5 * S, 3 * S]) { let p = racingLine(B, { margin, short: opt.short ?? 0.25, pull: S, from: opt.from }); if (!p) continue; p = minTime(B, p, { margin, vEnd, roll, pull: S }); const g = geom(p);
    for (const grip of [0.85, 0.7, 0.55, 0.42, 0.32, 0.24, 0.18, 0.12]) { const pr = profile(g, { grip, vEnd, roll, pull: B.pull }), ts = []; if (best && pr.t > best.t * 1.1) break;
      for (let k = 1; k <= n; k++) { const r = drive(level, g, pr, { noise: handNoise(kind, k * 7 + grip * 100), lag: H.lag, kp: H.kp, kd: H.kd, pull: S, maxT: opt.maxT }); if (opt.finish === 'any' ? r.out === 'won' : r.clean) ts.push(r.t); }
      if (ts.length >= share * n) { ts.sort((a, b) => a - b); const t = ts[ts.length >> 1]; if (!best || t < best.t) best = { t, grip, margin, rate: ts.length / n }; break; } } }
  return best; }
