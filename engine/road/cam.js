// The follow camera: ONE system for the chase endings and the rally. One number, the height h, runs it from
// 0 (low and close behind the ball) to 1 (high, seeing the next bend of a fast track). Everything else follows from h.
// It rides calm (robert on road 2, Dec 29: 'camera too connected to bangs'): it turns to where the ball has been going over the
// last moments, not to where a wall has just thrown it; it is carried by a soft spring, never jerked; and a knock makes it hold
// its line for a third of a second. Pure numbers; the page hands the result to the picture.
export const RALLY_EYE = { back: 90, backK: 12, up: 118, upK: 8, f: 0.55, fov: 78, fovK: 6, dash: 9 };
export const LOW = { back: 75, up: 24, f: 0.35, fov: 72 }, HIGH = { back: 220, up: 280, f: 0.6, fov: 60 };
const ease = (r, dt) => 1 - Math.exp(-r * dt);

export function makeCam(run) {
  const s = run.road.S[run.prog], c = { hx: s.hx, hz: s.hz, w: 0, h: 0, back: LOW.back, up: LOW.up, vx: 0, vz: 0, ax: run.ball.p.x, az: run.ball.p.z, k: 0, lat: 0, dash: 0 };
  c.snap = (run) => { const s = run.road.S[run.prog]; c.hx = s.hx; c.hz = s.hz; c.w = 0; c.vx = c.vz = 0; c.ax = run.ball.p.x; c.az = run.ball.p.z; c.k = 0; };
  // opt.mode: 'ball' = the camera turns to where the ball is going; 'road' = it turns to where the road goes next.
  // opt.height: null = the road decides (low in a corridor, low and rising a little with speed on a ride, high on a track), else 0..1 held.
  c.update = (run, dt, opt) => { const b = run.ball, S = run.road.S, sp = Math.hypot(b.v.x, b.v.z), here = S[run.prog];
    const want = opt.height == null ? (here.sec === 'track' ? 0.5 + 0.5 * Math.min(1, sp / 800) : here.sec === 'ride' ? 0.1 + 0.12 * Math.min(1, sp / 450) : here.sec === 'rally' ? 0.2 + 0.1 * Math.min(1, sp / 1500) : 0) : opt.height; c.h += (want - c.h) * ease(1.3, dt); const h = c.h;
    const held = run.t - run.tHit < 0.33; // just after a knock
    { const e = ease(held ? 1.5 : 5.5 + sp / 120, dt); c.vx += (b.v.x - c.vx) * e; c.vz += (b.v.z - c.vz) * e; } const fs = Math.hypot(c.vx, c.vz);
    let tx = c.hx, tz = c.hz, K = 0;
    if (opt.mode === 'road') { const s = S[Math.min(S.length - 1, run.prog + Math.round(8 + 170 * h + sp * 0.2 * h))]; tx = s.hx; tz = s.hz; K = 36 - 14 * h; }
    else if (fs > 20) { const a = S[Math.min(S.length - 1, run.prog + Math.round(20 + sp * 0.15))], kr = here.sq ? 0 : 0.25; // a quarter of the road's coming direction: the view leans into a bend a moment before the ball does
      tx = c.vx / fs * (1 - kr) + a.hx * kr; tz = c.vz / fs * (1 - kr) + a.hz * kr; const dot = tx * c.hx + tz * c.hz; K = dot < -0.3 ? 0 : (22 + 14 * (1 - h)) * Math.min(1, fs / 80) * (held ? 0.2 : 1) * (1 + sp / 350); /* the faster the ball, the quicker the view follows (robert on the ride: 'the camera doesn't turn fast enough based on the high speed') */
      if (run.drift) { const a = run.drift * 0.2, cs = Math.cos(a), sn = Math.sin(a), ox = tx * cs - tz * sn, oz = tx * sn + tz * cs; tx = ox; tz = oz; } } // in a drift the view looks into the bend // a ball thrown back by a wall does not spin the view round
    { const da = K > 0 ? Math.atan2(c.hx * tz - c.hz * tx, c.hx * tx + c.hz * tz) : 0, D = 2 * Math.sqrt(Math.max(K, 8)); c.w += (K * da - D * c.w) * dt; { const cap = 3.2 + sp / 250; c.w = Math.max(-cap, Math.min(cap, c.w)); } // a spring with no overshoot, and never faster than half a turn a second
      const d = c.w * dt, cs = Math.cos(d), sn = Math.sin(d), nx = c.hx * cs - c.hz * sn, nz = c.hx * sn + c.hz * cs, l = Math.hypot(nx, nz) || 1; c.hx = nx / l; c.hz = nz / l; }
    { const e = ease(28, dt); c.ax += (b.p.x - c.ax) * e; c.az += (b.p.z - c.az) * e; if ((b.p.x - c.ax) ** 2 + (b.p.z - c.az) ** 2 > 120 * 120) { c.ax = b.p.x; c.az = b.p.z; } } // what the eye hangs on: the ball's place, softened
    c.k += (Math.min(here.sec === 'rally' ? 2 : 1, sp / (here.sec === 'rally' ? 1100 : 600)) - c.k) * ease(2.5, dt); // speed opens the lens and draws the eye back a little
    const mix = (a, b) => a * Math.pow(b / a, h); let back = mix(LOW.back, HIGH.back) + 18 * c.k, up = mix(LOW.up, HIGH.up) + 4 * c.k; let f = LOW.f + (HIGH.f - LOW.f) * h, fov = LOW.fov + (HIGH.fov - LOW.fov) * h + 9 * c.k;
    if (here.sec === 'rally' && opt.height == null) { back = RALLY_EYE.back + RALLY_EYE.backK * c.k; up = RALLY_EYE.up + RALLY_EYE.upK * c.k; f = RALLY_EYE.f; c.dash += ((run.boostT > 0 ? 1 : 0) - c.dash) * ease(run.boostT > 0 ? 14 : 3, dt); fov = RALLY_EYE.fov + RALLY_EYE.fovK * c.k + RALLY_EYE.dash * c.dash; } /* a dash kicks the lens open and lets it settle */ // the rally's own seat (the panel, Dec 29: 'half the screen is empty sky'): higher and looking down more, so the road ahead fills the upper half; a wide lens so the rails rush past
    // a wall between the eye and the ball: come closer, and if it is right behind the ball, look over it
    if (up < 60) { let dW = 0; for (let d = 8; d <= back; d += 2) if (run.road.cell(c.ax - c.hx * d, c.az - c.hz * d) !== 1) { dW = d; break; }
      if (dW) { const nb = Math.min(back, Math.max(40, dW - 2)), need = 2 + 11.5 * nb / Math.max(6, dW - 3); back = nb; up = Math.max(up, need); } }
    c.back += (back - c.back) * ease(6, dt); c.up += (up - c.up) * ease(6, dt);
    const pitch = Math.atan2(c.up - b.r, c.back) - Math.atan(f * Math.tan(fov * Math.PI / 360)), cp = Math.cos(pitch), rx = -c.hz, rz = c.hx;
    c.lat += ((run.tilt.ax * rx + run.tilt.az * rz) - c.lat) * ease(6, dt); const tl = Math.tan(c.lat * 0.8);
    const pos = [c.ax - c.hx * c.back, c.up, c.az - c.hz * c.back];
    return { pos, look: [pos[0] + c.hx * cp * 100, pos[1] - Math.sin(pitch) * 100, pos[2] + c.hz * cp * 100], fov, up: [-rx * tl, 1, -rz * tl], h, hx: c.hx, hz: c.hz, pitch };
  };
  // the player's tilt (screen right, screen down) turned to the camera's heading: tilting the phone away rolls the ball away from the eye
  c.turn = (tx, tz) => [tx * -c.hz - tz * c.hx, tx * c.hx - tz * c.hz];
  return c;
}
