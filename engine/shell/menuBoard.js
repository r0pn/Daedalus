// The title's backdrop board (robert, first-release notes Dec 30): a very mazy board with the smallest walls and holes,
// flown over slowly with no ball. A perfect maze (one way between any two cells) cut on a grid by a seeded depth-first walk;
// holes sit in dead ends, at cell centres, so no hole ever touches a wall. Plain level data, checked like any board.
import { BOX } from '../core/board.js';

export function makeMenuBoard(seed = 1230) {
  let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const C = 8, R = 13 /* 13 rows: square cells on the fixed 1.6 board (cef1eb1 squeezes z by 0.736), so dead-end holes keep the engine's 1.5 mm gap to walls */, T = 0.8, cw = BOX.w / C, ch = BOX.h / R, x0 = -BOX.w / 2, z0 = -BOX.h / 2, ball = 1.63, hr = 1.72;
  // right[r][c] = wall on the cell's right side, down[r][c] = wall below it
  const right = [...Array(R)].map(() => Array(C).fill(true)), down = [...Array(R)].map(() => Array(C).fill(true)), seen = [...Array(R)].map(() => Array(C).fill(false));
  const st = [[R - 1, 0]]; seen[R - 1][0] = true;
  while (st.length) { const [r, c] = st[st.length - 1], nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && a < R && b >= 0 && b < C && !seen[a][b]);
    if (!nb.length) { st.pop(); continue; } const [a, b] = nb[Math.floor(rnd() * nb.length)];
    if (a === r) right[r][Math.min(b, c)] = false; else down[Math.min(a, r)][c] = false; seen[a][b] = true; st.push([a, b]); }
  const walls = [];
  for (let r = 0; r < R; r++) { let run = -1; for (let c = 0; c <= C; c++) { const on = c < C && r < R - 1 && down[r][c]; if (on && run < 0) run = c; if (!on && run >= 0) { const z = z0 + (r + 1) * ch; walls.push([x0 + run * cw, x0 + c * cw, z - T / 2, z + T / 2]); run = -1; } } }
  for (let c = 0; c < C - 1; c++) { let run = -1; for (let r = 0; r <= R; r++) { const on = r < R && right[r][c]; if (on && run < 0) run = r; if (!on && run >= 0) { const x = x0 + (c + 1) * cw; walls.push([x - T / 2, x + T / 2, z0 + run * ch, z0 + r * ch]); run = -1; } } }
  const ctr = (r, c) => [+(x0 + (c + 0.5) * cw).toFixed(2), +(z0 + (r + 0.5) * ch).toFixed(2)], holes = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { if ((r === R - 1 && c === 0) || (r === 0 && c === C - 1)) continue;
    const open = (c > 0 && !right[r][c - 1]) + (c < C - 1 && !right[r][c]) + (r > 0 && !down[r - 1][c]) + (r < R - 1 && !down[r][c]); if (open === 1) holes.push([...ctr(r, c), hr]); }
  return { id: 'menu', name: 'Menu', floor: 'birch', weather: 'dusk', ball: { r: ball }, start: ctr(R - 1, 0), end: [...ctr(0, C - 1), hr], walls: walls.map((w) => w.map((v) => +v.toFixed(2))), holes, seed };
}
