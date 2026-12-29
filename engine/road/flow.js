// Flow: what the ride rewards. Each bend driven without a wall knock is clean; clean and fast is perfect. Clean bends in a row
// build the flow (0..1), a knock breaks the row and halves it. The music and the meter read the flow; nothing here draws or sounds.
import { G } from '../core/materials.js';
import { TILT_MAX } from '../rules/run.js';
export function makeFlow(road, fastOf) { const S = road.S, bends = []; let i = 0;
  while (i < S.length) { if (!S[i].k || S[i].corner) { i++; continue; } const a = i, k = S[i].k, sgn = Math.sign((S[Math.min(S.length - 1, i + 3)].hx - S[i].hx) * -S[i].hz + (S[Math.min(S.length - 1, i + 3)].hz - S[i].hz) * S[i].hx); let j = i;
    while (j < S.length && S[j].k === k && !S[j].corner) j++; if (j - a > 40) bends.push({ a, b: j, r: 1 / k, sgn, fast: fastOf ? fastOf(1 / k) : Math.min(520, Math.sqrt(0.8 * 5 / 7 * G * Math.sin(TILT_MAX) / k)) }); i = j; }
  return { bends, at: 0, level: 0, combo: 0, clean: 0, perfect: 0, knocks: 0, hitIn: false, dist: 0, time: 0 }; }
export function flowReset(f) { f.at = 0; f.level = 0; f.combo = 0; f.clean = 0; f.perfect = 0; f.knocks = 0; f.hitIn = false; f.dist = 0; f.time = 0; }
export function flowStep(f, run, n0, sp) { const dt = 1 / 240;
  for (let i = n0; i < run.events.length; i++) { const e = run.events[i]; if (e.kind === 'hit' && e.speed > 40) { f.level *= e.speed > 150 ? 0.4 : 0.65; f.combo = 0; f.knocks++; f.hitIn = true; run.fx.push({ kind: 'bang', speed: e.speed }); } }
  while (f.at < f.bends.length && run.prog >= f.bends[f.at].b) { const B = f.bends[f.at], avg = f.time > 0 ? f.dist / f.time : 0; // the bend is behind the ball: how was it?
    if (!f.hitIn && f.time > 0) { const perfect = avg >= 0.8 * B.fast; f.combo++; f.clean++; if (perfect) f.perfect++; f.level = Math.min(1, f.level + (perfect ? 0.12 : 0.06) + 0.01 * Math.min(6, f.combo)); run.fx.push({ kind: perfect ? 'perfect' : 'clean', combo: f.combo, speed: Math.round(avg) }); }
    f.at++; f.hitIn = false; f.dist = 0; f.time = 0; }
  const B = f.bends[f.at]; if (B && run.prog >= B.a) { f.dist += sp * dt; f.time += dt; } else f.hitIn = false; // a knock on a straight breaks the row but does not spoil the next bend
  if (sp < 100) f.level = Math.max(0, f.level - 0.12 * dt); else if (sp > 250) f.level = Math.min(1, f.level + 0.012 * dt); }
