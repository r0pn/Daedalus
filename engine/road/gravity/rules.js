// The gravity run, second shape (robert, Dec 29, after the round gutter: 'too narrow, turns could have wider higher walls to
// slide on', 'the ball turn on its own', and a Trackmania clip of a wide flat road whose edge curls up into a tall wall).
// The track is a wide FLAT floor; each edge curls up in a quarter pipe: a low kerb on straights and on the inside of bends,
// a tall wall (past vertical) on the outside of bends. Nothing pushes the ball: height gives the speed. On the flat floor the
// ball goes where the player leans it; in a bend it runs out to the wall and rides up it by itself, as high as its speed asks.
// Over the top of a kerb or a wall = off the track. The ball is a point on that surface with a full 3D velocity: gravity, the
// lean and the brake act on it, the surface takes what presses into it, and the maze's rolling rule (5/7 of a push along the
// surface becomes motion) is kept. Where the floor falls away faster than the ball can follow, it flies. Units: mm, s.
import { STEP } from '../../rules/run.js';
export const GR = {
  g: 9810, roll: 5 / 7,   // the maze's own: gravity, and the share of a push that moves a rolling ball
  r: 11,                  // the ball: heavy, so bigger than the maze's
  W: 100,                 // half the width of the flat floor (the floor is 11 balls wide)
  Rw: 110,                // radius of the quarter pipe at each edge
  kerb: 80, wall: 120,    // degrees up the quarter pipe where the wood ends: on straights and insides, and on the outside of bends
  // The shapes a side can take. [degrees the curl goes up, its radius, length of straight board that carries on from the curl's top].
  // 'auto' (the default) = kerb, or wall on the outside of a bend. A track may ask for a shape on a stretch: ['sides', left, right].
  SIDES: { kerb: [80, 110, 0], wall: [120, 110, 0], tall: [118, 185, 0], flat: [90, 15, 55], none: [3, 110, 0] }, // tall: a half pipe wall 270 high; flat: a plain upright board, no curl: the ball knocks on it and cannot ride it
  wallK: 1 / 1800,        // a bend at least this tight gets the full wall on its outside
  lean: 5200,             // the player's push across the track at full lean, mm/s2
  brake: 3200,            // mm/s2
  crr: 0.012, drag: 1.7e-5, // rolling resistance (share of g) and air (per mm)
  ease: 700,              // mm over which a bend's curvature comes in and goes out
  side: 4.5,              // per second: how fast motion across the track dies down (the ball scrubs sideways)
  launch: 1500,           // mm/s the ball is sent off with
  boardScrub: 1.5,        // per second: what rubbing along a flat board costs in speed (a curl carries the ball, a board drags on it)
  offTime: 0.8, back: 700, backSpeed: 0.6, // over the edge: seconds lost, how far back the ball is set, the share of its speed it keeps
  ds: 2,                  // the track is sampled every 2 mm
};
// A track is a list: ['s', length, slope], ['t', degrees, radius, slope] (degrees > 0 turns right), ['gate'].
// Trial of Dec 30 (robert: 'all levels can be won by not tilting'): ['edges', degrees] = from here every side that is not asked for by name
// curls up only to that angle (null = the old kerb and wall); ['set', { respawn: 'gate', offTime: 1.5 }] = a fall puts the ball back at the last gate.
// slope = drop in mm per 100 mm travelled (negative = a rise). Slopes are blended over a hand's width so nothing kinks.
export function buildTrack(spec) { const ds = GR.ds, K = [], SL = [], gates = [0], gmin = [0];
  const SdL = [], SdR = [], Ed = [], LR = [], SH = [], GP = [], opt = {}; let sdL = null, sdR = null, ed = null;
  for (const c of spec) { if (c[0] === 'gate') { gates.push(K.length - 1); gmin[gates.length - 1] = c[1] || 0; continue; } /* ['gate', speed]: a fall never returns slower than that here (a jump or a loop ahead needs it) */ if (c[0] === 'edges') { ed = c[1] > 0 ? c[1] : null; continue; } if (c[0] === 'set') { Object.assign(opt, c[1]); continue; } if (c[0] === 'sides') { sdL = GR.SIDES[c[1]] ? c[1] : null; sdR = GR.SIDES[c[2]] ? c[2] : null; continue; }
    // ['loop', radius, shift, slope]: a vertical loop, wound teardrop-wise (no bend where it starts and ends, tightest at the top) and moved sideways by shift so it clears itself.
    // ['gap', length, slope]: no wood at all for that length: the ball flies. Dec 30, robert: 'ok to jump, bridge, looping'.
    if (c[0] === 'loop') { const n = Math.round(2 * Math.PI * c[1] / ds); for (let i = 0; i < n; i++) { K.push(0); SL.push(c[3] || 0); SdL.push(sdL); SdR.push(sdR); Ed.push(ed); LR.push(2 * Math.PI / n * (1 - Math.cos(2 * Math.PI * (i + 0.5) / n))); SH.push((c[2] || 0) / n); GP.push(false); } continue; }
    const flat = c[0] === 's' || c[0] === 'gap', n = flat ? Math.round(c[1] / ds) : Math.round(Math.abs(c[1]) * Math.PI / 180 * c[2] / ds), k = flat ? 0 : Math.sign(c[1]) / c[2], sl = (flat ? c[2] : c[3]) || 0; for (let i = 0; i < n; i++) { K.push(k); SL.push(sl); SdL.push(sdL); SdR.push(sdR); Ed.push(ed); LR.push(0); SH.push(0); GP.push(c[0] === 'gap'); } }
  K.push(0); SL.push(0); SdL.push(sdL); SdR.push(sdR); Ed.push(ed); LR.push(0); SH.push(0); GP.push(false);
  const blend = (a, mm) => { const W = Math.round(mm / 2 / ds); let o = a; for (let pass = 0; pass < 2; pass++) { const pre = new Float64Array(o.length + 1); for (let i = 0; i < o.length; i++) pre[i + 1] = pre[i] + o[i]; const q = new Array(o.length); for (let i = 0; i < o.length; i++) { const lo = i - W, hi = i + W; let sum = pre[Math.min(o.length, hi + 1)] - pre[Math.max(0, lo)]; if (lo < 0) sum += -lo * o[0]; if (hi > o.length - 1) sum += (hi - o.length + 1) * o[o.length - 1]; q[i] = sum / (2 * W + 1); } o = q; } return o; };
  const k = blend(K, GR.ease), sl = blend(SL, 200); let x = 0, z = 0, th = 0, y = 0, la = 0;
  // the walls: tall on the outside of a bend (the left edge of a right bend), from a little before it to a little after, low elsewhere
  const D = Math.round(450 / ds), kd = Math.PI / 180, need = (sg, asked) => { const lip = new Array(k.length).fill(0), rad = new Array(k.length), brd = new Array(k.length); let j0 = 0; const dq = []; for (let i = 0; i < k.length; i++) { const hi = Math.min(k.length - 1, i + D); while (j0 <= hi) { const v = Math.max(0, sg * k[j0]); while (dq.length && dq[dq.length - 1][1] <= v) dq.pop(); dq.push([j0, v]); j0++; } while (dq[0][0] < i - D) dq.shift(); const u = Math.min(1, dq[0][1] / GR.wallK), A = asked[i] ? GR.SIDES[asked[i]] : null; lip[i] = A ? A[0] : Ed[i] ? Ed[i] : GR.kerb + (GR.wall - GR.kerb) * u * u * (3 - 2 * u); rad[i] = A ? A[1] : GR.Rw; brd[i] = A ? A[2] : 0; } return [blend(lip, 500), blend(rad, 500), blend(brd, 500)]; }, WL = need(1, SdL), WR = need(-1, SdR);
  const S = k.map((ki, i) => { la += LR[i]; const hx = Math.sin(th), hz = -Math.cos(th), a = Math.atan(sl[i] / 100) - la, ca = Math.cos(a), sa = Math.sin(a), T = [hx * ca, -sa, hz * ca], N = [-hz, 0, hx], B = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]]; // N: to the right; B = N x T: up off the floor
    const o = { x, y, z, hx, hz, k: ki, sl: sl[i], T, N, B, wl: WL[0][i] * kd, wr: WR[0][i] * kd, rl: WL[1][i], rr: WR[1][i], bl: WL[2][i], br: WR[2][i], gap: GP[i], loop: LR[i] > 0 }; const t2 = th + ki * ds; if (LR[i] > 0) { x += hx * ca * ds + N[0] * SH[i]; z += hz * ca * ds + N[2] * SH[i]; } else { x += (hx + Math.sin(t2)) / 2 * ds; z += (hz - Math.cos(t2)) / 2 * ds; } th = t2; y -= sa * ds; return o; });
  let top = -1e9, low = 1e9; for (const q of S) { if (q.y > top) top = q.y; if (q.y < low) low = q.y; }
  return { S, gates, gmin, opt, length: (S.length - 1) * ds, drop: top - low, low, top, end: S.length - Math.round(140 / ds) }; }
// Where a ball centre at (u across, v up) stands against the surface of the cross-section at sample s: e = how far it is into
// the wood (>= 0 touches), (nu, nv) = the direction into the wood, ph = signed angle of the surface there (0 on the floor), past = beyond the wood's top edge.
// A side is a curl (radius R, up to angle lip) and then a straight board of length b that carries on from the curl's top.
export function sect(s, u, v) { const G = GR; if (Math.abs(u) <= G.W) return { e: G.r - v, nu: 0, nv: -1, ph: 0, past: false };
  const sg = Math.sign(u), R = sg > 0 ? s.rr : s.rl, lip = sg > 0 ? s.wr : s.wl, b = sg > 0 ? s.br : s.bl, du = Math.abs(u) - G.W, dv = v - R, a = Math.atan2(du, -dv);
  const ride = Math.min(1, Math.max(0, (R - 15) / 95)); /* how much of a ride this side is: 1 on a curl, 0 against a flat board (the eye rolls with a ride, not with a knock) */
  if (a <= lip) return { e: Math.hypot(du, dv) - (R - G.r), nu: sg * Math.sin(a), nv: -Math.cos(a), ph: sg * a, past: false, ride };
  const sl = Math.sin(lip), cl = Math.cos(lip), rx = du - R * sl, ry = v - (R - R * cl), along = rx * cl + ry * sl; return { e: rx * sl - ry * cl + G.r, nu: sg * sl, nv: -cl, ph: sg * lip, past: along > b, board: b > 8, ride }; }

const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function makeGRun(track) { const run = { gravity: true, track, ball: { r: GR.r, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, q: [0, 0, 0, 1], contact: true, hole: null }, events: [], fx: [], state: 'ready', t: 0, acc: 0, i: 0, gate: 0, splits: [], phi: 0, air: 0, airT: 0, top: 0, offs: 0, hits: 0, brakeT: 0, phiMax: 0, lean: 0, n: 0, gateV: [], u: 0, h: 0, ul: 0, wallT: 0, boardT: 0, ride: 0, rideMax: 0 }; place(run, 4, 0); return run; }
export function place(run, i, speed, u = 0) { const s = run.track.S[i], b = run.ball, h = GR.r; u = Math.max(-GR.W, Math.min(GR.W, u)); b.p.x = s.x + s.B[0] * h + s.N[0] * u; b.p.y = s.y + s.B[1] * h + s.N[1] * u; b.p.z = s.z + s.B[2] * h + s.N[2] * u; b.v.x = s.T[0] * speed; b.v.y = s.T[1] * speed; b.v.z = s.T[2] * speed; run.i = i; run.phi = 0; run.ride = 0; run.u = u; run.h = h; run.ul = 0; run.air = 0; b.contact = true; }
export function restartG(run) { run.state = 'ready'; run.t = 0; run.acc = 0; run.gate = 0; run.splits = []; run.top = 0; run.offs = 0; run.brakeT = 0; run.phiMax = 0; run.airT = 0; run.wallT = 0; run.boardT = 0; run.rideMax = 0; run.gateV = []; run.again = 0; run.offGate = -1; run.fx.length = 0; place(run, 4, 0); }
export function releaseG(run) { if (run.state === 'ready') { run.state = 'play'; const s = run.track.S[run.i], b = run.ball; b.v.x = s.T[0] * GR.launch; b.v.y = s.T[1] * GR.launch; b.v.z = s.T[2] * GR.launch; run.fx.push({ kind: 'go' }); } } // the ball is sent off at speed: the opening straight is for trying the lean, not for waiting (studio review, Dec 30: 'the first 2 s crawl')

// lean: -1 (left) .. 1 (right). brake: true or false.
export function gTick(run, lean, brake) { const b = run.ball, S = run.track.S, N = S.length, dt = STEP, G = GR; run.n++; lean = Math.max(-1, Math.min(1, lean || 0)); run.lean = lean;
  if (run.state === 'ready') return; if (run.state === 'off') { const O = run.track.opt || {}; run.offT -= dt; b.v.y -= G.g * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt; if (run.offT <= 0) { if (O.respawn === 'gate') place(run, Math.max(4, run.track.gates[run.gate]), Math.max(run.track.gmin[run.gate] || G.launch, (run.gateV[run.gate] || 0) * (O.keep ?? 0.85) * Math.pow(O.calm ?? 1, run.again || 0))); else place(run, Math.max(4, run.offAt - Math.round(G.back / G.ds)), run.offSp * G.backSpeed); run.state = 'play'; run.fx.push({ kind: 'back' }); } /* back on the track a little before where it left, slower: the clock has kept running */ run.t += dt; return; }
  const near = () => { let bi = run.i, best = 1e18; for (let j = Math.max(0, run.i - 30); j <= Math.min(N - 1, run.i + 60); j++) { const s = S[j], d = (s.x - b.p.x) ** 2 + (s.y - b.p.y) ** 2 + (s.z - b.p.z) ** 2; if (d < best) { best = d; bi = j; } } run.i = bi; return S[bi]; };
  const at = (s) => { const rx = b.p.x - s.x, ry = b.p.y - s.y, rz = b.p.z - s.z, u = rx * s.N[0] + ry * s.N[1] + rz * s.N[2], v = rx * s.B[0] + ry * s.B[1] + rz * s.B[2], c = sect(s, u, v); c.u = u; c.v = v; c.nx = s.N[0] * c.nu + s.B[0] * c.nv; c.ny = s.N[1] * c.nu + s.B[1] * c.nv; c.nz = s.N[2] * c.nu + s.B[2] * c.nv; return c; };
  let s = near(); const sp = Math.hypot(b.v.x, b.v.y, b.v.z);
  // what acts on the ball
  let ax = 0, ay = -G.g, az = 0;
  if (b.contact) { const c = at(s), cs = Math.cos(c.ph), sn = Math.sin(c.ph), tx = s.N[0] * cs + s.B[0] * sn, ty = s.N[1] * cs + s.B[1] * sn, tz = s.N[2] * cs + s.B[2] * sn, vl = b.v.x * tx + b.v.y * ty + b.v.z * tz; // t: across the track, along the surface
    const push = G.lean * lean * Math.max(0, cs) - vl * G.side; /* the lean is a sideways pull, so it fades as the wall turns upright: it cannot carry a slow ball over a kerb */ ax += tx * push; ay += ty * push; az += tz * push;
    if (sp > 1) { const f = ((brake ? G.brake : 0) + G.crr * G.g) / sp + G.drag * sp + (c.board ? G.boardScrub : 0); if (c.board) run.boardT += dt; ax -= b.v.x * f; ay -= b.v.y * f; az -= b.v.z * f; }
    const an = ax * c.nx + ay * c.ny + az * c.nz; ax = (ax - an * c.nx) * G.roll; ay = (ay - an * c.ny) * G.roll; az = (az - an * c.nz) * G.roll; if (brake) run.brakeT += dt; }
  else if (sp > 1) { const f = G.drag * sp; ax -= b.v.x * f; ay -= b.v.y * f; az -= b.v.z * f; }
  if (run.state === 'won') { ax -= b.v.x * 3; ay -= b.v.y * 3; az -= b.v.z * 3; }
  b.v.x += ax * dt; b.v.y += ay * dt; b.v.z += az * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
  // the wood: keep the ball on the surface while it presses on it; above it the ball flies; past the top edge there is none
  s = near(); { const c = at(s); if (s.gap) { c.past = true; c.e = -1e3; } /* over a gap there is no wood */ else if (s.loop && b.v.x * s.T[0] + b.v.y * s.T[1] + b.v.z * s.T[2] < -150) { c.past = true; c.e = -1e3; run.air = 9; } /* too slow for the loop and rolling back: a fall */ else if (!b.contact && c.e > 50 && !c.past) { c.past = true; c.e = -1e3; run.air = 9; } /* came down beside or under the wood (a jump that fell short): that is a fall, not a landing */ run.phi = c.ph; run.ride = c.ph * (c.ride ?? 1); if (Math.abs(run.ride) > run.rideMax) run.rideMax = Math.abs(run.ride); run.u = c.u; run.h = c.v; run.ul = b.v.x * s.N[0] + b.v.y * s.N[1] + b.v.z * s.N[2];
    if (!c.past) { const vn = b.v.x * c.nx + b.v.y * c.ny + b.v.z * c.nz;
      if (c.e >= -0.4 && (c.e >= 0 || (vn > -60 && !s.loop))) { /* in a loop the wood holds the ball only while the ball presses on it: too slow over the top and it drops off */ b.p.x -= c.nx * c.e; b.p.y -= c.ny * c.e; b.p.z -= c.nz * c.e; if (vn > 0) { if (!b.contact && vn > 250) { run.events.push({ kind: 'hit', speed: vn, x: b.p.x, y: b.p.y, z: b.p.z, nx: -c.nx, nz: -c.nz, slide: sp, energy: 0 }); run.fx.push({ kind: 'land', speed: vn, air: run.air }); } b.v.x -= vn * c.nx; b.v.y -= vn * c.ny; b.v.z -= vn * c.nz; } b.contact = true; run.air = 0; if (Math.abs(c.ph) > 0.5) run.wallT += dt; }
      else { b.contact = false; run.air += dt; run.airT += dt; }
      if (Math.abs(c.ph) > run.phiMax && b.contact) run.phiMax = Math.abs(c.ph); }
    else if (c.e >= -0.4 || run.air > 1.5) { b.contact = false; if (run.state === 'play') { run.again = run.offGate === run.gate ? (run.again || 0) + 1 : 0; run.offGate = run.gate; run.state = 'off'; run.offT = (run.track.opt && run.track.opt.offTime) || G.offTime; run.offs++; run.offAt = run.i; run.offSp = sp; run.fx.push({ kind: 'off', side: Math.sign(c.u) }); } }
    else { b.contact = false; run.air += dt; } }
  { const l = Math.hypot(b.v.x, b.v.z); if (l > 1 && b.contact) { const a = sp * dt / G.r, sn = Math.sin(a / 2); b.q = qm([b.v.z / l * sn, 0, -b.v.x / l * sn, Math.cos(a / 2)], b.q); const m = Math.hypot(b.q[0], b.q[1], b.q[2], b.q[3]) || 1; b.q = b.q.map((v) => v / m); } }
  if (run.state !== 'play') return; run.t += dt; if (sp > run.top) run.top = sp;
  const gs = run.track.gates; while (run.gate + 1 < gs.length && run.i >= gs[run.gate + 1]) { run.gate++; run.gateV[run.gate] = sp; run.splits.push(run.t); run.fx.push({ kind: 'split', i: run.gate - 1, t: run.t }); }
  if (run.i >= run.track.end) { run.state = 'won'; run.splits.push(run.t); run.fx.push({ kind: 'won' }); } }
export function gAdvance(run, dt, lean, brake) { run.events.length = 0; run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; gTick(run, lean, brake); } return run.events; }

// Bots with the player's two inputs. 'none' never touches anything. The author keeps to the inside of each bend (the short way
// round, low on the wall), comes back to the middle on a straight, and brakes only when the wall ahead would carry it over the top.
export function makeGBot(track, opt = {}) { opt = { ...((track.opt && track.opt.bot) || {}), ...opt }; /* a track may carry hints for its author */ const S = track.S, N = S.length, G = GR;
  return { input(run) { if (opt.none) return [0, false]; const sp = Math.hypot(run.ball.v.x, run.ball.v.y, run.ball.v.z), i = run.i, a = S[Math.min(N - 1, i + Math.round(sp * (opt.ahead || 0.25) / G.ds))];
      const want = Math.abs(a.k) > 1.2e-4 ? Math.sign(a.k) * (opt.inside ?? 1) * G.W * 0.8 : 0; let lean = Math.max(-1, Math.min(1, (want - run.u) / 40 - run.ul / 500)), brake = false; if (opt.noLean) lean = 0;
      let worst = 0, wj = i; for (let j = i; j < Math.min(N, i + Math.round(sp * (opt.look || 0.5) / G.ds)); j += 10) if (Math.abs(S[j].k) > worst) { worst = Math.abs(S[j].k); wj = j; } const climb = Math.atan(sp * sp * worst / (G.g * G.roll)) * 180 / Math.PI; if (!opt.noBrake && (climb > (opt.climb || (opt.outer ? Math.min(84, (S[wj].k > 0 ? S[wj].wl : S[wj].wr) * 180 / Math.PI - 10) : Math.min(S[i].wl, S[i].wr) < 1.39 ? Math.min(S[i].wl, S[i].wr) * 180 / Math.PI - 10 : 84)) /* opt.outer: judge by the side the bend will throw the ball at, not by the lower of the two */ || Math.abs(run.phi) > 96 * Math.PI / 180)) brake = true;
      return [lean, brake]; } }; }
