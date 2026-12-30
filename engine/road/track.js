// The road: one line drawn by a turtle (straights and turns), turned into floor, walls and holes. Pure numbers, runs in node.
// Units mm. Heading th: 0 = north (-z), turning right is positive. The first half is a tight corridor with square corners,
// the second a long wide track with round bends. Walls are axis-aligned rectangles (the engine's ball knows only those):
// the floor is stamped on a 2 mm grid and the cells beside it become walls, so round bends are fine staircases.
export const ROAD = [
  ['sec', 'corridor'], ['sq', true], ['w', 20],
  ['s', 120], ['t', 90], ['s', 80], ['t', -90], ['s', 100], ['t', -90], ['s', 60], ['t', 90],
  ['s', 40], ['w', 36], ['s', 30], ['h', -9], ['s', 30], ['w', 20], ['s', 40], ['t', 90], ['cp'],
  ['s', 110], ['t', -90], ['s', 90], ['t', -90], ['s', 70], ['t', 90],
  ['s', 45], ['w', 36], ['s', 30], ['h', 9], ['s', 40], ['h', -9], ['s', 30], ['w', 20], ['s', 35], ['t', 90], ['s', 60], ['t', -90], ['s', 120],
  ['cp'], ['sec', 'track'], ['sq', false], ['s', 150, 64],
  ['s', 1200], ['t', 70, 500], ['s', 700], ['cp'], ['t', -140, 400], ['s', 900], ['t', 90, 600], ['cp'],
  ['s', 2200], ['t', 180, 450], ['cp'], ['s', 800], ['t', -110, 400], ['s', 600], ['t', 60, 700], ['s', 1000],
];
// Road 2 (robert on road 1, Dec 28: 'low camera, ball. recreate a test level but with more width on the lanes, and curves
// corners instead so it flows more'): a maze-like run of one wide lane, every corner a round bend, hairpins and S-bends, holes to pass.
export const ROAD2 = [
  ['sec', 'flow'], ['sq', false], ['w', 40],
  ['s', 150], ['t', 60, 80], ['s', 60], ['t', -120, 70], ['s', 40], ['h', 10], ['s', 40], ['t', 120, 70], ['s', 60], ['t', -60, 80], ['cp'],
  ['s', 120], ['t', 180, 60], ['s', 100], ['t', -180, 60], ['s', 130], ['h', -10], ['s', 130], ['t', -90, 90], ['cp'],
  ['s', 100], ['h', 10], ['s', 60], ['h', -10], ['s', 60], ['t', 90, 90], ['s', 100], ['t', 45, 100], ['t', -90, 100], ['t', 90, 100], ['t', -45, 100], ['cp'],
  ['s', 150], ['t', 90, 120], ['s', 200], ['t', 90, 60], ['t', -90, 60], ['s', 60], ['h', 10], ['s', 60], ['t', -90, 60], ['t', 90, 60], ['cp'],
  ['s', 150], ['t', -180, 75], ['s', 80], ['t', 180, 75], ['s', 80], ['t', -180, 75], ['s', 200], ['t', 90, 150], ['s', 250],
];
// Road 3, the ride (robert on road 2, Dec 29: 'it does give trackmania vibe. too easy to bang the walls, too narrow ... that should be
// a fun ride, smooth, pleasing, that gamers want to mega mega perfect'): a lane twice as wide again, long bends sized to what the tilt can
// hold at speed (radius 220 to 400 mm), no holes, no straights long enough to arrive too fast.
export const ROAD3 = [
  ['sec', 'ride'], ['sq', false], ['w', 84],
  ['s', 260], ['t', 50, 350], ['t', -100, 300], ['t', 100, 300], ['t', -50, 350], ['cp'],
  ['s', 160], ['t', 120, 260], ['s', 100], ['t', -150, 240], ['s', 120], ['t', 90, 400], ['t', -60, 300], ['cp'],
  ['s', 200], ['t', 180, 220], ['s', 150], ['t', -90, 300], ['t', 60, 350], ['t', -60, 350], ['cp'],
  ['s', 150], ['t', -120, 260], ['t', 120, 260], ['t', 60, 300], ['t', -60, 300], ['s', 320],
];
// Road 4, the rally (robert on the ride, Dec 29: no forward tilt, 'an incredible trackmania like game': hold the power button, the ball
// spins and smokes, green light, it races super fast; steer by left/right tilt; a brake button to drift; a drift plus left/right gives a
// double dash). Built for 1.5 m a second: fast esses taken flat, and tight bends that want a drift. Its rules are road/rally.js.
export const ROAD4 = [
  ['sec', 'rally'], ['sq', false], ['w', 150],
  ['sectors', 3], ['s', 1500], ['t', 40, 1600], ['t', -80, 1400], ['t', 40, 1600], ['s', 800], ['t', 180, 450],
  ['s', 1200], ['t', -90, 900], ['s', 600], ['t', -120, 420], ['s', 900], ['t', 60, 1200], ['t', -60, 1200], ['s', 700], ['t', 150, 400],
  ['s', 1500], ['t', -90, 800], ['s', 600], ['t', 90, 500], ['s', 1200], ['t', -180, 450], ['s', 1500], ['t', 90, 900], ['s', 1500],
];
export const ROADS = { 1: ROAD, 2: ROAD2, 3: ROAD3, 4: ROAD4 };
export const CELLS = { 4: 8 }; // the rally road is long: its floor is painted at 8 mm (its walls are true curves anyway)
export const CELL = 2;

export function buildRoad(spec = ROAD, CELL = 2) {
  const S = [], holes = [], cps = [0]; let sectors = 0, x = 0, z = 0, th = 0, w = 20, sec = 'corridor', sq = true;
  const push = (k = 0) => S.push({ x, z, hx: Math.sin(th), hz: -Math.cos(th), w, sec, sq, k });
  push();
  for (const c of spec) {
    if (c[0] === 'sec') sec = c[1]; else if (c[0] === 'sq') sq = c[1]; else if (c[0] === 'w') w = c[1]; else if (c[0] === 'cp') cps.push(S.length - 1); else if (c[0] === 'sectors') sectors = c[1];
    else if (c[0] === 'h') holes.push({ x: x + Math.cos(th) * c[1], z: z + Math.sin(th) * c[1], r: c[2] || 6.3, end: false, at: S.length - 1 });
    else if (c[0] === 's') { const w0 = w; for (let i = 1; i <= c[1]; i++) { x += Math.sin(th); z -= Math.cos(th); if (c[2]) w = w0 + (c[2] - w0) * i / c[1]; push(); } }
    else if (c[0] === 't') { const a = c[1] * Math.PI / 180; if (!c[2]) { th += a; S[S.length - 1].k = 1 / 7; S[S.length - 1].corner = true; }
      else { const n = Math.ceil(Math.abs(a) * c[2]), d = a / n, st = Math.abs(a) * c[2] / n; for (let i = 0; i < n; i++) { th += d / 2; x += Math.sin(th) * st; z -= Math.cos(th) * st; th += d / 2; push(1 / c[2]); } } }
  }
  // the grid: 0 nothing, 1 floor, 2 wall
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  const M = 60; x0 = Math.floor((x0 - M) / 8) * 8; z0 = Math.floor((z0 - M) / 8) * 8; const nx = Math.ceil((x1 + M - x0) / CELL), nz = Math.ceil((z1 + M - z0) / CELL), g = new Uint8Array(nx * nz);
  const stamp = (s, rad, v, only0) => { const i0 = Math.max(0, Math.floor((s.x - rad - x0) / CELL)), i1 = Math.min(nx - 1, Math.ceil((s.x + rad - x0) / CELL)), j0 = Math.max(0, Math.floor((s.z - rad - z0) / CELL)), j1 = Math.min(nz - 1, Math.ceil((s.z + rad - z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const cx = x0 + (i + 0.5) * CELL - s.x, cz = z0 + (j + 0.5) * CELL - s.z; if (s.sq ? Math.abs(cx) > rad || Math.abs(cz) > rad : cx * cx + cz * cz > rad * rad) continue; const q = j * nx + i; if (only0 && g[q]) continue; g[q] = v; } };
  const T = (s) => (s.sq ? 6 : 10);
  for (let i = 0; i < S.length; i += 1) stamp(S[i], S[i].w / 2 + T(S[i]), 2, true);
  for (let i = 0; i < S.length; i += 1) stamp(S[i], S[i].w / 2, 1, false);
  // wall cells into rectangles: runs along x, joined down z while they stay the same
  const walls = []; let open = new Map();
  for (let j = 0; j < nz; j++) { const now = new Map(); let i = 0, row = j * nx;
    while (i < nx) { if (g[row + i] !== 2) { i++; continue; } const a = i; while (i < nx && g[row + i] === 2) i++; const key = a * 65536 + i, r = open.get(key);
      if (r) { r.z1 = z0 + (j + 1) * CELL; now.set(key, r); } else { const w = { x0: x0 + a * CELL, x1: x0 + i * CELL, z0: z0 + j * CELL, z1: z0 + (j + 1) * CELL, mat: 'birchWall', h: 12 }; walls.push(w); now.set(key, w); } }
    open = now; }
  // a hash so the ball only meets the walls near it
  const HC = 64, hash = new Map(), hk = (a, b) => a * 8192 + b;
  for (const w of walls) for (let a = Math.floor((w.x0 - 12 - x0) / HC); a <= Math.floor((w.x1 + 12 - x0) / HC); a++) for (let b = Math.floor((w.z0 - 12 - z0) / HC); b <= Math.floor((w.z1 + 12 - z0) / HC); b++) { const k = hk(a, b); let l = hash.get(k); if (!l) hash.set(k, l = []); l.push(w); }
  const none = [];
  if (sectors) { cps.length = 1; for (let k = 1; k < sectors; k++) cps.push(Math.round((S.length - 1) * k / sectors)); } // ['sectors', n]: n equal sectors, a gate between each (the rally: three, about six seconds each)
  return { S, holes, cps, walls, c: CELL, smooth: !holes.length && S.slice(1).every((q) => !q.sq), /* smooth: the ball meets the walls as the true curves (roadRun.js) */ grid: g, nx, nz, x0, z0, length: S.length - 1,
    cell(x, z) { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : g[j * nx + i]; },
    near(x, z) { return hash.get(hk(Math.floor((x - x0) / HC), Math.floor((z - z0) / HC))) || none; } };
}
