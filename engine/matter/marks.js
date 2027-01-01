// Wall gouges, the frozen game's rule. A hard knock (over 110 mm/s) bruises the wood of the wall where the ball struck:
// the harder, the bigger; a second knock on the same spot deepens it; at most 32, after that the nearest one grows.
// Like the polish it belongs to the board's memory: the page carries `list` from try to try, a ranked run starts clean.
// Picture only so far (a gouge does not change the bounce). The picture is in view/wearView.js.
export const NMK = 32;

export function makeMarks() {
  const M = { list: [], rev: 0,
    add(x, y, z, k) { const L = M.list; M.rev++;
      for (const m of L) if (Math.hypot(m[0] - x, m[1] - y, m[2] - z) < 1.8) { m[3] = Math.min(1, m[3] + 0.5 * k); return; }
      if (L.length >= NMK) { let bi = 0, bd = 1e9; L.forEach((m, i) => { const d = Math.hypot(m[0] - x, m[1] - y, m[2] - z); if (d < bd) { bd = d; bi = i; } }); L[bi][3] = Math.min(1, L[bi][3] + 0.4 * k); }
      else L.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +(0.15 + 0.6 * k).toFixed(3)]); },
    set(from) { M.list = (from || []).slice(0, NMK).map((m) => m.slice(0, 4)); M.rev++; },
    clear() { M.list = []; M.rev++; },
  };
  return M;
}
