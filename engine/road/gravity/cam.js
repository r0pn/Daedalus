// The eye of the gravity run. It is bolted to the track, not to the ball's heading (what the Trackmania clip showed, Dec 29):
// it sits behind the ball, a little above the wood the ball is on, and faces where the track goes a moment ahead, so a bend is
// on screen before the ball is in it and a drop is looked down into. When the ball rides up a wall the eye goes with it and
// the horizon rolls over (robert's wall clip). Nothing along the track is smoothed (a lagging eye loses a 5 m/s ball); only
// the place across the track, the roll and the lens are eased. Speed draws the eye back and opens the lens.
import { GR } from './rules.js';
export const EYE = { back: 210, up: 105, ahead: 200, aheadV: 0.07, mix: 0.45, follow: 0.9, fov: 70, fovV: 9, backV: 30, roll: 0.8, keep: 0.6 };
const ease = (r, dt) => 1 - Math.exp(-r * dt);
export function makeGCam(run) { const c = { k: 0, ph: 0, u: 0, h: 0, fresh: true };
  c.snap = () => { c.fresh = true; };
  c.update = (run, dt) => { const S = run.track.S, N = S.length, b = run.ball, sp = Math.hypot(b.v.x, b.v.y, b.v.z), E = EYE, ds = GR.ds, kW = Math.min(1.6, sp / 3000), hW = Math.max(0, run.h - b.r);
    if (c.fresh) { c.k = kW; c.ph = (run.ride || 0); c.u = run.u; c.h = hW; c.fresh = false; } else { c.k += (kW - c.k) * ease(2.5, dt); c.ph += ((run.ride || 0) - c.ph) * ease(6, dt); c.u += (run.u - c.u) * ease(16, dt); c.h += (hW - c.h) * ease(16, dt); }
    const back = E.back + E.backV * c.k, n0 = run.i - Math.round(back / ds), s0 = S[Math.max(0, n0)], ex = n0 < 0 ? -n0 * ds : 0, i1 = Math.min(N - 1, run.i + Math.round((E.ahead + sp * E.aheadV) / ds)), s1 = S[i1], here = S[run.i], m = E.mix;
    // across the track: most of the way to the ball, then off the wood along the wood's own outward direction there (on a wall that is sideways, into the track)
    const a = c.ph * E.roll, nu = -Math.sin(a), nv = Math.cos(a), up = E.up + 8 * c.k, eu = c.u * E.follow + nu * up, ev = c.h * E.follow + nv * up, lu = c.u * 0.5, lv = c.h * 0.5 + 9;
    const pos = [s0.x - s0.T[0] * ex + s0.N[0] * eu + s0.B[0] * ev, s0.y - s0.T[1] * ex + s0.N[1] * eu + s0.B[1] * ev, s0.z - s0.T[2] * ex + s0.N[2] * eu + s0.B[2] * ev];
    const ax = s1.x + s1.N[0] * lu + s1.B[0] * lv, ay = s1.y + s1.N[1] * lu + s1.B[1] * lv, az = s1.z + s1.N[2] * lu + s1.B[2] * lv, up3 = [here.N[0] * nu + here.B[0] * nv, here.N[1] * nu + here.B[1] * nv, here.N[2] * nu + here.B[2] * nv], fov = E.fov + E.fovV * c.k, tv = Math.tan(fov * Math.PI / 360), th = tv * (c.aspect || 0.46);
    // look between the ball and the track ahead, but never so far ahead that the ball leaves the middle of the screen (Mac, 1516: it left the sides in late bends)
    let look; for (let mm = m; ; mm -= 0.15) { mm = Math.max(0, mm); look = [ax * mm + b.p.x * (1 - mm), ay * mm + b.p.y * (1 - mm), az * mm + b.p.z * (1 - mm)]; if (mm === 0) break; const f = [look[0] - pos[0], look[1] - pos[1], look[2] - pos[2]], fl = Math.hypot(f[0], f[1], f[2]) || 1; f[0] /= fl; f[1] /= fl; f[2] /= fl; const r = [f[1] * up3[2] - f[2] * up3[1], f[2] * up3[0] - f[0] * up3[2], f[0] * up3[1] - f[1] * up3[0]], rl = Math.hypot(r[0], r[1], r[2]) || 1, d = [b.p.x - pos[0], b.p.y - pos[1], b.p.z - pos[2]], dz = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], dx = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / rl, u2 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], dy = (d[0] * u2[0] + d[1] * u2[1] + d[2] * u2[2]) / rl; if (dz > 1 && Math.abs(dx / dz) < th * E.keep && Math.abs(dy / dz) < tv * E.keep) break; }
    return { pos, look, fov, up: up3, hx: here.hx, hz: here.hz, h: 0 }; };
  return c; }
