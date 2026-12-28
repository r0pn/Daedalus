// Medals: the board's own times (level.medals) plus the author time, the bot's clean run. No drawing, runs in node.
// Ladder, slowest first: bronze, silver, gold, author. A medal is won by a time at or under it (Trackmania's rule).
export const LADDER = ['bronze', 'silver', 'gold', 'author'];

// the times this board asks for; author only counts when it is faster than gold (an old board's bot can be slower)
export function medalTimes(level, author) {
  const m = { ...(level.medals || {}) }; const a = author != null ? author : m.author;
  if (a != null && (m.gold == null || a < m.gold)) m.author = +a.toFixed(3); else delete m.author;
  return m;
}
// the best medal a time wins, or null
export function medalFor(t, times) { let won = null; for (const k of LADDER) if (times[k] != null && t <= times[k] + 1e-9) won = k; return won; }
// the next medal to chase after the best time so far (null best = chase bronze), or null when all are won
export function nextMedal(best, times) { for (const k of LADDER) if (times[k] != null && (best == null || best > times[k] + 1e-9)) return { medal: k, t: times[k] }; return null; }
// seconds as the clock shows them
export const fmt = (t) => (t == null ? '-' : t.toFixed(2));
export const fmtDelta = (d) => (d < 0 ? '-' : '+') + Math.abs(d).toFixed(2);
