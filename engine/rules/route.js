// The road through a board: the shortest safe path from the start to the finish, as a list of points.
// Found on a 1 mm grid; cells too close to a wall or a hole cost more, so the road keeps to the middle of the lanes.
// Used by the bot and the guide line. Returns null when the finish cannot be reached.
export function route(board, clear = 2) {
  const { W, H, walls, holes } = board, R = board.ball.r, nx = Math.round(W), nz = Math.round(H), N = nx * nz;
  const X = (i) => -W / 2 + (i + 0.5) * W / nx, Z = (j) => -H / 2 + (j + 0.5) * H / nz;
  const gap = new Float32Array(N); // free space round a ball centred here, mm (negative = blocked)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X(i), z = Z(j); let g = 1e9;
    for (const w of walls) { const dx = x - Math.max(w.x0, Math.min(w.x1, x)), dz = z - Math.max(w.z0, Math.min(w.z1, z)); g = Math.min(g, Math.hypot(dx, dz) - R); }
    for (const h of holes) if (!h.end) g = Math.min(g, Math.hypot(x - h.x, z - h.z) - h.r); // the ball's centre must stay off the hole
    gap[j * nx + i] = g;
  }
  const cell = (x, z) => Math.max(0, Math.min(nz - 1, Math.floor((z + H / 2) * nz / H))) * nx + Math.max(0, Math.min(nx - 1, Math.floor((x + W / 2) * nx / W)));
  const end = holes.find((h) => h.end), from = cell(board.start.x, board.start.z), to = cell(end.x, end.z);
  const cost = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), heap = [[0, from]]; cost[from] = 0;
  const push = (e) => { heap.push(e); let k = heap.length - 1; while (k > 0) { const q = (k - 1) >> 1; if (heap[q][0] <= heap[k][0]) break; [heap[q], heap[k]] = [heap[k], heap[q]]; k = q; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let m = k; const l = 2 * k + 1, r = l + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  while (heap.length) {
    const [c, u] = pop(); if (c > cost[u]) continue; if (u === to) break;
    const ui = u % nx, uj = (u - ui) / nx;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const i = ui + di, j = uj + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const w = j * nx + i, g = gap[w]; if (g < 0.3 && w !== to) continue;
      const step = Math.hypot(di, dj) * (1 + 6 * Math.max(0, 1 - g / (clear * 3)) ** 2), nc = c + step;
      if (nc < cost[w]) { cost[w] = nc; prev[w] = u; push([nc, w]); }
    }
  }
  if (prev[to] < 0 && to !== from) return null;
  let pts = []; for (let u = to; u >= 0; u = prev[u]) { pts.push([X(u % nx), Z((u - u % nx) / nx)]); if (u === from) break; }
  pts.reverse(); pts[0] = [board.start.x, board.start.z]; pts[pts.length - 1] = [end.x, end.z];
  for (let pass = 0; pass < 40; pass++) { // relax the grid's zigzags, never into blocked ground
    const q = pts.map((p) => p.slice());
    for (let i = 1; i < pts.length - 1; i++) { const x = (pts[i - 1][0] + pts[i + 1][0]) / 2, z = (pts[i - 1][1] + pts[i + 1][1]) / 2; if (gap[cell(x, z)] >= Math.min(clear, gap[cell(pts[i][0], pts[i][1])])) { q[i][0] = x; q[i][1] = z; } }
    pts = q;
  }
  const out = [pts[0]]; for (let i = 1; i < pts.length; i++) if (i === pts.length - 1 || Math.hypot(pts[i][0] - out[out.length - 1][0], pts[i][1] - out[out.length - 1][1]) >= 2) out.push(pts[i]);
  return out;
}
export function routeLength(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }
