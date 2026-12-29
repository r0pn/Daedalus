// A bot that drives the road with the player's own tilt: aims a little ahead on the line, slows for what the coming bends allow.
import { G } from '../core/materials.js';
import { TILT_MAX } from './roadRun.js';
export function makeRoadBot(road, opt = {}) {
  const S = road.S, max = TILT_MAX, a = 5 / 7 * G * Math.sin(max), aLat = a * 0.6, aBrake = a * 0.5, topC = opt.corridor || 110, topT = opt.track || 1400;
  const v = new Float64Array(S.length); for (let i = 0; i < S.length; i++) v[i] = Math.min(S[i].sec === 'corridor' ? topC : S[i].sec === 'flow' ? (opt.flow || 420) : S[i].sec === 'ride' ? (opt.flow || 520) : topT, S[i].k ? Math.sqrt(aLat / S[i].k) : 1e9);
  for (const h of road.holes) for (let i = Math.max(0, h.at - 30); i < Math.min(S.length, h.at + 10); i++) v[i] = Math.min(v[i], 70);
  for (let i = S.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * aBrake));
  return { v, tilt(run) { const b = run.ball, sp = Math.hypot(b.v.x, b.v.z), i = run.prog, s0 = S[i], lead = s0.sec === 'corridor' ? 9 : s0.sec === 'flow' ? 14 + sp * 0.12 : s0.sec === 'ride' ? 30 + sp * 0.18 : 30 + sp * 0.2;
      let j = Math.min(S.length - 1, i + Math.round(lead)); const s = S[j]; let ax = s.x, az = s.z;
      for (const h of road.holes) if (Math.abs(h.at - j) < 26) { const side = (h.x - S[h.at].x) * -S[h.at].hz + (h.z - S[h.at].z) * S[h.at].hx; ax -= -s.hz * Math.sign(side) * 8; az -= s.hx * Math.sign(side) * 8; } // pass on the far side of a hole
      const dx = ax - b.p.x, dz = az - b.p.z, d = Math.hypot(dx, dz) || 1, vs = v[Math.min(S.length - 1, i + 4)], k = 0.0025;
      const ex = (dx / d * vs - b.v.x) * k, ez = (dz / d * vs - b.v.z) * k, m = Math.hypot(ex, ez), f = m > max ? max / m : 1; return [ex * f, ez * f]; } };
}
