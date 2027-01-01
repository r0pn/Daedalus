// The Backrooms puzzle boards are drawn here in the measures the board is PLAYED in (65 x 104 mm, x right, z down, centre 0)
// and written out as level data (stored z is in the old 141.3 measure). One ball, one hole size, one wall height, one throw for the whole set.
export const ZS = 1.6 * 65 / 141.3, R = 4, HR = 4.6, LEAN = 60, KICK = 3.8, WT = 3;
const r2 = (v) => Math.round(v * 100) / 100, sz = (z) => r2(z / ZS);
// walls: h(z, x0, x1) a wall across, v(x, z0, z1) a wall down, box(x0, x1, z0, z1) a block (a shelf when the ball stands on it)
export const h = (z, x0 = -32.5, x1 = 32.5, t = WT) => [x0, x1, z - t / 2, z + t / 2];
export const v = (x, z0 = -52, z1 = 52, t = WT) => [x - t / 2, x + t / 2, z0, z1];
export const box = (x0, x1, z0, z1) => [x0, x1, z0, z1];
export function level(d) {
  const L = { id: d.id, name: d.name, floor: 'birch', weather: 'fluoro', guide: 'none', fall: 'abyss', tall: true, ball: { r: R },
    start: [d.start[0], sz(d.start[1])], walls: (d.walls || []).map(([a, b, c, e]) => [r2(a), r2(b), sz(c), sz(e)]),
    portals: (d.pairs || []).map((P) => ({ in: [P.a[0], sz(P.a[1]), HR], out: [P.b[0], sz(P.b[1]), HR], lean: P.lean || LEAN, kick: P.kick || KICK, ...(P.turn ? { turn: P.turn } : {}) })),
    holes: (d.holes || []).map(([x, z]) => [x, sz(z), HR]), end: [d.end[0], sz(d.end[1]), HR] };
  for (const k of ['weather', 'title', 'plainEnd', 'dive', 'rim']) if (d[k] !== undefined) L[k] = d[k];
  if (d.lid) L.lid = d.lid === true ? {} : d.lid; if (d.bags) L.bags = d.bags.map(([a, b, c, e]) => [a, b, sz(c), sz(e)]);
  return L;
}
