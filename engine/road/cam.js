// The follow camera: ONE system for the chase endings and the rally. One number, the height h, runs it from
// 0 (low and close behind the ball, in a corridor) to 1 (high, seeing the next bend of a fast track).
// Everything else follows from h. Pure numbers; the page hands the result to the picture.
export const LOW = { back: 75, up: 24, f: 0.35, fov: 72 }, HIGH = { back: 220, up: 280, f: 0.6, fov: 60 };
const ease = (r, dt) => 1 - Math.exp(-r * dt);

export function makeCam(run) {
  const s = run.road.S[run.prog], c = { hx: s.hx, hz: s.hz, h: 0, back: LOW.back, up: LOW.up };
  c.snap = (run) => { const s = run.road.S[run.prog]; c.hx = s.hx; c.hz = s.hz; };
  // opt.mode: 'ball' = the camera turns to where the ball is going; 'road' = it turns to where the road goes next.
  // opt.height: null = the road decides (low in the corridor; on the track it rises with speed), else 0..1 held.
  c.update = (run, dt, opt) => { const b = run.ball, S = run.road.S, sp = Math.hypot(b.v.x, b.v.z), here = S[run.prog];
    const want = opt.height == null ? (here.sec === 'corridor' ? 0 : 0.5 + 0.5 * Math.min(1, sp / 800)) : opt.height; c.h += (want - c.h) * ease(1.3, dt); const h = c.h;
    let tx = c.hx, tz = c.hz, rate = 0;
    if (opt.mode === 'road') { const s = S[Math.min(S.length - 1, run.prog + Math.round(8 + 170 * h + sp * 0.2 * h))]; tx = s.hx; tz = s.hz; rate = 5 - 2 * h; }
    else if (sp > 20) { tx = b.v.x / sp; tz = b.v.z / sp; const dot = tx * c.hx + tz * c.hz; rate = dot < -0.3 ? 0 : (2.5 + 2 * (1 - h)) * Math.min(1, sp / 80); } // a ball thrown back by a wall does not spin the view round
    if (rate > 0) { const da = Math.atan2(c.hx * tz - c.hz * tx, c.hx * tx + c.hz * tz) * ease(rate, dt), cs = Math.cos(da), sn = Math.sin(da), nx = c.hx * cs - c.hz * sn, nz = c.hx * sn + c.hz * cs; c.hx = nx; c.hz = nz; }
    const mix = (a, b) => a * Math.pow(b / a, h); let back = mix(LOW.back, HIGH.back), up = mix(LOW.up, HIGH.up); const f = LOW.f + (HIGH.f - LOW.f) * h, fov = LOW.fov + (HIGH.fov - LOW.fov) * h;
    // a wall between the eye and the ball: come closer, and if it is right behind the ball, look over it
    if (up < 60) { let dW = 0; for (let d = 8; d <= back; d += 2) if (run.road.cell(b.p.x - c.hx * d, b.p.z - c.hz * d) !== 1) { dW = d; break; }
      if (dW) { const nb = Math.min(back, Math.max(40, dW - 2)), need = 2 + 11.5 * nb / Math.max(6, dW - 3); back = nb; up = Math.max(up, need); } }
    c.back += (back - c.back) * ease(9, dt); c.up += (up - c.up) * ease(9, dt);
    const pitch = Math.atan2(c.up - b.r, c.back) - Math.atan(f * Math.tan(fov * Math.PI / 360)), cp = Math.cos(pitch), rx = -c.hz, rz = c.hx;
    const lat = run.tilt.ax * rx + run.tilt.az * rz, tl = Math.tan(lat * 1.0);
    const pos = [b.p.x - c.hx * c.back, Math.max(0, b.p.y - b.r) * 0 + c.up, b.p.z - c.hz * c.back];
    return { pos, look: [pos[0] + c.hx * cp * 100, pos[1] - Math.sin(pitch) * 100, pos[2] + c.hz * cp * 100], fov, up: [-rx * tl, 1, -rz * tl], h, hx: c.hx, hz: c.hz, pitch };
  };
  // the player's tilt (screen right, screen down) turned to the camera's heading: tilting the phone away rolls the ball away from the eye
  c.turn = (tx, tz) => [tx * -c.hz - tz * c.hx, tx * c.hx - tz * c.hz];
  return c;
}
