// A bot that drives the road with the same tilt a player has. It proves a board can be finished and sets its times.
// Pure pursuit: aim at a point a little ahead on the road, at the speed the coming bends allow.
import { TILT_MAX, STEP, makeRun, start, tick } from './run.js';
import { route } from './route.js';
import { G } from '../core/materials.js';

export function makeBot(board, opt = {}) {
  const pts = opt.line || (board.level.line && board.level.line.map((p) => [p[0], p[1] * board.zs])) || route(board); if (!pts) return null;
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const max = opt.tilt || TILT_MAX, top = opt.speed || 160, aLat = 5 / 7 * G * Math.sin(max) * 0.6, aBrake = 5 / 7 * G * Math.sin(max) * 0.5;
  const span = 6, vc = pts.map((_, i) => { // safe speed in each bend, from how tight it is
    const a = pts[Math.max(0, i - span)], b = pts[i], c = pts[Math.min(pts.length - 1, i + span)];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ac = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; if (area < 1e-6) return 999;
    return Math.sqrt(aLat * ab * bc * ac / (4 * area)); });
  const at = (q) => { q = Math.max(0, Math.min(q, s[s.length - 1])); let i = 1; while (i < s.length - 1 && s[i] < q) i++; const t = (q - s[i - 1]) / ((s[i] - s[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; };
  let prog = 0;
  return { pts, length: s[s.length - 1], reset() { prog = 0; },
    tilt(ball) {
      const p = ball.p, v = ball.v; let best = 1e9, bs = prog;
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], c = pts[i], ux = c[0] - a[0], uz = c[1] - a[1], l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((p.x - a[0]) * ux + (p.z - a[1]) * uz) / l2));
        const si = s[i - 1] + t * (s[i] - s[i - 1]); if (si < prog - 4 || si > prog + 30) continue; const d = Math.hypot(p.x - a[0] - ux * t, p.z - a[1] - uz * t); if (d < best) { best = d; bs = si; } }
      prog = Math.max(prog, bs);
      let vs = top; for (let i = 1; i < pts.length; i++) { const dd = s[i] - prog; if (dd < -2) continue; if (dd > 120) break; vs = Math.min(vs, Math.sqrt(vc[i] * vc[i] + 2 * aBrake * Math.max(0, dd))); }
      const tg = at(prog + 10), dx = tg[0] - p.x, dz = tg[1] - p.z, d = Math.hypot(dx, dz) || 1, k = 0.0025;
      const ex = (dx / d * vs - v.x) * k, ez = (dz / d * vs - v.z) * k, m = Math.hypot(ex, ez), f = m > max ? max / m : 1;
      return [ex * f, ez * f];
    } };
}

// Drive one board from start to finish without a screen. Returns { state, t, hits, hardest, touches, rim, length }:
// hits = wall knocks over 25 mm/s, touches = any wall contact at all, rim = seconds spent on a hole's rim. A clean run has zero of each.
export function botRun(level, opt = {}) {
  const run = makeRun(level, opt.aspect), bot = makeBot(run.board, opt); if (!bot) return { state: 'no road', t: 0, hits: 0, hardest: 0 };
  if (opt.offset) { run.ball.p.x += opt.offset[0]; run.ball.p.z += opt.offset[1]; }
  start(run); let hits = 0, hardest = 0, touches = 0, rim = 0; const limit = opt.limit || 60;
  while (run.state === 'play' && run.t < limit) { run.events.length = 0; const [tx, tz] = bot.tilt(run.ball); tick(run, tx, tz); for (const e of run.events) { if (e.kind === 'hit') { touches++; if (e.speed > 25) { hits++; hardest = Math.max(hardest, e.speed); } } else if (e.kind === 'rim' && !e.hole.end) rim += STEP; } }
  return { state: run.state === 'play' ? 'timeout' : run.state, t: +run.t.toFixed(2), hits, hardest: Math.round(hardest), touches, rim: +rim.toFixed(3), length: Math.round(bot.length) };
}
