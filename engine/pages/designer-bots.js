// Send the bots: the author bot (the fastest run that touches nothing) and a crowd of simulated hands, the same two the level
// generator proves its boards with (levelgen/flow.mjs, levelgen/crowd.mjs). Runs in small pieces so the page stays live.
import { author } from '../levelgen/flow.mjs';
import { lines, session, zOf } from '../levelgen/crowd.mjs';

const pause = () => new Promise((ok) => setTimeout(ok, 0));
// one exit at a time: on a board with two ways out, the other one counts as a hole for the bot's line, but a hand that drops in it has won all the same
const forExit = (L, e) => { const o = { ...L, holes: (L.holes || []).slice() }; delete o.end2; if (L.end2) { o.holes.push(e ? L.end : L.end2); if (e) o.end = L.end2; } return o; };

export async function sendBots(L, { n = 24, tries = 3, onStep = () => {} } = {}) {
  const S = L.ball.r * 2 / 11.2, out = { exits: [], traces: [], falls: [] };
  for (const e of L.end2 ? [0, 1] : [0]) { const P = forExit(L, e); await pause();
    const A = author(P, { pull: S, maxT: 40, holes: [Math.max(1, 2 * S)], shorts: [0.3], grips: [0.9, 0.7, 0.5, 0.35, 0.25] });
    const X = { exit: e, author: A.g ? +A.t.toFixed(2) : null, why: A.g ? '' : A.out === 'no road' ? 'no way through' : 'no clean run found' };
    if (A.g) out.traces.push({ kind: 'author', pts: A.g.p.map((q) => [q[0], q[1]]) });
    const LN = lines(P); if (LN.length) { const R = { ...L, ...(e ? { end: L.end2, end2: L.end } : {}) }, players = [];
      for (let i = 0; i < n; i++) { const p = session(R, LN[0], zOf((i + 0.5) / n), 1000 + i, { tries, maxT: 40, trace: true }); players.push(p); if (p.first.trace && (!p.first.won || i % 3 === 1)) out.traces.push({ kind: p.first.won ? 'hand' : 'fell', pts: p.first.trace.filter((_, k) => k % 3 === 0) });
        for (const r of p.runs) if (r.out === 'lost' && r.fell >= 0) out.falls.push(r.fell); onStep((e + (i + 1) / n) / (L.end2 ? 2 : 1)); if (i % 3 === 2) await pause(); }
      const best = players.map((p) => p.best).filter(Number.isFinite).sort((a, b) => a - b), f2 = (x) => +x.toFixed(2);
      X.first = players.filter((p) => p.firstWin === 1).length / n; X.three = players.filter((p) => p.firstWin).length / n; X.median = best.length ? f2(best[Math.floor(best.length / 2)]) : null; X.fast = best.length ? f2(best[0]) : null; }
    else X.why = X.why || 'no way through';
    out.exits.push(X); }
  const meds = out.exits.map((x) => x.median).filter(Boolean); out.par = meds.length ? Math.round((2 * Math.min(...meds) + 1) * 2) / 2 : null; /* the descent's rule: about twice the hands' middle time, plus one */
  return out;
}
