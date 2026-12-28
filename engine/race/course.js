// The course of a board: the road from start to finish, how far along it the ball is, and the split marks on it.
// Splits come from the level (level.splits, mm along level.line) or, on boards without them, sit at a quarter, a half and
// three quarters of the road the bot drives. No drawing, runs in node.
import { route } from '../rules/route.js';

export function makeCourse(board) {
  const lv = board.level, pts = (lv.line && lv.line.map((p) => [p[0], p[1] * board.zs])) || route(board) || [[board.start.x, board.start.z]];
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = s[s.length - 1];
  const marks = (lv.splits && lv.splits.length ? lv.splits.map((m) => m * (lv.line ? length / lineLength(lv.line) : 1)) : [0.25, 0.5, 0.75].map((k) => k * length)).filter((m) => m > 2 && m < length - 2);
  return { pts, s, length, marks };
}
const lineLength = (L) => { let n = 0; for (let i = 1; i < L.length; i++) n += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return n || 1; };

// follows one ball along a course: progress only moves forward and only searches near where it was (a ball in the next
// lane over is not "further along"); split(t) gives the times each mark was passed
export function makeTracker(course) {
  const { pts, s, marks } = course; let prog = 0; const times = [];
  return { times, get prog() { return prog; },
    reset() { prog = 0; times.length = 0; },
    step(x, z, t) {
      let best = 1e9, bs = prog;
      for (let i = 1; i < pts.length; i++) { if (s[i] < prog - 6 || s[i - 1] > prog + 40) continue; const a = pts[i - 1], c = pts[i], ux = c[0] - a[0], uz = c[1] - a[1], l2 = ux * ux + uz * uz || 1, k = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / l2));
        const d = Math.hypot(x - a[0] - ux * k, z - a[1] - uz * k); if (d < best) { best = d; bs = s[i - 1] + k * (s[i] - s[i - 1]); } }
      if (best < 14) prog = Math.max(prog, bs); /* off the road (a shortcut, a bounce): wait until it comes back */
      let hit = -1; while (times.length < marks.length && prog >= marks[times.length]) { times.push(t); hit = times.length - 1; }
      return hit; // index of the split just passed, or -1
    } };
}
