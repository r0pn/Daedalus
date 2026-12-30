// The rally: its own rules, beside the maze's locked tilt roll (nothing of the maze is touched). The ball is pushed, not tilted:
// hold the button on the line and it spins up in its own smoke; on green it launches; the push then stays on. Left/right tilt steers.
// The same button brakes, and with the steering turned it starts a drift: the ball holds a tight arc, left/right wiggles (and time)
// charge a dash in two stages, and letting go fires it. Walls cost speed. Every number is in RALLY so each can be changed alone.
import { STEP } from '../rules/run.js';
import { makeFlow, flowStep, flowReset } from './flow.js';
export const RALLY = {
  vmax: 1500,          // cruising speed, mm/s
  push: 1100,          // how fast it gets there, mm/s2
  autoPush: true,      // the push stays on after the launch (coordinator's proposal, robert has not ruled: false = hold to push)
  steerA: 3000,        // sideways grip at full tilt, mm/s2 (turning radius = speed squared / this: 750 mm at cruise)
  brake: 1500, brakeFloor: 300,
  driftA: 3600,        // grip in a drift (radius 400 mm at 1200 mm/s)
  driftIn: 0.3,        // how far the tilt must be turned for the button to start a drift instead of braking
  driftMinV: 500,
  driftSteer: 0.25,    // how much the tilt still tightens or widens the arc in a drift (0 = the arc is fully held)
  driftBleed: 350, driftFloor: 0.8, // a drift slows to this share of cruise
  chargeWiggle: 1.0, wiggleMax: 6, chargeTime: 2.0, stage: [2.2, 6.5], // charge per unit of tilt travel and per second; what each stage needs
  boost: [[450, 0.8], [850, 1.3]], boostPush: 5000,    // extra speed and seconds for a single and a double dash
  wallBounce: 0.3, wallLoss: [0.08, 0.6], scrub: 2.2, wallStun: 0.25, // a wall turns the ball along itself and takes speed by the angle it is met at: this share at a graze, up to this share head-on; rubbing along it bleeds this share a second; and the push is off for this long after a knock. A knock also ends a dash and a drift's charge (the consultants' rank 1, Dec 29: 'walls must cost time')
  revTime: 2.1, launch: [650, 1100], perfect: 0.22, late: 0.9, // seconds of holding until green; launch speed when let go late and at once; let go within 'perfect' seconds of green = a perfect launch (a single dash on top); still holding after 'late' = it leaves by itself. Letting go before green stalls: the lights start over. The clock starts at green
};
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];

export function makeRallyRun(road) { const S = road.S;
  const run = { rally: true, road, ball: { r: 5.6, p: { x: S[0].x, y: 5.6, z: S[0].z }, v: { x: 0, y: 0, z: 0 }, q: [0, 0, 0, 1], contact: true, hole: null }, board: {}, state: 'grid', t: 0, acc: 0, prog: 0, near: 0, cp: 0,
    tilt: { ax: 0, az: 0 }, up: { x: 0, y: 1, z: 0 }, events: [], fx: [], flow: makeFlow(road, () => RALLY.vmax), tHit: -9, hitSp: 0, top: 0, hits: 0, falls: 0, split: null,
    dx: S[0].hx, dz: S[0].hz, v: 0, drift: 0, charge: 0, stage: 0, boostT: 0, boostV: 0, rev: 0, lightT: 0, splits: [], dashes: 0, n: 0, steer: 0 };
  return run; }
export function restartRally(run) { const s = run.road.S[0], b = run.ball; b.p.x = s.x; b.p.z = s.z; b.v.x = b.v.z = 0; run.dx = s.hx; run.dz = s.hz; run.v = 0; run.state = 'grid'; run.t = 0; run.hold0 = false; run.boostV = 0; run.acc = 0; run.prog = run.near = 0; run.cp = 0; run.tHit = -9; run.top = 0; run.hits = 0;
  run.drift = 0; run.charge = 0; run.stage = 0; run.boostT = 0; run.rev = 0; run.lightT = 0; run.splits = []; run.dashes = 0; run.fx.length = 0; flowReset(run.flow); }
const spin = (b, ax, az, ang) => { const l = Math.hypot(ax, az) || 1, s = Math.sin(ang / 2); b.q = qm([ax / l * s, 0, az / l * s, Math.cos(ang / 2)], b.q); const n = Math.hypot(b.q[0], b.q[1], b.q[2], b.q[3]) || 1; b.q = b.q.map((v) => v / n); };

// steer: -1..1 (left/right tilt). btn: the one button, held or not.
export function rallyTick(run, steer, btn) { const R = RALLY, dt = STEP, b = run.ball, S = run.road.S, N = S.length; steer = Math.max(-1, Math.min(1, steer || 0)); const n0 = run.events.length; run.n++;
  run.tilt.ax = steer * 0.07 * -run.dz; run.tilt.az = steer * 0.07 * run.dx; // only so the view leans with the steering
  if (run.state === 'grid') { // on the line: hold to rev, three red lights, green: let go
    if (btn) { run.lightT += dt; run.rev = Math.min(1, run.rev + dt / 1.3); if (run.n % 10 === 0) run.fx.push({ kind: 'smoke' }); const l0 = Math.floor((run.lightT - dt) / (R.revTime / 3)), l1 = Math.floor(run.lightT / (R.revTime / 3)); if (l1 > l0 && l1 < 3) run.fx.push({ kind: 'light', n: l1 }); if (l1 > l0 && l1 === 3) run.fx.push({ kind: 'green' }); }
    else if (run.lightT > 0 && run.lightT < R.revTime) { run.lightT = 0; run.fx.push({ kind: 'stall' }); } else if (!btn && run.lightT < R.revTime) run.rev = Math.max(0, run.rev - dt * 2);
    if (run.lightT >= R.revTime) { const late = run.lightT - R.revTime; if (btn && late < R.late) run.t = late; /* the clock runs from green */
      else { const k = btn ? 1 : Math.min(1, Math.max(0, (late - R.perfect) / (R.late - R.perfect))), perfect = !btn && late <= R.perfect; run.v = R.launch[1] + (R.launch[0] - R.launch[1]) * k; run.state = 'play'; run.t = late; run.hold0 = btn; run.flow.level = perfect ? 0.3 : 0.15; if (perfect) { run.boostV = R.boost[0][0]; run.boostT = R.boost[0][1]; } run.fx.push({ kind: 'go', perfect, late: k >= 1 }); } }
    spin(b, run.dz, -run.dx, run.rev * 70 * dt); if (run.state === 'grid') return; }
  if (run.hold0) { if (!btn) run.hold0 = false; btn = false; } // still holding when it left by itself: the button counts again once it has been let go
  const dStee = Math.abs(steer - run.steer); run.steer = steer;
  if (run.state === 'play') {
    // the button: brake, or with the tilt turned, drift
    if (btn && !run.drift && Math.abs(steer) > R.driftIn && run.v > R.driftMinV) { run.drift = Math.sign(steer); run.charge = 0; run.stage = 0; run.fx.push({ kind: 'drift' }); }
    if (run.drift && !btn) { if (run.stage > 0) { const B = R.boost[run.stage - 1]; run.boostV = B[0]; run.boostT = B[1]; run.dashes++; run.flow.level = Math.min(1, run.flow.level + 0.08 + 0.08 * run.stage); run.fx.push({ kind: 'dash', stage: run.stage }); } /* a dash feeds the flow, so the music grows with good drifts */ run.drift = 0; run.charge = 0; run.stage = 0; }
    let w = 0;
    if (run.drift) { run.charge += Math.min(dStee, R.wiggleMax * dt) * R.chargeWiggle + dt * R.chargeTime; const st = run.charge >= R.stage[1] ? 2 : run.charge >= R.stage[0] ? 1 : 0; if (st > run.stage) { run.stage = st; run.fx.push({ kind: 'stage', stage: st }); }
      w = run.drift * R.driftA / Math.max(run.v, 350) * (1 + R.driftSteer * steer * run.drift); if (run.v > R.vmax * R.driftFloor) run.v -= R.driftBleed * dt; if (run.n % 6 === 0) run.fx.push({ kind: 'spark', stage: run.stage }); }
    else { w = steer * R.steerA / Math.max(run.v, 350);
      if (btn) run.v = Math.max(R.brakeFloor, run.v - R.brake * dt);
      else if (R.autoPush && run.t - run.tHit > R.wallStun) { const top = R.vmax + (run.boostT > 0 ? run.boostV : 0); if (run.v < top) run.v = Math.min(top, run.v + (run.boostT > 0 ? R.boostPush : R.push) * dt); else run.v = Math.max(top, run.v - 600 * dt); } }
    if (run.boostT > 0) run.boostT -= dt;
    { const a = w * dt, cs = Math.cos(a), sn = Math.sin(a), nx = run.dx * cs - run.dz * sn, nz = run.dx * sn + run.dz * cs, l = Math.hypot(nx, nz) || 1; run.dx = nx / l; run.dz = nz / l; }
  } else run.v = Math.max(0, run.v - 2200 * dt); // past the line: roll out
  b.p.x += run.dx * run.v * dt; b.p.z += run.dz * run.v * dt;
  // the walls, as the true curves: how far the ball is from the road's line where it is
  let bi = run.near, best = 1e18; for (let i = Math.max(0, run.near - 30); i <= Math.min(N - 1, run.near + 30); i++) { const d = (S[i].x - b.p.x) ** 2 + (S[i].z - b.p.z) ** 2; if (d < best) { best = d; bi = i; } } run.near = run.prog = bi;
  { const s = S[bi], rx = -s.hz, rz = s.hx, d = (b.p.x - s.x) * rx + (b.p.z - s.z) * rz, lim = s.w / 2 - b.r;
    if (Math.abs(d) > lim) { const sg = Math.sign(d); b.p.x -= rx * (Math.abs(d) - lim) * sg; b.p.z -= rz * (Math.abs(d) - lim) * sg; const out = (run.dx * rx + run.dz * rz) * sg;
      if (out > 0) { const vl = run.v * out, al = 1; /* a wall always sends the ball on down the road, never back up it */ let nx = s.hx * al - rx * sg * R.wallBounce * out, nz = s.hz * al - rz * sg * R.wallBounce * out; const l = Math.hypot(nx, nz) || 1; run.dx = nx / l; run.dz = nz / l;
        if (vl > 60) { run.v *= 1 - (R.wallLoss[0] + (R.wallLoss[1] - R.wallLoss[0]) * out); run.boostT = 0; run.events.push({ kind: 'hit', speed: vl, x: b.p.x, y: b.r, z: b.p.z, nx: -rx * sg, nz: -rz * sg, slide: run.v, energy: 0 }); run.hits++; run.tHit = run.t; run.hitSp = vl; run.fx.push({ kind: 'knock', out }); if (run.drift) { run.drift = 0; run.charge = 0; run.stage = 0; } }
        else { run.v *= 1 - R.scrub * dt; run.rub = run.t; } } } }
  b.v.x = run.dx * run.v; b.v.z = run.dz * run.v; if (run.v > 1) spin(b, run.dz, -run.dx, Math.min(run.v, 500) * dt / b.r);
  if (run.state !== 'play') return;
  run.t += dt; if (run.v > run.top) run.top = run.v;
  while (run.cp + 1 < run.road.cps.length && bi >= run.road.cps[run.cp + 1]) { run.cp++; run.splits.push(run.t); run.fx.push({ kind: 'split', i: run.cp - 1, t: run.t }); }
  flowStep(run.flow, run, n0, run.v);
  if (bi >= N - 12) { run.state = 'won'; run.splits.push(run.t); }
}
export function rallyAdvance(run, dt, steer, btn) { run.events.length = 0; run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; rallyTick(run, steer, btn); } return run.events; }

// A bot with the player's two inputs. It steers at a point ahead on the line (pure pursuit), brakes for what it cannot steer,
// and drifts through the bends too tight to steer at speed, letting go as the bend opens.
export function makeRallyBot(road, opt = {}) { const S = road.S, R = RALLY, N = S.length; let wig = 0;
  const vSafe = (k) => Math.sqrt(0.8 * R.steerA / k), isDrift = (k) => k > 0 && vSafe(k) < 0.8 * R.vmax;
  return { input(run) { if (run.state === 'grid') return [0, run.lightT < R.revTime]; if (opt.wall) return [opt.wall === 2 ? Math.sin(run.t * 3) : 0, false]; /* the wall-rider: full push, never brakes; 1 = never steers, 2 = weaves */ const b = run.ball, i = run.prog, L = 90 + run.v * 0.16, s = S[Math.min(N - 1, i + Math.round(L))];
      const ax = s.x - b.p.x, az = s.z - b.p.z, ang = Math.atan2(run.dx * az - run.dz * ax, run.dx * ax + run.dz * az), wDes = run.v * 2 * Math.sin(ang) / Math.hypot(ax, az);
      let steer = Math.max(-1, Math.min(1, wDes * Math.max(run.v, 350) / R.steerA)), btn = false;
      // the next bend: how far, how tight, which way, and where it ends
      let d0 = -1, k = 0, sg = 0, d1 = 0; for (let j = i; j < Math.min(N, i + 1400); j += 5) { if (S[j].k > 0 && d0 < 0) { d0 = j - i; k = S[j].k; const q = S[Math.min(N - 1, j + 5)]; sg = Math.sign(S[j].hx * q.hz - S[j].hz * q.hx); } if (d0 >= 0 && S[j].k !== k) { d1 = j - i; break; } d1 = j - i; }
      if (run.drift) { const base = run.drift * R.driftA / Math.max(run.v, 350), u = Math.max(-1, Math.min(1, (wDes / base - 1) / Math.max(0.05, R.driftSteer))); wig++; steer = run.drift * u + (opt.wiggle ? 0.35 * Math.sin(wig * 0.2) : 0);
        btn = !(d0 !== 0 || d1 < run.v * 0.1 || wDes / base < 0.45); return [steer, btn]; }
      if (d0 >= 0) { const vs = isDrift(k) ? R.vmax * 1.05 : vSafe(k) * 1.02, need = (run.v * run.v - vs * vs) / (2 * R.brake);
        if (run.v > vs && d0 <= need + run.v * 0.06) { btn = true; if (d0 > 0) steer = Math.max(-0.25, Math.min(0.25, steer)); else if (opt.drift !== false && run.v > vs * 1.1) steer = sg * Math.max(0.45, Math.abs(steer)); else if (opt.drift !== false) btn = false; else if (Math.abs(steer) > R.driftIn) btn = false; } // brake in a straight line first; once in a bend and still too fast, drift it (a drift grips harder than steering); the bot that may not drift steers instead
        else if (opt.drift !== false && isDrift(k) && d0 < run.v * 0.07) { btn = true; steer = sg * Math.max(0.45, Math.abs(steer)); } // then throw it in
        else if (opt.drift === false && isDrift(k) && run.v > vSafe(k) && d0 <= (run.v * run.v - vSafe(k) ** 2) / (2 * R.brake) + run.v * 0.06) { btn = true; steer = Math.max(-0.25, Math.min(0.25, steer)); } }
      return [steer, btn]; } }; }
