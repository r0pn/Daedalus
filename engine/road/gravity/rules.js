// The gravity run: a heavy ball in a round wooden channel, like a bobsleigh run. Nothing pushes it: height gives the speed,
// a bend lifts the ball up the channel wall by itself, the player leans it across the channel and brakes. Over the lip = off the track.
// The ball is a point on the channel's inner surface (a tube of radius Rc - r round the channel's axis) with a full 3D velocity:
// gravity, the lean and the brake act on it, the surface takes whatever presses into it, and the maze's rolling rule (5/7 of the
// force along the surface becomes motion, the rest spins the ball) is kept. Where the surface falls away faster than the ball
// can follow, the ball flies and lands again. Every number is in GR. Units: mm, s.
import { STEP } from '../../rules/run.js';
export const GR = {
  g: 9810, roll: 5 / 7,   // the maze's own: gravity, and the share of a push that moves a rolling ball
  r: 9,                   // the ball: heavy, so bigger than the maze's (robert, Dec 29: 'the ball will heavy')
  Rc: 56,                 // radius of the channel's round cross-section
  lip: 80,                // degrees up the wall where the channel ends: nearly a half pipe, as a bobsleigh bend
  lean: 6000,             // the player's sideways push at full lean, mm/s2 (holds the ball about 30 degrees up the wall on a straight, and about 12 degrees lower in a fast bend)
  brake: 2800,            // mm/s2
  crr: 0.014, drag: 3.4e-5, // rolling resistance (share of g) and air (per mm): what a flat stretch costs, and what caps the speed
  ease: 700,              // mm over which a bend's curvature comes in and goes out
  side: 9,                // per second: how fast a swing across the channel dies down (the ball scrubs sideways)
  offTime: 0.8, back: 700, backSpeed: 0.6, // over the lip: seconds lost in the air, how far back the ball is set, and the share of its speed it keeps
  ds: 2,                  // the track is sampled every 2 mm
};
// A track is a list: ['s', length, slope], ['t', degrees, radius, slope] (degrees > 0 turns right), ['gate'].
// slope = drop in mm per 100 mm travelled (negative = a rise). Slopes are blended over a hand's width so nothing kinks.
export function buildTrack(spec) { const ds = GR.ds, K = [], SL = [], gates = [0];
  for (const c of spec) { if (c[0] === 'gate') { gates.push(K.length - 1); continue; }
    const n = c[0] === 's' ? Math.round(c[1] / ds) : Math.round(Math.abs(c[1]) * Math.PI / 180 * c[2] / ds), k = c[0] === 's' ? 0 : Math.sign(c[1]) / c[2], sl = (c[0] === 's' ? c[2] : c[3]) || 0; for (let i = 0; i < n; i++) { K.push(k); SL.push(sl); } }
  K.push(0); SL.push(0);
  // A bend eases in and out (its curvature is blended over GR.ease mm, the total turn stays the same): entered at once, the ball
  // swings up the wall to twice the height the bend needs. Slopes are blended the same way so nothing kinks.
  const blend = (a, mm) => { const W = Math.round(mm / 2 / ds); let o = a; for (let pass = 0; pass < 2; pass++) { const pre = new Float64Array(o.length + 1); for (let i = 0; i < o.length; i++) pre[i + 1] = pre[i] + o[i]; const q = new Array(o.length); for (let i = 0; i < o.length; i++) { const lo = i - W, hi = i + W; let sum = pre[Math.min(o.length, hi + 1)] - pre[Math.max(0, lo)]; if (lo < 0) sum += -lo * o[0]; if (hi > o.length - 1) sum += (hi - o.length + 1) * o[o.length - 1]; q[i] = sum / (2 * W + 1); } o = q; } return o; };
  const k = blend(K, GR.ease), sl = blend(SL, 160); let x = 0, z = 0, th = 0, y = 0;
  const S = k.map((ki, i) => { const hx = Math.sin(th), hz = -Math.cos(th), a = Math.atan(sl[i] / 100), ca = Math.cos(a), sa = Math.sin(a), T = [hx * ca, -sa, hz * ca], N = [-hz, 0, hx], B = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]]; // N: to the right; B = N x T: up out of the channel
    const o = { x, y, z, hx, hz, k: ki, sl: sl[i], T, N, B, ax: x + B[0] * GR.Rc, ay: y + B[1] * GR.Rc, az: z + B[2] * GR.Rc }; const t2 = th + ki * ds; x += (hx + Math.sin(t2)) / 2 * ds; z += (hz - Math.cos(t2)) / 2 * ds; th = t2; y -= sa * ds; return o; });
  let top = -1e9, low = 1e9; for (const q of S) { if (q.y > top) top = q.y; if (q.y < low) low = q.y; }
  return { S, gates, length: (S.length - 1) * ds, drop: top - low, low, top, end: S.length - Math.round(140 / ds) }; }

const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function makeGRun(track) { const run = { gravity: true, track, ball: { r: GR.r, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, q: [0, 0, 0, 1], contact: true, hole: null }, events: [], fx: [], state: 'ready', t: 0, acc: 0, i: 0, gate: 0, splits: [], phi: 0, air: 0, airT: 0, top: 0, offs: 0, hits: 0, brakeT: 0, phiMax: 0, lean: 0, n: 0, gateV: [] }; place(run, 4, 0); return run; }
export function place(run, i, speed) { const s = run.track.S[i], b = run.ball, h = GR.Rc - GR.r; b.p.x = s.ax - s.B[0] * h; b.p.y = s.ay - s.B[1] * h; b.p.z = s.az - s.B[2] * h; b.v.x = s.T[0] * speed; b.v.y = s.T[1] * speed; b.v.z = s.T[2] * speed; run.i = i; run.phi = 0; run.air = 0; b.contact = true; }
export function restartG(run) { run.state = 'ready'; run.t = 0; run.acc = 0; run.gate = 0; run.splits = []; run.top = 0; run.offs = 0; run.brakeT = 0; run.phiMax = 0; run.airT = 0; run.gateV = []; run.fx.length = 0; place(run, 4, 0); }
export function releaseG(run) { if (run.state === 'ready') { run.state = 'play'; run.fx.push({ kind: 'go' }); } }

// lean: -1 (left) .. 1 (right). brake: true or false.
export function gTick(run, lean, brake) { const b = run.ball, S = run.track.S, N = S.length, dt = STEP, G = GR, rho = G.Rc - G.r, lipR = G.lip * Math.PI / 180; run.n++; lean = Math.max(-1, Math.min(1, lean || 0)); run.lean = lean;
  if (run.state === 'ready') return; if (run.state === 'off') { run.offT -= dt; b.v.y -= G.g * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt; if (run.offT <= 0) { place(run, Math.max(4, run.offAt - Math.round(G.back / G.ds)), run.offSp * G.backSpeed); run.state = 'play'; run.fx.push({ kind: 'back' }); } /* back on the track a little before where it left, slower: the clock has kept running */ run.t += dt; return; }
  const near = () => { let bi = run.i, best = 1e18; for (let j = Math.max(0, run.i - 30); j <= Math.min(N - 1, run.i + 60); j++) { const s = S[j], d = (s.ax - b.p.x) ** 2 + (s.ay - b.p.y) ** 2 + (s.az - b.p.z) ** 2; if (d < best) { best = d; bi = j; } } run.i = bi; return S[bi]; };
  let s = near(); const sp = Math.hypot(b.v.x, b.v.y, b.v.z);
  // what acts on the ball
  let ax = 0, ay = -G.g, az = 0;
  if (b.contact) { ax += s.N[0] * G.lean * lean; az += s.N[2] * G.lean * lean;
    if (sp > 1) { const f = ((brake ? G.brake : 0) + G.crr * G.g) / sp + G.drag * sp; ax -= b.v.x * f; ay -= b.v.y * f; az -= b.v.z * f; }
    const rx = b.p.x - s.ax, ry = b.p.y - s.ay, rz = b.p.z - s.az, dx = rx * s.N[0] + ry * s.N[1] + rz * s.N[2], dy = rx * s.B[0] + ry * s.B[1] + rz * s.B[2], ph = Math.atan2(dx, -dy), sn = Math.sin(ph), cs = Math.cos(ph), nx = s.N[0] * sn - s.B[0] * cs, ny = s.N[1] * sn - s.B[1] * cs, nz = s.N[2] * sn - s.B[2] * cs, an = ax * nx + ay * ny + az * nz; // n: from the axis into the wood
    { const tx = s.N[0] * cs + s.B[0] * sn, ty = s.N[1] * cs + s.B[1] * sn, tz = s.N[2] * cs + s.B[2] * sn, vl = b.v.x * tx + b.v.y * ty + b.v.z * tz; ax -= tx * vl * G.side; ay -= ty * vl * G.side; az -= tz * vl * G.side; } // across the channel
    ax = (ax - an * nx) * G.roll; ay = (ay - an * ny) * G.roll; az = (az - an * nz) * G.roll; if (brake) run.brakeT += dt; }
  else if (sp > 1) { const f = G.drag * sp; ax -= b.v.x * f; ay -= b.v.y * f; az -= b.v.z * f; }
  if (run.state === 'won') { ax -= b.v.x * 3; ay -= b.v.y * 3; az -= b.v.z * 3; }
  b.v.x += ax * dt; b.v.y += ay * dt; b.v.z += az * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
  // the channel: keep the ball on its surface while it presses on it; inside the tube it flies; past the lip there is no wood
  s = near(); { const rx = b.p.x - s.ax, ry = b.p.y - s.ay, rz = b.p.z - s.az, dx = rx * s.N[0] + ry * s.N[1] + rz * s.N[2], dy = rx * s.B[0] + ry * s.B[1] + rz * s.B[2], dist = Math.hypot(dx, dy), ph = Math.atan2(dx, -dy); run.phi = ph;
    if (Math.abs(ph) <= lipR) { const sn = Math.sin(ph), cs = Math.cos(ph), nx = s.N[0] * sn - s.B[0] * cs, ny = s.N[1] * sn - s.B[1] * cs, nz = s.N[2] * sn - s.B[2] * cs, vn = b.v.x * nx + b.v.y * ny + b.v.z * nz;
      if (dist >= rho - 0.4 && (dist >= rho || vn > -60)) { b.p.x += nx * (rho - dist); b.p.y += ny * (rho - dist); b.p.z += nz * (rho - dist); if (vn > 0) { if (!b.contact && vn > 250) { run.events.push({ kind: 'hit', speed: vn, x: b.p.x, y: b.p.y, z: b.p.z, nx: -nx, nz: -nz, slide: sp, energy: 0 }); run.fx.push({ kind: 'land', speed: vn, air: run.air }); } b.v.x -= vn * nx; b.v.y -= vn * ny; b.v.z -= vn * nz; } b.contact = true; run.air = 0; }
      else { b.contact = false; run.air += dt; run.airT += dt; }
      if (Math.abs(ph) > run.phiMax && b.contact) run.phiMax = Math.abs(ph); }
    else if (dist >= rho - 0.4) { b.contact = false; if (run.state === 'play') { run.state = 'off'; run.offT = G.offTime; run.offs++; run.offAt = run.i; run.offSp = sp; run.fx.push({ kind: 'off', side: Math.sign(ph) }); } }
    else { b.contact = false; run.air += dt; } }
  { const l = Math.hypot(b.v.x, b.v.z); if (l > 1 && b.contact) { const a = sp * dt / G.r, sn = Math.sin(a / 2); b.q = qm([b.v.z / l * sn, 0, -b.v.x / l * sn, Math.cos(a / 2)], b.q); const m = Math.hypot(b.q[0], b.q[1], b.q[2], b.q[3]) || 1; b.q = b.q.map((v) => v / m); } }
  if (run.state !== 'play') return; run.t += dt; if (sp > run.top) run.top = sp;
  const gs = run.track.gates; while (run.gate + 1 < gs.length && run.i >= gs[run.gate + 1]) { run.gate++; run.gateV[run.gate] = sp; run.splits.push(run.t); run.fx.push({ kind: 'split', i: run.gate - 1, t: run.t }); }
  if (run.i >= run.track.end) { run.state = 'won'; run.splits.push(run.t); run.fx.push({ kind: 'won' }); } }
export function gAdvance(run, dt, lean, brake) { run.events.length = 0; run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; gTick(run, lean, brake); } return run.events; }

// Bots with the player's two inputs. 'none' never touches anything (the novice). The author leans to the inside of each bend
// (the short way round) and brakes only when the wall ahead would carry it past about 70 degrees.
export function makeGBot(track, opt = {}) { const S = track.S, N = S.length, G = GR;
  return { input(run) { if (opt.none) return [0, false]; const sp = Math.hypot(run.ball.v.x, run.ball.v.y, run.ball.v.z), i = run.i, a = S[Math.min(N - 1, i + Math.round(sp * 0.12 / G.ds))];
      let lean = Math.abs(a.k) > 1e-4 ? Math.sign(a.k) * (opt.inside ?? 1) : -run.phi * 2, brake = false; if (opt.noLean) lean = 0; // inside of the bend; on a straight, settle to the middle
      let worst = 0; for (let j = i; j < Math.min(N, i + Math.round(sp * (opt.look || 0.45) / G.ds)); j += 10) worst = Math.max(worst, Math.abs(S[j].k)); const climb = Math.atan(sp * sp * worst / G.g) * 180 / Math.PI; if (!opt.noBrake && (climb > (opt.climb || 72) || Math.abs(run.phi) > 68 * Math.PI / 180)) brake = true;
      return [lean, brake]; } }; }
