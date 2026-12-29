// An iced board (robert Dec 29: 'ice floor is cool. holes would be under thin ice that cracks when you roll over. the surface
// will scratch like ice skating'). Rules only, no drawing: the picture is view/iceView.js.
//
// The sheet     The floor is a sheet of ice on the wood: the ball glides more than it rolls (core/materials.js, row `ice`).
// The lids      Every hole but the finish is frozen over. The ice over a hole is thin: it carries the ball for HOLD seconds
//               of weight in all, then it gives and the hole is a hole like any other. The first touch cracks it (the cracks
//               stay and grow with the load), so a fast ball crosses once and a slow one goes through: speed is safety,
//               and a lid you have crossed will not carry you again for long. A new try starts on whole ice.
// The scratches The ball's contact point cuts a fine line where it has been, like a skate. Kept as short strokes
//               [x0, z0, x1, z1, weight]; the board's memory (the page) may carry them from try to try like rubbed wood.
export const HOLD = 0.16; // seconds of the standard ball's weight a lid carries: through the middle it is crossed whole from about 72 mm/s
export const NSEG = 6000; // strokes kept (about 6 m of travel); after that the oldest are forgotten

export function makeIce(board) {
  const lids = board.holes.filter((h) => !h.end); for (const h of lids) { h.lid = 1; h.cracked = false; }
  let lx = 0, lz = 0, on = false;
  const I = { lids, segs: [], rev: 0, first: 0, /* first: how many strokes have been dropped from the front, so the picture knows where it was */
    // one step of the rules: the ball's weight on the lids, and its line on the ice
    step(ball, dt, out) {
      if (!ball.contact || ball.hole) { on = false; return; }
      const x = ball.p.x, z = ball.p.z, heavy = (ball.r / 5.6) ** 3 / Math.max(0.3, (ball.r / 5.6) ** 2); // weight over the lid's strength: a small ball loads it less
      for (const h of lids) { if (h.lid <= 0) continue; if ((x - h.x) ** 2 + (z - h.z) ** 2 >= (h.r - 0.5) ** 2) { if (h.cracked && h.lid > 0.04) h.lid = 0.04; /* a lid that was crossed is spent: it gives at the next touch (Mac on 1823: a fast second crossing still held) */ continue; }
        if (!h.cracked) { h.cracked = true; out.push({ kind: 'crack', hole: h, x, z }); }
        h.lid -= dt * heavy / HOLD; if (h.lid <= 0) { h.lid = 0; out.push({ kind: 'break', hole: h, x, z }); } }
      if (!on) { on = true; lx = x; lz = z; return; }
      const d = Math.hypot(x - lx, z - lz); if (d < 1) return;
      const sp = Math.hypot(ball.v.x, ball.v.z); I.segs.push([+lx.toFixed(2), +lz.toFixed(2), +x.toFixed(2), +z.toFixed(2), +Math.min(1, 0.45 + sp / 400).toFixed(2)]); lx = x; lz = z; I.rev++;
      if (I.segs.length > NSEG) { I.segs.splice(0, 500); I.first += 500; }
    },
    get() { return I.segs.map((s) => s.slice()); },
    set(from) { I.segs = from.map((s) => s.slice()); I.first = 0; I.rev++; I.reset = (I.reset || 0) + 1; on = false; },
  };
  return I;
}
