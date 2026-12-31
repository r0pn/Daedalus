// Worn hole edges. A new hole has a sharp 90 degree edge. Every time the ball leans on it (rolling over the lip, a
// lip-out, the drop in) the wood of that stretch of the edge rounds a little: it is the ball's own rim contact
// (core/ball.js reads hole.edge, the rounding in mm, sector by sector), so a worn side lets the ball dip earlier and
// swing further round the hole. It rounds fast at first and stops at 0.8 mm. Like the polish it is the board's memory:
// the page carries it from try to try, a ranked run starts with sharp edges. Picture: view/wearView.js.
export const NSEC = 24, ROUND_MAX = 0.8;

export function makeRims(board) {
  for (const h of board.holes) h.edge = new Float32Array(NSEC);
  const R = { rev: 0,
    // the ball leaned on this hole's edge for one step, at this angle round the hole, knocking it at `speed` mm/s (0 = rolling)
    wear(hole, sector, speed) { const e = hole.edge, n = NSEC, k = (sector / (2 * Math.PI) * n + n | 0) % n, add = 0.004 + 0.0003 * speed;
      for (let d = -1; d <= 1; d++) { const q = (k + d + n) % n; e[q] = Math.min(ROUND_MAX, e[q] + add * (d ? 0.5 : 1) * (1 - e[q] / ROUND_MAX)); } R.rev++; }, // the sharper the edge, the faster it goes
    get() { return board.holes.map((h) => Array.from(h.edge)); },
    set(list) { board.holes.forEach((h, i) => { if (list[i]) h.edge.set(list[i]); }); R.rev++; },
  };
  return R;
}
