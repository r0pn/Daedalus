// The eye of the gravity run. It is bolted to the track, not to the ball's heading (what the Trackmania clip showed, Dec 29):
// it sits behind the ball, a little above the wood the ball is on, and faces where the track goes a moment ahead, so a bend is
// on screen before the ball is in it and a drop is looked down into. When the ball rides up a wall the eye goes with it and
// the horizon rolls over (robert's wall clip). Nothing along the track is smoothed (a lagging eye loses a 5 m/s ball); only
// the place across the track, the roll and the lens are eased. Speed draws the eye back and opens the lens.
import { GR } from './rules.js';
export const EYE = { back: 210, up: 105, ahead: 200, aheadV: 0.07, mix: 0.45, follow: 0.82, fov: 70, fovV: 9, backV: 30, roll: 0.62 };
const ease = (r, dt) => 1 - Math.exp(-r * dt);
export function makeGCam(run) { const c = { k: 0, ph: 0, u: 0, h: 0, fresh: true };
  c.snap = () => { c.fresh = true; };
  c.update = (run, dt) => { const S = run.track.S, N = S.length, b = run.ball, sp = Math.hypot(b.v.x, b.v.y, b.v.z), E = EYE, ds = GR.ds, kW = Math.min(1.6, sp / 3000), hW = Math.max(0, run.h - b.r);
    if (c.fresh) { c.k = kW; c.ph = run.phi; c.u = run.u; c.h = hW; c.fresh = false; } else { c.k += (kW - c.k) * ease(2.5, dt); c.ph += (run.phi - c.ph) * ease(6, dt); c.u += (run.u - c.u) * ease(10, dt); c.h += (hW - c.h) * ease(10, dt); }
    const back = E.back + E.backV * c.k, n0 = run.i - Math.round(back / ds), s0 = S[Math.max(0, n0)], ex = n0 < 0 ? -n0 * ds : 0, i1 = Math.min(N - 1, run.i + Math.round((E.ahead + sp * E.aheadV) / ds)), s1 = S[i1], here = S[run.i], m = E.mix;
    // across the track: most of the way to the ball, then off the wood along the wood's own outward direction there (on a wall that is sideways, into the track)
    const a = c.ph * E.roll, nu = -Math.sin(a), nv = Math.cos(a), up = E.up + 8 * c.k, eu = c.u * E.follow + nu * up, ev = c.h * E.follow + nv * up, lu = c.u * 0.5, lv = c.h * 0.5 + 9;
    const pos = [s0.x - s0.T[0] * ex + s0.N[0] * eu + s0.B[0] * ev, s0.y - s0.T[1] * ex + s0.N[1] * eu + s0.B[1] * ev, s0.z - s0.T[2] * ex + s0.N[2] * eu + s0.B[2] * ev];
    const ax = s1.x + s1.N[0] * lu + s1.B[0] * lv, ay = s1.y + s1.N[1] * lu + s1.B[1] * lv, az = s1.z + s1.N[2] * lu + s1.B[2] * lv, look = [ax * m + b.p.x * (1 - m), ay * m + b.p.y * (1 - m), az * m + b.p.z * (1 - m)];
    return { pos, look, fov: E.fov + E.fovV * c.k, up: [here.N[0] * nu + here.B[0] * nv, here.N[1] * nu + here.B[1] * nv, here.N[2] * nu + here.B[2] * nv], hx: here.hx, hz: here.hz, h: 0 }; };
  return c; }
