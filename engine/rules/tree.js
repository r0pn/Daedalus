// The pyramid of the descent: which board an exit leads to. Every board names its depth (1 at the top) and its spot in that layer (0 = the
// left end, where the boards are mostly holes; the right end is mostly walls). A layer is as wide as its spots; several boards can share a
// spot, and a descent is dealt one the player has not met yet. Left and right never lead to the same spot, whatever the widths of two layers.
export function makeTree(boards) {
  const at = []; boards.forEach((b, i) => { const L = (at[b.depth] = at[b.depth] || []); (L[b.spot] = L[b.spot] || []).push(i); });
  const T = { at, deepest: at.length - 1, width: (d) => at[d].length,
    // the spot below. side: 0 the left exit, 1 the right one
    below(d, spot, side) { if (d >= T.deepest) return -1; const n = at[d].length, m = at[d + 1].length; if (m === 1) return 0; return (m > n ? spot : Math.floor(spot * (m - 1) / n)) + side; },
    // the board of a spot: the first one never played, else the one played least. plays(i): how often board i was played
    deal(d, spot, plays) { let best = -1; for (const i of at[d][spot]) if (best < 0 || plays(i) < plays(best)) best = i; return best; } };
  return T;
}
export const LAYERS = 33, inLayer = (n) => n - 3;

// The layers of the full pyramid not built yet, as places only (the view draws them: view/pyramidDeep.js)
const LH = 84, GAP = 70;
// where every blank block stands. built: how many boards each built layer has (index 1..), low: the height of the last built layer
export function deepSlots(built, low) {
  const out = [], deepest = built.length - 1; let y = low;
  for (let i = 0; i < inLayer(deepest) - built[deepest]; i++) out.push({ n: deepest, x: (i - (inLayer(deepest) - built[deepest] - 1) / 2) * 150, y: low, z: -130 }); // the last built layer is not full yet
  for (let n = deepest + 1; n <= LAYERS; n++) { y -= LH + (n === 13 || n === 25 ? GAP : 0) + (n === deepest + 1 ? 30 : 0);
    const c = inLayer(n), u = (n - 10) / 23, R = c < 15 ? 3 : 4, W = 600 + 420 * u, Z = 330 + 330 * u; let left = c;
    for (let r = 0; r < R; r++) { const k = Math.ceil(left / (R - r)); left -= k; for (let i = 0; i < k; i++) out.push({ n, x: k > 1 ? (i / (k - 1) - 0.5) * W : 0, y, z: (r / (R - 1) - 0.5) * Z }); } }
  return out;
}
