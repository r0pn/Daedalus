// Sand as a real pile on one floor: one fine grid of how much sand lies in each cell. No drawing.
// One rule: wherever the pile is steeper than its angle of rest, it slides down. A wall is only height to it, so a pile that
// grows taller than a wall runs over the top. A hole is a drain: what reaches it falls to the floor below.
// Tilting the box adds its slope to the pile's own, so the sand runs the way the ball rolls.
// Units mm, board frame. Fixed steps, own numbers only: the same run always flows the same way.
export const SAND = { h: 0.65, repose: 27, tilt: 4.5, flow: 0.11, drain: 900, iters: 2 };
// h cell size; repose degrees; tilt: how many times the box's slope counts (dry sand on smooth wood starts to run early);
// flow: share of the overhang moved per pass; drain: mm3 a second one hole can swallow (an hourglass neck); iters: passes per step

export function makeSand(board, opt = {}) {
  const P = { ...SAND, ...opt }, h = P.h, W = board.W, H = board.H, NX = Math.round(W / h), NZ = Math.round(H / h), NN = NX * NZ;
  const S = new Float32Array(NN), B = new Float32Array(NN), X = new Int8Array(NN);     // sand depth; height of what it lies on; hole number + 1
  const ci = (x) => Math.max(0, Math.min(NX - 1, Math.floor((x + W / 2) / h))), cj = (z) => Math.max(0, Math.min(NZ - 1, Math.floor((z + H / 2) / h)));
  const O = { h, NX, NZ, S, B, X, W, H, pours: [], drained: board.holes.map(() => 0), total: 0, box: [NX, NZ, -1, -1], version: 0 };
  const stamp = (w, v) => { for (let j = cj(w.z0); j <= cj(w.z1 - 1e-6); j++) for (let i = ci(w.x0); i <= ci(w.x1 - 1e-6); i++) B[j * NX + i] = v; };
  O.setWalls = () => { B.fill(0); for (const w of board.walls) if (!w.outer && !w.gone) stamp(w, w.h - 1.5); };     // inner walls stand 1.5 mm under the rim (as drawn)
  O.setWalls();
  board.holes.forEach((o, n) => { if (o.end && opt.keepEnd) return; for (let j = cj(o.z - o.r); j <= cj(o.z + o.r); j++) for (let i = ci(o.x - o.r); i <= ci(o.x + o.r); i++) { const x = (i + 0.5) * h - W / 2, z = (j + 0.5) * h - H / 2; if ((x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r) X[j * NX + i] = n + 1; } });
  const grow = (i, j) => { const b = O.box; if (i < b[0]) b[0] = i; if (j < b[1]) b[1] = j; if (i > b[2]) b[2] = i; if (j > b[3]) b[3] = j; };
  // put vol mm3 down round (x, z), as a stream r wide
  O.add = (x, z, vol, r = 1.6) => { const i0 = ci(x - r), i1 = ci(x + r), j0 = cj(z - r), j1 = cj(z + r), per = vol / ((i1 - i0 + 1) * (j1 - j0 + 1) * h * h); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) S[j * NX + i] += per; grow(i0, j0); grow(i1, j1); O.total += vol; };
  O.depthAt = (x, z) => { const fx = (x + W / 2) / h - 0.5, fz = (z + H / 2) / h - 0.5, i = Math.max(0, Math.min(NX - 2, Math.floor(fx))), j = Math.max(0, Math.min(NZ - 2, Math.floor(fz))), u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j)), q = j * NX + i;
    return (S[q] * (1 - u) + S[q + 1] * u) * (1 - v) + (S[q + NX] * (1 - u) + S[q + NX + 1] * u) * v; };
  // how deep the sand stands round a ball of radius r here (mean over its footprint, floor cells only)
  O.cover = (x, z, r) => { let sum = 0, n = 0; for (let j = cj(z - r); j <= cj(z + r); j++) for (let i = ci(x - r); i <= ci(x + r); i++) { const q = j * NX + i; if (B[q] > 0) continue; sum += S[q]; n++; } return n ? sum / n : 0; };
  // mean depth along a wall's two long faces (for the push on it): [side a, side b]
  O.faces = (w) => { const alongX = w.x1 - w.x0 > w.z1 - w.z0, out = [0, 0]; let n = 0;
    if (alongX) { const ja = cj(w.z0 - h), jb = cj(w.z1 + h); for (let i = ci(w.x0); i <= ci(w.x1 - 1e-6); i++) { out[0] += S[ja * NX + i]; out[1] += S[jb * NX + i]; n++; } }
    else { const ia = ci(w.x0 - h), ib = ci(w.x1 + h); for (let j = cj(w.z0); j <= cj(w.z1 - 1e-6); j++) { out[0] += S[j * NX + ia]; out[1] += S[j * NX + ib]; n++; } }
    out[0] /= n; out[1] /= n; return out; };
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  let flip = 0;
  // dt seconds; gx, gz: the box's slope (rise per mm toward +x, +z is downhill when positive, as the ball feels it)
  O.step = (dt, gx, gz) => {
    for (const p of O.pours) { if (p.t < p.dur) { const k = Math.min(1, p.t / 0.5); O.add(p.x, p.z, p.rate * k * dt, p.r); } p.t += dt; }
    if (O.pours.length && O.pours[0].t > O.pours[0].dur + 1) O.pours.shift();
    const b = O.box; if (b[2] < 0) return;
    const lim0 = Math.tan(P.repose * Math.PI / 180) * h, tx = gx * P.tilt * h, tz = gz * P.tilt * h;
    let i0 = Math.max(1, b[0] - 1), j0 = Math.max(1, b[1] - 1), i1 = Math.min(NX - 2, b[2] + 1), j1 = Math.min(NZ - 2, b[3] + 1);
    for (let k = 0; k < P.iters; k++) { flip ^= 1;
      for (let jj = j0; jj <= j1; jj++) { const j = flip ? j1 - (jj - j0) : jj; for (let ii = i0; ii <= i1; ii++) { const i = flip ? i1 - (ii - i0) : ii, q = j * NX + i; let s = S[q]; if (s <= 1e-3) continue; const top = s + B[q];
          for (let n = 0; n < 8; n++) { const nb = NB[n], p = q + nb[1] * NX + nb[0], dh = top - S[p] - B[p] + tx * nb[0] + tz * nb[1], lim = lim0 * nb[2];
            if (dh > lim) { const mv = Math.min(s, (dh - lim) * P.flow); S[p] += mv; s -= mv; if (s <= 0) break; } }
          S[q] = s; } } }
    b[0] = i0; b[1] = j0; b[2] = i1; b[3] = j1;
    // holes swallow what reaches them, up to their neck's rate
    const cap = P.drain * dt; O.drained.fill(0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i, n = X[q]; if (!n || S[q] <= 0) continue; const room = cap - O.drained[n - 1]; if (room <= 0) continue; const v = Math.min(S[q] * h * h, room); S[q] -= v / (h * h); O.drained[n - 1] += v; }
    O.version++;
  };
  return O;
}
