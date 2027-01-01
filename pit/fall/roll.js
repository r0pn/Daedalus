// The ball under the board, at the engine's 240 Hz, never reading the clock or the screen. Stages: fall -> mountain -> sky -> done.
// The board leg before it is the engine's own run (rules/run.js); enterFall() takes the ball over where the engine's abyss shot leaves it.
// Tilt is the engine's: at most TILT_MAX (5 degrees), followed with the engine's lag, and it tilts the whole world as the maze tilts the box.
// On the ground: rolling sphere (5/7 of the pull), the ground's row of the engine material table (roll, rest, ploughing), the finger digs.
// In the air: free fall; in the dark the air holds the ball back (a long, readable fall) and tilt steers it.
// Old tracks (earlier tries) pack the snow: shallower and a little lower, so a groove steers you on the next try.
import { mountain, GROUND, BALL_R, MT, EDGE, throughExit } from './world.js';
import { funnelAt, FN } from './funnel.js';
import { STEP, TILT_MAX } from '@engine/rules/run.js';
export const PIT_TILT = 8 * Math.PI / 180; // robert Jan 1: the tilt tilts the mountain. It may tip it further than the maze's 5 degrees (a big mountain has hollows 5 degrees can't climb out of)
import { G as G_MM } from '@engine/core/materials.js';

export { STEP };
export const G = G_MM / 1000;              // the engine works in mm, under the board we work in metres
const TILT_LAG = 0.052;
const CARVE = 2.5;                           // how much harder the hand turns a ball held in its groove than it pushes a free one
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };                    // the engine's (rules/run.js TILT_LAG, not exported there): the world follows the hand this late
const TC = 0.0105; // old tracks: a sparse grid of 10.5 mm cells (the mountain is 80 m across: only where balls went is kept)
export function makeTracks() {
  const old = new Map(), cur = new Map(), K = (i, j) => (i + 60000) * 131072 + (j + 60000);
  const at = (A, x, z) => { if (!A.size) return 0; const fx = (x - MT.x) / TC - 0.5, fz = (z - MT.z) / TC - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const g = (a, b) => A.get(K(a, b)) || 0; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  const stamp = (x, z, amt, rad = 1.2) => { const ci = (x - MT.x) / TC, cj = (z - MT.z) / TC;
    for (let j = Math.floor(cj - rad); j <= Math.ceil(cj + rad); j++) for (let i = Math.floor(ci - rad); i <= Math.ceil(ci + rad); i++) {
      const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / rad; if (d >= 1) continue; const k = K(i, j), w = amt * (1 - d * d); if (w > (cur.get(k) || 0)) cur.set(k, w); } };
  return { old, cur, oldAt: (x, z) => at(old, x, z), stamp, CELL: TC, keep() { for (const [k, w] of cur) if (w > (old.get(k) || 0)) old.set(k, w); cur.clear(); }, clear() { old.clear(); cur.clear(); } };
}

const g0 = {}, ga = {}, gb = {}, gc = {}, gd = {};
function feel(run, x, z, o) {
  if (run.stage === 'funnel' || run.stage === 'hole' || (run.stage === 'sky' && run.exitOK)) { funnelAt(x, z, o); o.track = 0; return o; } // below the lip: the funnel
  mountain(x, z, o); const t = run.T ? run.T.oldAt(x, z) : 0; o.track = t;
  if (t > 0 && o.snow > 0) { const pk = Math.min(o.snow * 0.6, 0.012) * Math.min(1, t * 1.4); o.snow -= pk; } // packed: shallower, so faster on the next try. Not lower: with the engine's 5 degrees a groove of even 1.5 mm across the road held the ball
  return o;
}
const E = BALL_R;
function surface(run, x, z) {
  feel(run, x, z, g0); feel(run, x + E, z, ga); feel(run, x - E, z, gb); feel(run, x, z + E, gc); feel(run, x, z - E, gd);
  // the ground's slope across the ball's own footprint (central differences one ball radius each way): the ball is 11 mm across and does not
  // feel 6 mm grain (min-mod slopes, kept from the ledge peak, read every little crease as flat and pinned balls in them)
  const hx = (ga.y - gb.y) / (2 * E), hz = (gc.y - gd.y) / (2 * E), il = 1 / Math.sqrt(1 + hx * hx + hz * hz);
  run.n.x = -hx * il; run.n.y = il; run.n.z = -hz * il; return g0;
}
const restOf = (run, s) => s.y - (s.sink || 0) + BALL_R / Math.max(0.3, run.n.y);

export function makeRun(T) {
  return { T, t: 0, stage: 'wait', state: 'play', p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, n: { x: 0, y: 1, z: 0 },
    onGround: false, air: 0, mat: 0, speed: 0, snow: 0, tilt: [0, 0], want: [0, 0], dig: false, events: [], spin: { x: 0, y: 0, z: 0 }, acc: 0,
    landed: false, exitOK: null, landT: 0, mtT: 0, fnT: 0, fLandT: 0, holeT: 0, edgeT: 0, airs: 0, maxAir: 0, digT: 0, finish: null, fallT: 0 };
}
export function resetRun(run) { Object.assign(run, makeRun(run.T)); }
// The engine's ball has gone down the hole: take it over here. p in metres, v in m/s, t0 the engine run's clock (the board's time counts).
export function enterFall(run, p, v, t0 = 0) {
  run.stage = 'fall'; run.p.x = p.x; run.p.y = p.y; run.p.z = p.z; run.v.x = v.x; run.v.y = v.y; run.v.z = v.z; run.t = t0; run.fallT = t0; run.onGround = false;
  run.events.push({ kind: 'hole' });
}

function wall(run, ox, was, oz, s2) {
  const p = run.p, v = run.v, d = Math.hypot(p.x - ox, p.z - oz), rise = s2.y - (s2.sink || 0) - was;
  // a wall only if the GROUND ahead stands above where the ball's underside WAS (a ball coming down onto the ground is a landing, not a wall).
  // Ground, not the ball's centre: the centre's rest height has R / n.y in it, which jumps at a crease, and that jump read as a wall the ball
  // could never pass (check found balls pinned in place with full tilt).
  if (rise < 0.002 || rise / Math.max(d, 1e-5) < 1.7) return false;
  let nx = -run.n.x, nz = -run.n.z, l = Math.hypot(nx, nz); if (l < 0.2) { nx = ox - p.x; nz = oz - p.z; l = Math.hypot(nx, nz) || 1; }
  nx /= l; nz /= l; p.x = ox; p.z = oz;
  const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= 1.35 * vn * nx; v.z -= 1.35 * vn * nz; run.events.push({ kind: 'wall', impact: -vn }); }
  surface(run, p.x, p.z); return true;
}

export function tick(run) {
  if (run.state === 'done' || run.stage === 'wait') return;
  const p = run.p, v = run.v, n = run.n, dt = STEP;
  // the engine's tilt: clamped to 5 degrees, followed with its lag; the world tilts, so the pull along the ground is g sin(tilt)
  const c = (a) => Math.max(-PIT_TILT, Math.min(PIT_TILT, a || 0)), a = 1 - Math.exp(-STEP / TILT_LAG);
  run.tilt[0] += (c(run.want[0]) - run.tilt[0]) * a; run.tilt[1] += (c(run.want[1]) - run.tilt[1]) * a;
  const LX = G * Math.sin(run.tilt[0]), LZ = G * Math.sin(run.tilt[1]);
  const s = surface(run, p.x, p.z), rest = restOf(run, s), gap = p.y - rest;
  if ((run.stage === 'mountain' || run.stage === 'funnel') && !s.edge && gap < 0.0012 && (run.onGround || gap <= 0)) {
    if (!run.onGround) land(run, s);
    run.onGround = true;
    let vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; }
    const gn = -G * n.y, gx = (-n.x * gn) * 5 / 7, gy = (-G - n.y * gn) * 5 / 7, gz = (-n.z * gn) * 5 / 7; // gravity along the ground
    const Lx = LX * 5 / 7, Lz = LZ * 5 / 7, Ln = Lx * n.x + Lz * n.z, tx = Lx - n.x * Ln, ty = -n.y * Ln, tz = Lz - n.z * Ln; // the hand's tilt along the ground
    // the carve: in powder the ball rides in its own groove, whose walls hold its sideways slip. The fall line's sideways pull is held, and the
    // hand's sideways lean is turned into a turn (the groove is the edge), so you slalom; rock and ice have no groove, the ball just slides.
    const F0 = GROUND[s.mat], sp0 = Math.hypot(v.x, v.y, v.z), grip = (F0.grip || 0) * Math.min(1, (s.snow || 0) / 0.012) * sstep(0.03, 0.12, sp0) * (run.dig ? 0.5 : 1);
    if (grip > 0) { const ux = v.x / sp0, uy = v.y / sp0, uz = v.z / sp0, ga = gx * ux + gy * uy + gz * uz, ta = tx * ux + ty * uy + tz * uz;
      v.x += (gx - grip * (gx - ga * ux) + tx + grip * CARVE * (tx - ta * ux)) * dt; v.y += (gy - grip * (gy - ga * uy) + ty + grip * CARVE * (ty - ta * uy)) * dt; v.z += (gz - grip * (gz - ga * uz) + tz + grip * CARVE * (tz - ta * uz)) * dt; }
    else { v.x += (gx + tx) * dt; v.y += (gy + ty) * dt; v.z += (gz + tz) * dt; }
    // the ground's row (engine material laws): rolling resistance as a share of g, a resting ball stays put until the pull beats rest,
    // ploughing that grows with the square of speed (deeper loose snow ploughs and rolls harder)
    const F = GROUND[s.mat], deep = Math.min(0.08, s.snow || 0); let roll = F.roll + F.deepRoll * Math.min(0.035, deep); /* deeper powder ploughs harder but holds no harder at rest: 5 degrees always gets a ball going */ if (run.dig) roll += F.dig;
    const dragQ = F.dragQ + F.deepDragQ * deep, sp = Math.hypot(v.x, v.y, v.z), rr = roll * G * n.y * dt;
    if (sp <= rr) { const pull = Math.hypot(gx + tx, gz + tz); if (pull < F.rest * G) { v.x = 0; v.y = 0; v.z = 0; } }
    else { const over = Math.max(0, sp - F.vmax), f = (1 - rr / sp) / (1 + dragQ * sp * dt + 6 * over * over / sp * dt); v.x *= f; v.y *= f; v.z *= f; } // past the ground's calm speed it brakes hard (robert Jan 1: too fast)
    run.mat = s.mat; run.snow = s.snow || 0;
    const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
    if (wall(run, ox, s.y - (s.sink || 0), oz, s2)) {}
    else if (s2.edge && run.stage === 'funnel') { run.onGround = false; if (s2.hole) { run.stage = 'hole'; run.holeT = run.t; run.events.push({ kind: 'hole2' }); } else { run.stage = 'out'; run.edgeT = run.t; run.events.push({ kind: 'out' }); } }
    else if (s2.edge) { run.onGround = false; run.exitOK = throughExit(p.x, p.z); run.events.push({ kind: 'edge', ok: run.exitOK }); }
    else if (p.y < rest2 + 0.0012) { p.y = rest2; vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } }
    else { run.onGround = false; }
    if (run.onGround && run.T && run.stage === 'mountain') run.T.stamp(p.x, p.z, run.dig ? 1 : 0.6);
  } else {
    run.onGround = false; run.air += dt;
    const dark = run.stage === 'fall';
    const k = dark ? G / (5.5 * 5.5) : run.stage === 'sky' ? G / 49 : 0.02; // in the dark the air holds the ball back to ~5.5 m/s; off the lip to ~7
    const sp = Math.hypot(v.x, v.y, v.z);
    v.y -= G * dt; v.x -= k * sp * v.x * dt; v.y -= k * sp * v.y * dt; v.z -= k * sp * v.z * dt;
    const al = dark ? 1.8 : 0.6, lx = run.tilt[0] / PIT_TILT, lz = run.tilt[1] / PIT_TILT; v.x += lx * al * dt; v.z += lz * al * dt; // tilt steers the fall: which side of the peak you take is yours
    if (dark) { const dx = p.x - MT.x, dz = p.z - MT.z, r = Math.hypot(dx, dz), lim = 0.3; if (r > lim) { v.x -= dx / r * 4 * dt; v.z -= dz / r * 4 * dt; v.x *= 1 - 2 * dt; v.z *= 1 - 2 * dt; } } // the dark keeps you over the summit's snow cap
    const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (dark && p.y < MT.top + 0.6) run.stage = 'mountain';
    if (run.stage === 'mountain') {
      const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
      if (!s2.edge && !wall(run, ox, oy - BALL_R, oz, s2) && p.y <= rest2) { p.y = rest2; land(run, s2); run.onGround = true; }
      if (s2.edge && p.y < MT.top - MT.H - 0.6) { if (run.exitOK === undefined || run.exitOK === null) run.exitOK = throughExit(p.x, p.z); run.stage = 'sky'; run.edgeT = run.t; run.events.push({ kind: 'sky' }); }
    }
    if (run.stage === 'sky' && run.exitOK) { // through the lip: down onto the funnel (its wood takes the fall)
      const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
      if (!s2.edge && p.y <= rest2) { p.y = rest2; run.stage = 'funnel'; run.fLandT = run.t; run.onGround = true; const vn = v.x * run.n.x + v.y * run.n.y + v.z * run.n.z;
        if (vn < 0) { v.x -= run.n.x * vn; v.y -= run.n.y * vn; v.z -= run.n.z * vn; } v.x *= 0.35; v.y *= 0.35; v.z *= 0.35; run.air = 0; run.events.push({ kind: 'funnel', impact: -vn, x: p.x, z: p.z }); }
      else if (p.y < FN.top - FN.H - 30) { run.state = 'done'; run.finish = run.t; run.events.push({ kind: 'finish', t: run.t }); } }
    else if (run.stage === 'funnel') { const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2); if (s2.edge) { if (s2.hole) { run.stage = 'hole'; run.holeT = run.t; run.events.push({ kind: 'hole2' }); } else { run.stage = 'out'; run.edgeT = run.t; } } else if (p.y <= rest2) { p.y = rest2; land(run, s2); run.onGround = true; } }
    else if (run.stage === 'sky' && run.t - run.edgeT > 1.6) { run.state = 'done'; run.finish = run.t; run.events.push({ kind: 'finish', t: run.t }); }
    if (run.stage === 'hole' && run.t - run.holeT > 1.2) { run.state = 'done'; run.finish = run.t; run.events.push({ kind: 'finish', t: run.t, hole: true }); }
    if (run.stage === 'out' && run.t - run.edgeT > 1.6) { run.state = 'done'; run.finish = run.t; run.exitOK = false; run.events.push({ kind: 'finish', t: run.t, out: true }); }
  }
  if (run.onGround) { run.spin.x = v.z / BALL_R; run.spin.z = -v.x / BALL_R; }
  run.speed = Math.hypot(v.x, v.y, v.z); if (run.dig) run.digT += dt; run.t += dt;
  if (run.stage === 'funnel' && !run.onGround) { run.fAir = (run.fAir || 0) + dt; if (run.fAir > 0.3) v.y -= 22 * dt; } else run.fAir = 0; // studio Jan 1: no long flights in the bowl (air kept under ~0.8 s: after 0.3 s up in the air the wood pulls you back)
  if (run.stage === 'mountain') run.mtT += dt; else if (run.stage === 'funnel') run.fnT += dt;
}

function land(run, s) {
  const v = run.v, n = run.n, vn = v.x * n.x + v.y * n.y + v.z * n.z;
  if (run.stage === 'mountain' && !run.landed) {
    // the catch: deep powder at the summit swallows the fall
    run.landed = true; run.landT = run.t; v.x *= 0.12; v.y *= 0.12; v.z *= 0.12;
    run.events.push({ kind: 'catch', impact: -vn, x: run.p.x, z: run.p.z });
    // (the catch crater is drawn, not felt: a felt crater was a cup that held the next try's ball for good)
  } else { if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } if (s.snow > 0.004 && -vn > 0.15) { const hit = Math.min(1, -vn / 1.2), k = Math.max(0.3, 1 - 18 * s.snow * hit); v.x *= k; v.y *= k; v.z *= k; /* the powder takes the landing: the harder you hit, the deeper you go and the more speed it eats */
      if (run.T) { const h = Math.hypot(v.x, v.z) || 1, L = 0.01 + 0.05 * hit, nS = Math.ceil(L / 0.006); for (let i = 0; i <= nS; i++) { const f = i / nS; run.T.stamp(run.p.x + v.x / h * L * f, run.p.z + v.z / h * L * f, 1, 1.4 + 1.2 * hit * (1 - f)); } } } /* a skid plowed the way it flew: deep where it hit, open downhill, so it is never a cup */ run.events.push({ kind: 'land', air: run.air, impact: -vn }); if (run.air > 0.12) { run.airs++; run.maxAir = Math.max(run.maxAir, run.air); } }
  run.air = 0;
}

export function advance(run, dt, each) { run.events.length = 0; run.acc += Math.max(0, Math.min(dt, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; if (each) each(run); tick(run); } return run.events; } // each: a bot steers every step, as in the search (once a frame it drifted off its route)
export { feel };
