// Board ageing, LOOK ONLY (damage sandbox, robert Dec 29: "the plywood should age where the ball roll", "they should age
// smoothly", "just areas that are more rolled by many balls ... visible after several runs ... a slow easter egg").
// Nothing here changes how the ball rolls: the rules never read it, so a worn board is not a faster board.
//   lean   how long balls have leaned on each hole's edge, per hole, in AS sectors round it, 0..1
//   paint  how much the ball has rubbed the painted line and numbers off, per millimetre of floor, 0..1 (about 20 passes on one spot)
//   runs   how many runs have crossed each 2 mm cell of the floor. One run counts once per cell however long it dwells,
//          so a single line never shows: only where the lines of many runs lie on each other does the count rise.
// The picture is view/ageView.js. The page owns it (it outlives a try and a run).
export const AS = 128, /* sectors round each hole: 2.8 deg each, a touch wears about 15 deg (robert Dec 31: 'yes' to finer wear; was 32, a touch wore 55 deg) */ CELL = 2, AW = 64, AH = 128;

export function makeAge(board) {
  const { W, H } = board, CW = Math.ceil(W / CELL), CH = Math.ceil(H / CELL), NH = Math.min(16, board.holes.length);
  const cell = (x, z) => { const i = Math.floor((x + W / 2) / CELL), j = Math.floor((z + H / 2) / CELL); return i < 0 || j < 0 || i >= CW || j >= CH ? -1 : j * CW + i; };
  let lx = null, lz = 0;
  const A = { AS, CW, CH, NH, lean: new Float32Array(16 * AS), runs: new Float32Array(CW * CH), seen: new Uint8Array(CW * CH), paint: new Float32Array(AW * AH), paintK: 1, n: 0, rev: 0,
    // the ball leaned on hole number h for one step at this angle round it; k = how many times faster than life (the sandbox's speed)
    press(h, sector, speed, k = 1) { if (h < 0 || h >= NH) return; const u = (sector / (2 * Math.PI) * AS % AS + AS) % AS, i = Math.floor(u), add = (0.0035 + 0.00004 * speed) * k; /* 10 times the sandbox's rate (robert Dec 31: '10 times') */
      for (let d = -2; d <= 2; d++) { const q = h * AS + (i + d + AS) % AS; A.lean[q] += add * [0.2, 0.6, 1, 0.6, 0.2][d + 2] * (1 - A.lean[q]); } A.rev++; },
    // the ball is rolling on the floor here (called once a frame: the cells between this place and the last are marked too)
    roll(x, z) { const n = lx === null ? 1 : Math.max(1, Math.ceil(Math.hypot(x - lx, z - lz) / (CELL * 0.6))), x0 = lx === null ? x : lx, z0 = lx === null ? z : lz;
      if (n < 30) for (let s = 1; s <= n; s++) { const c = cell(x0 + (x - x0) * s / n, z0 + (z - z0) * s / n); if (c >= 0) A.seen[c] = 1; }
      if (lx !== null && n < 30) { const m = Math.max(1, Math.ceil(Math.hypot(x - lx, z - lz))); for (let s = 1; s <= m; s++) { const px = x0 + (x - x0) * s / m, pz = z0 + (z - z0) * s / m, i = Math.floor((px / W + 0.5) * AW), j = Math.floor((pz / H + 0.5) * AH); if (i < 1 || j < 1 || i >= AW - 1 || j >= AH - 1) continue;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = (j + b) * AW + i + a; A.paint[q] = Math.min(1, A.paint[q] + 0.022 * A.paintK * (a || b ? (a && b ? 0.2 : 0.45) : 1)); } } A.rev++; } /* the track the ball rubs is narrow: about a millimetre, a little on each side */
      lx = x; lz = z; },
    lift() { lx = null; }, // the ball left the floor (a fall, a new try)
    // the run is over: every cell it crossed has seen one more run (k: the sandbox may count one run as several)
    endRun(k = 1) { for (let c = 0; c < A.seen.length; c++) if (A.seen[c]) { A.runs[c] += k; A.seen[c] = 0; } A.n += k; lx = null; A.rev++; },
    clear() { A.lean.fill(0); A.paint.fill(0); A.runs.fill(0); A.seen.fill(0); A.n = 0; lx = null; A.rev++; },
    cell,
  };
  return A;
}
