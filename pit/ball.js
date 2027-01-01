// The ball skiing the pit: fixed 240 Hz steps, never reads the clock or the screen.
// On the ground: rolling sphere (5/7 of the slope's pull), the ground's drag, the finger's dig, the lean.
// Off the ground: falls freely; a landing keeps the speed along the slope and loses the part into it.
// Old tracks (from earlier tries) are real: they sink the ground a few mm (a mud rut steers you) and pack it (packed snow is faster).
import { ground, GROUND, BALL_R, EDGE, R0, RT, YT, START, MUD, SNOW, SAND } from './world.js';

export const STEP = 1 / 240, G = 9.81;
// Tilt tilts the whole pit, like the maze tilts its board: gravity leans by up to TILT degrees. Honest physics, no engine.
export const TILT = 8 * Math.PI / 180, LEAN = G * Math.sin(TILT);
export const AIR_LEAN = 1, DRAG2 = 0.06;
const N = 512, CELL = (2 * EDGE) / N;

// Track map: 'old' = tries before this one (felt by the ball), 'cur' = this try (only drawn until the next try)
export function makeTracks() {
  const old = new Float32Array(N * N), cur = new Float32Array(N * N);
  const at = (A, x, z) => {
    const fx = (x + EDGE) / CELL - 0.5, fz = (z + EDGE) / CELL - 0.5, i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0;
    const u = fx - i, v = fz - j, k = j * N + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v;
  };
  const stamp = (x, z, amt) => {
    const ci = (x + EDGE) / CELL, cj = (z + EDGE) / CELL, rr = 1.3;
    for (let j = Math.floor(cj - rr); j <= Math.ceil(cj + rr); j++) for (let i = Math.floor(ci - rr); i <= Math.ceil(ci + rr); i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / rr; if (d >= 1) continue;
      const k = j * N + i, w = amt * (1 - d * d); if (w > cur[k]) cur[k] = w;
    }
  };
  return { N, old, cur, oldAt: (x, z) => at(old, x, z), stamp, keep() { for (let k = 0; k < N * N; k++) { if (cur[k] > old[k]) old[k] = cur[k]; cur[k] = 0; } }, clear() { old.fill(0); cur.fill(0); } };
}

const g0 = {}, gx = {}, gz = {}, gx2 = {}, gz2 = {};
// the ground the ball feels: height minus old ruts
function feel(T, x, z, o) { ground(x, z, o); const t = T ? T.oldAt(x, z) : 0; o.track = t; if (t > 0) o.y -= t * GROUND[o.mat].rut; return o; }

export function makeRun(T) {
  return { T, t: 0, state: 'ready', p: { x: START.x, y: 0, z: START.z }, v: { x: START.vx, y: 0, z: START.vz }, n: { x: 0, y: 1, z: 0 }, onGround: false, air: 0, mat: 0, speed: 0,
    lean: [0, 0], dig: false, events: [], finish: null, airs: 0, maxAir: 0, digT: 0, spin: { x: 0, y: 0, z: 0 }, acc: 0, drawn: 0 };
}
export function resetRun(run) {
  const r = makeRun(run.T); Object.assign(run, r);
  feel(run.T, run.p.x, run.p.z, g0); run.p.y = g0.y + BALL_R; run.state = 'play';
}

const E = 0.0025; // finite-difference step for the slope (2.5 mm)
function surface(run, x, z) {
  feel(run.T, x, z, g0); feel(run.T, x + E, z, gx); feel(run.T, x - E, z, gx2); feel(run.T, x, z + E, gz); feel(run.T, x, z - E, gz2);
  // the gentler side of each axis: at the lip one side looks over the drop, the other is the true slope under the ball
  const mm = (a, b) => (Math.abs(a) < Math.abs(b) ? a : b);
  const hx = mm((gx.y - g0.y) / E, (g0.y - gx2.y) / E), hz = mm((gz.y - g0.y) / E, (g0.y - gz2.y) / E), il = 1 / Math.sqrt(1 + hx * hx + hz * hz);
  run.n.x = -hx * il; run.n.y = il; run.n.z = -hz * il;
  return g0;
}

// A rise too steep to roll up in one step is a wall (the lip seen from bowl 2): step back and bounce off it.
function wall(run, ox, oy, oz, rest2) {
  const p = run.p, v = run.v, d = Math.hypot(p.x - ox, p.z - oz);
  if (rest2 - p.y < 0.003 || (rest2 - oy) / Math.max(d, 1e-5) < 1.7) return false;
  let nx = -run.n.x, nz = -run.n.z, l = Math.hypot(nx, nz);
  if (l < 0.2) { nx = ox - p.x; nz = oz - p.z; l = Math.hypot(nx, nz) || 1; }
  nx /= l; nz /= l; // pointing away from the wall
  p.x = ox; p.z = oz; // back out sideways only: a ball falling down the throat keeps falling
  const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= 1.3 * vn * nx; v.z -= 1.3 * vn * nz; run.events.push({ kind: 'wall', impact: -vn, x: p.x, z: p.z }); }
  surface(run, p.x, p.z); return true;
}

export function tick(run) {
  if (run.state !== 'play' && run.state !== 'done') return;
  const p = run.p, v = run.v, n = run.n, dt = STEP;
  const s = surface(run, p.x, p.z), rest = s.y + BALL_R / Math.max(0.3, n.y);
  const r = Math.hypot(p.x, p.z), inThroat = r < RT * 0.92;
  const gap = p.y - rest;
  const [lx, lz] = run.lean;
  if (!inThroat && gap < 0.0012 && (run.onGround || gap <= 0)) {
    // on the ground
    if (!run.onGround) { const vn = v.x * n.x + v.y * n.y + v.z * n.z; run.events.push({ kind: 'land', air: run.air, impact: -vn, x: p.x, z: p.z }); if (run.air > 0.12) { run.airs++; run.maxAir = Math.max(run.maxAir, run.air); } run.air = 0; }
    run.onGround = true;
    const vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } // into the ground: gone
    const gn = -G * n.y; // gravity along the normal (into the ground)
    // slope pull, rolling: 5/7 of gravity's tangent part
    let ax = -(0 - n.x * gn) * 0, ay = 0, az = 0;
    const gtx = -n.x * gn, gty = -G - n.y * gn, gtz = -n.z * gn;
    ax = gtx * 5 / 7; ay = gty * 5 / 7; az = gtz * 5 / 7;
    // lean, along the ground
    const Lx = lx * LEAN * 5 / 7, Lz = lz * LEAN * 5 / 7, Ln = Lx * n.x + Lz * n.z;
    ax += Lx - n.x * Ln; ay += -n.y * Ln; az += Lz - n.z * Ln;
    v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
    // drag: ground, old track, finger, air
    const gr = GROUND[s.mat], tk = Math.min(1, s.track * 1.5);
    let mu = gr.mu + (gr.pack - gr.mu) * tk;
    if (s.mix > 0.01) { const g2 = GROUND[s.mat2]; mu = mu * (1 - s.mix) + g2.mu * s.mix; }
    if (run.dig) mu += gr.dig;
    const sp = Math.hypot(v.x, v.y, v.z);
    if (sp > 1e-6) {
      const dv = Math.min(sp, (mu * G * n.y + DRAG2 * sp * sp) * dt), k = (sp - dv) / sp;
      v.x *= k; v.y *= k; v.z *= k;
    }
    run.mat = s.mat;
    const ox = p.x, oy = p.y, oz = p.z;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const s2 = surface(run, p.x, p.z), rest2 = s2.y + BALL_R / Math.max(0.3, n.y);
    if (wall(run, ox, oy, oz, rest2)) { /* bounced */ }
    else if (Math.hypot(p.x, p.z) < RT * 0.92) { run.onGround = false; }
    else if (p.y < rest2 + 0.0012) { p.y = Math.max(p.y, rest2); if (p.y < rest2 + 0.0012) p.y = rest2; const vn2 = v.x * n.x + v.y * n.y + v.z * n.z; if (vn2 < 0) { v.x -= n.x * vn2; v.y -= n.y * vn2; v.z -= n.z * vn2; } }
    else { run.onGround = false; run.events.push({ kind: 'lift', speed: sp }); }
    if (run.onGround && run.state === 'play') run.T && run.T.stamp(p.x, p.z, run.dig ? 1 : 0.55);
  } else {
    // in the air
    if (run.onGround) { run.onGround = false; }
    run.air += dt;
    v.y -= G * dt; v.x += lx * LEAN * AIR_LEAN * dt; v.z += lz * LEAN * AIR_LEAN * dt;
    const ox = p.x, oy = p.y, oz = p.z;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const r2 = Math.hypot(p.x, p.z);
    if (r2 >= RT * 0.92) {
      const s2 = surface(run, p.x, p.z), rest2 = s2.y + BALL_R / Math.max(0.3, n.y);
      if (wall(run, ox, oy, oz, rest2)) { /* bounced off a wall in the air */ }
      else if (p.y <= rest2) {
        p.y = rest2; const vn = v.x * n.x + v.y * n.y + v.z * n.z;
        if (vn < 0) {
          const e = -vn > 1.0 ? 0.22 : 0; // a hard flat landing bounces a little; the push into the ground is lost
          v.x -= n.x * vn * (1 + e); v.y -= n.y * vn * (1 + e); v.z -= n.z * vn * (1 + e);
          if (e > 0) { run.events.push({ kind: 'thud', impact: -vn, x: p.x, z: p.z }); }
          else { run.events.push({ kind: 'land', air: run.air, impact: -vn, x: p.x, z: p.z }); if (run.air > 0.12) { run.airs++; run.maxAir = Math.max(run.maxAir, run.air); } run.air = 0; run.onGround = true; }
        }
      }
    }
  }
  // the rim wall holds the ball in
  const rr = Math.hypot(p.x, p.z);
  if (rr > R0 + 0.12) { const k = (R0 + 0.12) / rr; p.x *= k; p.z *= k; const vr = (v.x * p.x + v.z * p.z) / (R0 + 0.12); if (vr > 0) { v.x -= vr * p.x / (R0 + 0.12); v.z -= vr * p.z / (R0 + 0.12); } }
  // spin for the picture: rolling without slip on the ground
  if (run.onGround) { run.spin.x = v.z / BALL_R; run.spin.z = -v.x / BALL_R; }
  run.speed = Math.hypot(v.x, v.y, v.z);
  if (run.dig) run.digT += dt;
  if (run.state === 'play') {
    run.t += dt;
    if (p.y < YT - 0.06) { run.state = 'done'; run.finish = run.t; run.events.push({ kind: 'finish', t: run.t }); }
  }
  if (p.y < YT - 0.6) { v.x = v.y = v.z = 0; }
}

export function advance(run, dt) {
  run.events.length = 0; run.acc += Math.max(0, Math.min(dt, 0.05));
  while (run.acc >= STEP) { run.acc -= STEP; tick(run); }
  return run.events;
}
export { feel };
export const TRACK = { N, CELL };
