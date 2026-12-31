// The ball under the board, at the engine's 240 Hz, never reading the clock or the screen. Stages: fall -> mountain -> sky -> done.
// The board leg before it is the engine's own run (rules/run.js); enterFall() takes the ball over where the engine's abyss shot leaves it.
// Tilt is the engine's: at most TILT_MAX (5 degrees), followed with the engine's lag, and it tilts the whole world as the maze tilts the box.
// On the ground: rolling sphere (5/7 of the pull), the ground's row of the engine material table (roll, rest, ploughing), the finger digs.
// In the air: free fall; in the dark the air holds the ball back (a long, readable fall) and tilt steers it.
// Old tracks (earlier tries) pack the snow: shallower and a little lower, so a groove steers you on the next try.
import { mountain, GROUND, BALL_R, MT, EDGE } from './world.js';
import { STEP, TILT_MAX } from '@engine/rules/run.js';
import { G as G_MM } from '@engine/core/materials.js';

export { STEP };
export const G = G_MM / 1000;              // the engine works in mm, under the board we work in metres
const TILT_LAG = 0.052;                    // the engine's (rules/run.js TILT_LAG, not exported there): the world follows the hand this late
const N = 1024, CELL = 2 * EDGE / N;

export function makeTracks() {
  const old = new Float32Array(N * N), cur = new Float32Array(N * N);
  const at = (A, x, z) => { const fx = (x - MT.x + EDGE) / CELL - 0.5, fz = (z - MT.z + EDGE) / CELL - 0.5, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const u = fx - i, v = fz - j, k = j * N + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v; };
  const stamp = (x, z, amt, rad = 1.2) => { const ci = (x - MT.x + EDGE) / CELL, cj = (z - MT.z + EDGE) / CELL;
    for (let j = Math.floor(cj - rad); j <= Math.ceil(cj + rad); j++) for (let i = Math.floor(ci - rad); i <= Math.ceil(ci + rad); i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue; const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / rad; if (d >= 1) continue;
      const k = j * N + i, w = amt * (1 - d * d); if (w > cur[k]) cur[k] = w; } };
  return { old, cur, oldAt: (x, z) => at(old, x, z), stamp, CELL, keep() { for (let k = 0; k < N * N; k++) { if (cur[k] > old[k]) old[k] = cur[k]; cur[k] = 0; } }, clear() { old.fill(0); cur.fill(0); } };
}

const g0 = {}, ga = {}, gb = {}, gc = {}, gd = {};
function feel(run, x, z, o) {
  mountain(x, z, o); const t = run.T ? run.T.oldAt(x, z) : 0; o.track = t;
  if (t > 0 && o.snow > 0) { const pk = Math.min(o.snow * 0.6, 0.012) * Math.min(1, t * 1.4); o.snow -= pk; } // packed: shallower, so faster on the next try. Not lower: with the engine's 5 degrees a groove of even 1.5 mm across the road held the ball
  return o;
}
const E = 0.004;
function surface(run, x, z) {
  feel(run, x, z, g0); feel(run, x + E, z, ga); feel(run, x - E, z, gb); feel(run, x, z + E, gc); feel(run, x, z - E, gd);
  const mm = (a, b) => (Math.abs(a) < Math.abs(b) ? a : b);
  const hx = mm((ga.y - g0.y) / E, (g0.y - gb.y) / E), hz = mm((gc.y - g0.y) / E, (g0.y - gd.y) / E), il = 1 / Math.sqrt(1 + hx * hx + hz * hz);
  run.n.x = -hx * il; run.n.y = il; run.n.z = -hz * il; return g0;
}
const restOf = (run, s) => s.y - (s.sink || 0) + BALL_R / Math.max(0.3, run.n.y);

export function makeRun(T) {
  return { T, t: 0, stage: 'wait', state: 'play', p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, n: { x: 0, y: 1, z: 0 },
    onGround: false, air: 0, mat: 0, speed: 0, snow: 0, tilt: [0, 0], want: [0, 0], dig: false, events: [], spin: { x: 0, y: 0, z: 0 }, acc: 0,
    landed: false, landT: 0, mtT: 0, edgeT: 0, airs: 0, maxAir: 0, digT: 0, finish: null, fallT: 0 };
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
  const c = (a) => Math.max(-TILT_MAX, Math.min(TILT_MAX, a || 0)), a = 1 - Math.exp(-STEP / TILT_LAG);
  run.tilt[0] += (c(run.want[0]) - run.tilt[0]) * a; run.tilt[1] += (c(run.want[1]) - run.tilt[1]) * a;
  const LX = G * Math.sin(run.tilt[0]), LZ = G * Math.sin(run.tilt[1]);
  const s = surface(run, p.x, p.z), rest = restOf(run, s), gap = p.y - rest;
  if (run.stage === 'mountain' && !s.edge && gap < 0.0012 && (run.onGround || gap <= 0)) {
    if (!run.onGround) land(run, s);
    run.onGround = true;
    let vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; }
    const gn = -G * n.y; v.x += (-n.x * gn) * 5 / 7 * dt; v.y += (-G - n.y * gn) * 5 / 7 * dt; v.z += (-n.z * gn) * 5 / 7 * dt;
    const Lx = LX * 5 / 7, Lz = LZ * 5 / 7, Ln = Lx * n.x + Lz * n.z; v.x += (Lx - n.x * Ln) * dt; v.y += (-n.y * Ln) * dt; v.z += (Lz - n.z * Ln) * dt;
    // the ground's row (engine material laws): rolling resistance as a share of g, a resting ball stays put until the pull beats rest,
    // ploughing that grows with the square of speed (deeper loose snow ploughs and rolls harder)
    const F = GROUND[s.mat], deep = Math.min(0.08, s.snow || 0); let roll = F.roll + F.deepRoll * deep; if (run.dig) roll += F.dig;
    const dragQ = F.dragQ + F.deepDragQ * deep, sp = Math.hypot(v.x, v.y, v.z), rr = roll * G * n.y * dt;
    if (sp <= rr) { const pull = Math.hypot(-n.x * gn * 5 / 7 + Lx, -n.z * gn * 5 / 7 + Lz); if (pull < F.rest * G) { v.x = 0; v.y = 0; v.z = 0; } }
    else { const f = (1 - rr / sp) / (1 + dragQ * sp * dt); v.x *= f; v.y *= f; v.z *= f; }
    run.mat = s.mat; run.snow = s.snow || 0;
    const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
    if (wall(run, ox, s.y - (s.sink || 0), oz, s2)) {}
    else if (s2.edge) { run.onGround = false; run.events.push({ kind: 'edge' }); }
    else if (p.y < rest2 + 0.0012) { p.y = rest2; vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } }
    else { run.onGround = false; }
    if (run.onGround && run.T) run.T.stamp(p.x, p.z, run.dig ? 1 : 0.6);
  } else {
    run.onGround = false; run.air += dt;
    const dark = run.stage === 'fall';
    const k = dark ? G / (5.5 * 5.5) : 0.02; // in the dark the air holds the ball back to ~5.5 m/s
    const sp = Math.hypot(v.x, v.y, v.z);
    v.y -= G * dt; v.x -= k * sp * v.x * dt; v.y -= k * sp * v.y * dt; v.z -= k * sp * v.z * dt;
    const al = dark ? 1.8 : 0.6, lx = run.tilt[0] / TILT_MAX, lz = run.tilt[1] / TILT_MAX; v.x += lx * al * dt; v.z += lz * al * dt; // tilt steers the fall: which side of the peak you take is yours
    if (dark) { const dx = p.x - MT.x, dz = p.z - MT.z, r = Math.hypot(dx, dz), lim = 0.08; if (r > lim) { v.x -= dx / r * 4 * dt; v.z -= dz / r * 4 * dt; v.x *= 1 - 2 * dt; v.z *= 1 - 2 * dt; } } // the dark keeps you over the summit's snow cap
    const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (dark && p.y < MT.top + 0.6) run.stage = 'mountain';
    if (run.stage === 'mountain') {
      const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
      if (!s2.edge && !wall(run, ox, oy - BALL_R, oz, s2) && p.y <= rest2) { p.y = rest2; land(run, s2); run.onGround = true; }
      if (s2.edge && p.y < MT.top - MT.H - 0.15) { run.stage = 'sky'; run.edgeT = run.t; run.events.push({ kind: 'sky' }); }
    }
    if (run.stage === 'sky' && run.t - run.edgeT > 1.6) { run.state = 'done'; run.finish = run.t; run.events.push({ kind: 'finish', t: run.t }); }
  }
  if (run.onGround) { run.spin.x = v.z / BALL_R; run.spin.z = -v.x / BALL_R; }
  run.speed = Math.hypot(v.x, v.y, v.z); if (run.dig) run.digT += dt; run.t += dt;
  if (run.stage === 'mountain') run.mtT += dt;
}

function land(run, s) {
  const v = run.v, n = run.n, vn = v.x * n.x + v.y * n.y + v.z * n.z;
  if (run.stage === 'mountain' && !run.landed) {
    // the catch: deep powder at the summit swallows the fall
    run.landed = true; run.landT = run.t; v.x *= 0.12; v.y *= 0.12; v.z *= 0.12;
    run.events.push({ kind: 'catch', impact: -vn, x: run.p.x, z: run.p.z });
    // (the catch crater is drawn, not felt: a felt crater was a cup that held the next try's ball for good)
  } else { if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } if (s.snow > 0.004) { const k = Math.max(0.3, 1 - 25 * s.snow); v.x *= k; v.y *= k; v.z *= k; } /* snow takes the landing: a drop onto a snowy ledge keeps only part of its speed (so a shortcut off a ledge can be caught) */ run.events.push({ kind: 'land', air: run.air, impact: -vn }); if (run.air > 0.12) { run.airs++; run.maxAir = Math.max(run.maxAir, run.air); } }
  run.air = 0;
}

export function advance(run, dt) { run.events.length = 0; run.acc += Math.max(0, Math.min(dt, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; tick(run); } return run.events; }
export { feel };
