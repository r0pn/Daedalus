// The eye of the gravity run. It is bolted to the track, not to the ball (what the Trackmania clip showed, Dec 29): it sits
// behind and above the ball on the channel's own line and faces where the channel goes a moment ahead, so a bend is on
// screen before the ball is in it and a drop is looked down into. Nothing along the track is smoothed (a lagging eye loses a
// 3 m/s ball); only the sideways shift, the lean and the lens are eased. Speed draws it back and opens the lens.
export const EYE = { back: 170, up: 92, ahead: 150, aheadV: 0.06, mix: 0.5, side: 0.6, fov: 68, fovV: 6, backV: 20, roll: 0.3 };
const ease = (r, dt) => 1 - Math.exp(-r * dt);
export function makeGCam(run) { const c = { k: 0, roll: 0, off: 0, fresh: true };
  c.snap = () => { c.fresh = true; };
  c.update = (run, dt) => { const S = run.track.S, N = S.length, b = run.ball, sp = Math.hypot(b.v.x, b.v.y, b.v.z), E = EYE, ds = 2, phi = run.phi || 0;
    const kW = Math.min(1.6, sp / 2000), offW = Math.sin(phi) * (56 - b.r) * E.side, rollW = phi * E.roll; if (c.fresh) { c.k = kW; c.off = offW; c.roll = rollW; c.fresh = false; } else { c.k += (kW - c.k) * ease(2.5, dt); c.off += (offW - c.off) * ease(7, dt); c.roll += (rollW - c.roll) * ease(5, dt); }
    const back = E.back + E.backV * c.k, n0 = run.i - Math.round(back / ds), s0 = S[Math.max(0, n0)], ex = n0 < 0 ? -n0 * ds : 0, i1 = Math.min(N - 1, run.i + Math.round((E.ahead + sp * E.aheadV) / ds)), s1 = S[i1], here = S[run.i], m = E.mix;
    const pos = [s0.x - s0.T[0] * ex + s0.N[0] * c.off, s0.y - s0.T[1] * ex + E.up + 5 * c.k, s0.z - s0.T[2] * ex + s0.N[2] * c.off], look = [s1.x * m + b.p.x * (1 - m), (s1.y + 9) * m + b.p.y * (1 - m), s1.z * m + b.p.z * (1 - m)], t = Math.tan(c.roll);
    return { pos, look, fov: E.fov + E.fovV * c.k, up: [-here.hz * t, 1, here.hx * t], hx: here.hx, hz: here.hz, h: 0 }; };
  return c; }
