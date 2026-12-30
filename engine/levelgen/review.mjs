// A second look at a run's boards, after the bot's proof: 'the bot finished it' does not say a board is worth playing (robert, Dec 30:
// 'board 6 is too similar to board 3', 'the wall adds nothing', 'the holes are pointless', 'what is the point').
//   node levelgen/review.mjs --run 1     prints one line per doubtful board; nothing printed = nothing found
// Flags: same ride (the bot's line matches an earlier board's, mirrored or not); nothing asked (the line is almost straight and no hole is near it);
// idle hole / idle wall (further than two balls from the line: it changes nothing for a player on the line); short screen rules (hand.mjs rules).
import fs from 'fs'; import { squeeze } from './flow.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, zs = squeeze();
const shape = (ln, flip) => { const p = ln.map((q) => [flip * q[0], q[1] * zs]), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const out = []; let j = 0; for (let k = 0; k < 24; k++) { const t = s[s.length - 1] * k / 23; while (j < s.length - 2 && s[j + 1] < t) j++; const f = (t - s[j]) / ((s[j + 1] - s[j]) || 1); out.push([p[j][0] + f * (p[j + 1][0] - p[j][0]), p[j][1] + f * (p[j + 1][1] - p[j][1])]); } return out; };
const apart = (a, b) => a.reduce((m, q, i) => m + Math.hypot(q[0] - b[i][0], q[1] - b[i][1]), 0) / a.length;
export function review(levels) { const notes = [], seen = [];
  levels.forEach((l, i) => { const n = i + 1, B = 2 * l.ball.r, ln = l.line || [], say = (t) => notes.push(`${n} ${l.name}: ${t}`); if (ln.length < 4) { say('no line stored'); return; }
    const S = shape(ln, 1), M = shape(ln, -1), flipV = (q) => q.map(([x, z]) => [x, -z]); for (const o of seen) { const d = Math.min(apart(S, o.S), apart(M, o.S), apart(flipV(S), o.S), apart(flipV(M), o.S)); if (d < 0.25 * B && l.holes.length === o.holes && l.walls.length === o.walls) say(`the same ride as board ${o.n} (${d.toFixed(1)} mm apart on average, same count of walls and holes)`); }
    seen.push({ n, S, holes: l.holes.length, walls: l.walls.length });
    const P = ln.map((q) => [q[0], q[1] * zs]), len = P.reduce((m, q, k) => k ? m + Math.hypot(q[0] - P[k - 1][0], q[1] - P[k - 1][1]) : 0, 0), direct = Math.hypot(P[P.length - 1][0] - P[0][0], P[P.length - 1][1] - P[0][1]), near = (x, z) => Math.min(...P.map((q) => Math.hypot(q[0] - x, q[1] - z)));
    const holeD = l.holes.map((h) => near(h[0], h[1] * zs) - h[2]); if (n > 2 && len / direct < 1.03 && !holeD.some((d) => d < 0.9 * B)) say('nothing asked: the line is straight and no hole is within a ball of it');
    holeD.forEach((d, k) => { if (d > 2 * B) say(`hole ${k + 1} is idle: ${d.toFixed(0)} mm from the line`); });
    l.walls.forEach((w, k) => { const d = Math.min(...P.map((q) => Math.hypot(q[0] - Math.max(w[0], Math.min(w[1], q[0])), q[1] - Math.max(w[2] * zs, Math.min(w[3] * zs, q[1]))))); if (d > 2 * B) say(`wall ${k + 1} is idle: ${d.toFixed(0)} mm from the line`); }); });
  return notes; }
if (process.argv[1].endsWith('review.mjs')) { const r = arg('run', 1), { GEN } = await import(`./out/run-${r}.js`); const N = review(GEN); console.log(N.length ? N.join('\n') : `run ${r}: nothing found on ${GEN.length} boards`); }
