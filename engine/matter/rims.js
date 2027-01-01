// Worn hole edges. A new hole has a sharp 90 degree edge. Every time the ball leans on it (rolling over the lip, a
// lip-out, the drop in) the wood of that stretch of the edge rounds a little: it is the ball's own rim contact
// (core/ball.js reads hole.edge, the rounding in mm, sector by sector), so a worn side lets the ball dip earlier and
// swing further round the hole. It rounds fast at first and stops at 0.8 mm.
// This is the ONE record of hole wear (robert Dec 31: 'Feel it, and keep it'): what the ball feels is what is drawn and
// what is kept on the phone (matter/wear.js packs it). 128 sectors of 2.8 degrees; one touch wears about 15 degrees
// (robert Dec 31: finer wear), at the rate the look had in the game (matter/age.js press, 10 times the sandbox's).
// Pictures: view/wearView.js, and the game's ageView / lipView through lean().
export const NSEC = 128, ROUND_MAX = 0.8; const SPREAD = [0.2, 0.6, 1, 0.6, 0.2];

export function makeRims(board) {
  for (const h of board.holes) h.edge = new Float32Array(NSEC);
  const R = { NSEC, rev: 0,
    // the ball leaned on this hole's edge for one step, at this angle round the hole, knocking it at `speed` mm/s (0 = rolling); k: times faster than life (a sandbox)
    wear(hole, sector, speed, k = 1) { const e = hole.edge, n = NSEC, i = Math.floor((sector / (2 * Math.PI) * n % n + n) % n), add = ROUND_MAX * (0.0035 + 0.00004 * speed) * k;
      for (let d = -2; d <= 2; d++) { const q = (i + d + n) % n; e[q] = Math.min(ROUND_MAX, e[q] + add * SPREAD[d + 2] * (1 - e[q] / ROUND_MAX)); } R.rev++; }, // the sharper the edge, the faster it goes
    // the wear as the pictures read it: 0 sharp .. 1 fully rounded, hole after hole (the first `holes` of them), NSEC numbers each
    lean(into, holes = board.holes.length) { const n = Math.min(holes, board.holes.length); for (let h = 0; h < n; h++) { const e = board.holes[h].edge; for (let k = 0; k < NSEC; k++) into[h * NSEC + k] = e[k] / ROUND_MAX; } return into; },
    get() { return board.holes.map((h) => Array.from(h.edge)); },
    set(list) { board.holes.forEach((h, i) => { if (list[i] && list[i].length === NSEC) h.edge.set(list[i]); else h.edge.fill(0); }); R.rev++; }, // a record at another sector count starts sharp
    clear() { for (const h of board.holes) h.edge.fill(0); R.rev++; },
  };
  return R;
}
