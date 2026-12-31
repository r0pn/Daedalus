// The ball through leg 1, at 240 Hz, never reading the clock or the screen. Stages: board -> fall -> mountain -> sky -> done.
// On the ground: rolling sphere (5/7 of the slope), drag from the ground and from loose snow under it, the finger digs, tilt tilts the world
// (8 degrees, like the maze). In the air: free fall; in the dark under the board the air holds it back (a long, readable fall) and tilt steers it.
// Old tracks (earlier tries) pack the snow: shallower, faster, and they sink the surface a little so a groove steers you.
import { board, mountain, GROUND, BALL_R, START, HOLE, MT, EDGE, tilt0 } from './world.js';

export const STEP = 1 / 240, G = 9.81, TILT = 8 * Math.PI / 180, LEAN = G * Math.sin(TILT);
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
  if (run.stage === 'board') return board(x, z, o);
  mountain(x, z, o); const t = run.T ? run.T.oldAt(x, z) : 0; o.track = t;
  if (t > 0 && o.snow > 0) { const pk = Math.min(o.snow * 0.6, 0.004) * Math.min(1, t * 1.4); o.y -= pk; o.snow -= pk; o.sink *= 1 - 0.7 * Math.min(1, t); } // packed: a little lower (a shallow groove that steers but never traps), shallower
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
  return { T, t: 0, stage: 'board', state: 'play', p: { x: START.x, y: BALL_R, z: START.z }, v: { x: 0, y: 0, z: 0 }, n: { x: 0, y: 1, z: 0 },
    onGround: true, air: 0, mat: 2, speed: 0, snow: 0, lean: [0, 0], dig: false, events: [], spin: { x: 0, y: 0, z: 0 }, acc: 0,
    landed: false, landT: 0, mtT: 0, edgeT: 0, airs: 0, maxAir: 0, digT: 0, finish: null, holeT: 0 };
}
export function resetRun(run) { Object.assign(run, makeRun(run.T)); }

function wall(run, ox, oy, oz, rest2) {
  const p = run.p, v = run.v, d = Math.hypot(p.x - ox, p.z - oz);
  // a wall only if the ground ahead stands above where the ball WAS (a ball coming down onto the ground is a landing, not a wall)
  if (rest2 - oy < 0.002 || (rest2 - oy) / Math.max(d, 1e-5) < 1.7) return false;
  let nx = -run.n.x, nz = -run.n.z, l = Math.hypot(nx, nz); if (l < 0.2) { nx = ox - p.x; nz = oz - p.z; l = Math.hypot(nx, nz) || 1; }
  nx /= l; nz /= l; p.x = ox; p.z = oz;
  const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= 1.35 * vn * nx; v.z -= 1.35 * vn * nz; run.events.push({ kind: 'wall', impact: -vn }); }
  surface(run, p.x, p.z); return true;
}

export function tick(run) {
  if (run.state === 'done') return;
  const p = run.p, v = run.v, n = run.n, dt = STEP;
  let [lx, lz] = run.lean; if (run.stage === 'board') { lx += tilt0[0] / 0.14; lz += tilt0[1] / 0.14; }
  const s = surface(run, p.x, p.z), rest = restOf(run, s), gap = p.y - rest;
  if (run.stage !== 'fall' && run.stage !== 'sky' && !s.hole && !s.edge && gap < 0.0012 && (run.onGround || gap <= 0)) {
    if (!run.onGround) land(run, s);
    run.onGround = true;
    let vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; }
    const gn = -G * n.y; v.x += (-n.x * gn) * 5 / 7 * dt; v.y += (-G - n.y * gn) * 5 / 7 * dt; v.z += (-n.z * gn) * 5 / 7 * dt;
    const Lx = lx * LEAN * 5 / 7, Lz = lz * LEAN * 5 / 7, Ln = Lx * n.x + Lz * n.z; v.x += (Lx - n.x * Ln) * dt; v.y += (-n.y * Ln) * dt; v.z += (Lz - n.z * Ln) * dt;
    const gr = GROUND[s.mat]; let mu = gr.mu + gr.deep * Math.min(0.08, s.snow || 0); if (run.dig) mu += gr.dig;
    const sp = Math.hypot(v.x, v.y, v.z);
    if (sp > 1e-6) { const kq = 0.08 + 9 * Math.min(0.08, s.snow || 0); /* loose snow ploughs: it holds a fast ball back far more than a slow one */ const dv = Math.min(sp, (mu * G * n.y + kq * sp * sp) * dt), k = (sp - dv) / sp; v.x *= k; v.y *= k; v.z *= k; }
    run.mat = s.mat; run.snow = s.snow || 0;
    const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
    if (wall(run, ox, oy, oz, rest2)) {}
    else if (s2.hole) { run.onGround = false; run.stage = 'fall'; run.holeT = run.t; run.events.push({ kind: 'hole' }); v.x *= 0.3; v.z *= 0.3; } // the hole is wider than the ball: it is taken
    else if (s2.edge) { run.onGround = false; run.events.push({ kind: 'edge' }); }
    else if (p.y < rest2 + 0.0012) { p.y = rest2; vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } }
    else { run.onGround = false; }
    if (run.onGround && run.stage === 'mountain' && run.T) run.T.stamp(p.x, p.z, run.dig ? 1 : 0.6);
  } else {
    run.onGround = false; run.air += dt;
    if (run.stage === 'board' && p.y < -0.004) { run.stage = 'fall'; v.x *= 0.3; v.z *= 0.3; run.holeT = run.t; run.events.push({ kind: 'hole' }); }
    const dark = run.stage === 'fall';
    const k = dark ? G / (5.5 * 5.5) : 0.02; // in the dark the air holds the ball back to ~5.5 m/s
    const sp = Math.hypot(v.x, v.y, v.z);
    v.y -= G * dt; v.x -= k * sp * v.x * dt; v.y -= k * sp * v.y * dt; v.z -= k * sp * v.z * dt;
    const al = dark ? 1.8 : 0.6; v.x += lx * al * dt; v.z += lz * al * dt; // tilt steers the fall: which side of the peak you take is yours
    if (dark) { const dx = p.x - MT.x, dz = p.z - MT.z, r = Math.hypot(dx, dz), lim = 0.9; if (r > lim) { v.x -= dx / r * 2.5 * dt; v.z -= dz / r * 2.5 * dt; } } // the dark keeps you over the summit
    const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (dark && p.y < MT.top + 0.6) run.stage = 'mountain';
    if (run.stage === 'mountain' || (run.stage === 'board' && p.y > -0.004)) {
      const s2 = surface(run, p.x, p.z), rest2 = restOf(run, s2);
      if (!s2.edge && !s2.hole && !wall(run, ox, oy, oz, rest2) && p.y <= rest2) { p.y = rest2; land(run, s2); run.onGround = true; }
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
  } else { if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } run.events.push({ kind: 'land', air: run.air, impact: -vn }); if (run.air > 0.12) { run.airs++; run.maxAir = Math.max(run.maxAir, run.air); } }
  run.air = 0;
}

export function advance(run, dt) { run.events.length = 0; run.acc += Math.max(0, Math.min(dt, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; tick(run); } return run.events; }
export { feel };
