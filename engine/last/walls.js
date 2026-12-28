// Walls that fail. Piled sand pushes on a wall with a force that grows with the square of its depth; a thin wall has only
// so much glue. Past it the wall tips over away from the sand, snaps in pieces, and the pieces lie on the floor as loose
// planks that the sand and the tilt carry along. They block the ball like any wood. Rules only, no drawing.
import { G as GRAV } from '../core/materials.js';

export function stepWalls(G, fl) {
  const { board, sand } = fl;
  for (let i = 0; i < board.walls.length; i++) { const w = board.walls[i]; if (!w.weak || w.gone) continue;
    const [a, b] = sand.faces(w), top = w.h - 1.5, pa = Math.min(a, top + 2), pb = Math.min(b, top + 2), push = pa * pa - pb * pb; if (Math.abs(push) < G.R.glue) continue;
    // it goes: out of the wall list, out of the sand's way, and three planks fall away from the deep side
    w.gone = true; board.walls.splice(i, 1); i--; sand.setWalls();
    const alongX = w.x1 - w.x0 > w.z1 - w.z0, len = alongX ? w.x1 - w.x0 : w.z1 - w.z0, dir = push > 0 ? 1 : -1, cuts = [0, 0.3 + 0.1 * ((G.n * 7 + i) % 3) / 2, 0.68, 1];
    for (let k = 0; k < 3; k++) { const u0 = cuts[k], u1 = cuts[k + 1], mid = (u0 + u1) / 2, L = (u1 - u0) * len, lay = top / 2 + 0.5;   // a plank falls flat: it lands half its height out from where it stood
      fl.pieces.push({ x: alongX ? w.x0 + mid * len : (w.x0 + w.x1) / 2 + dir * lay, z: alongX ? (w.z0 + w.z1) / 2 + dir * lay : w.z0 + mid * len, a: alongX ? 0 : Math.PI / 2, hl: L / 2, hw: top / 2, th: Math.min(w.x1 - w.x0, w.z1 - w.z0),
        vx: alongX ? (k - 1) * 6 : dir * (40 + 15 * k), vz: alongX ? dir * (40 + 15 * k) : (k - 1) * 6, va: (k - 1) * 1.6 * dir, tip: 0, dir, alongX, wall: w }); }
    G.events.push({ kind: 'wallfall', f: fl.f, wall: w, x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, dir, alongX });
  }
}

// planks: flat boxes sliding on the floor. The sand's slope and the box's tilt push them, wood friction holds them,
// walls stop them (corners tested as points), and the ball and a plank shove each other.
export function stepPieces(G, fl, dt, gx, gz) {
  const { board, sand } = fl, ball = fl.f === G.f && G.state === 'play' ? fl.run.ball : null;
  for (const p of fl.pieces) {
    p.tip = Math.min(1, p.tip + dt / 0.22);
    const e = 2, sl = (sand.depthAt(p.x + e, p.z) - sand.depthAt(p.x - e, p.z)) / (2 * e), sn = (sand.depthAt(p.x, p.z + e) - sand.depthAt(p.x, p.z - e)) / (2 * e), dep = sand.depthAt(p.x, p.z);
    let ax = (gx - sl * 1.5) * GRAV * 0.6, az = (gz - sn * 1.5) * GRAV * 0.6; const sp = Math.hypot(p.vx, p.vz), mu = (dep > 0.3 ? 0.12 : 0.3) * GRAV;   // on sand a plank rides easily
    if (sp < 2 && Math.hypot(ax, az) < mu) { p.vx = p.vz = 0; p.va *= 0.8; } else { p.vx += ax * dt; p.vz += az * dt; const s2 = Math.hypot(p.vx, p.vz), f = Math.max(0, 1 - mu * dt / (s2 || 1)); p.vx *= f; p.vz *= f; }
    p.va *= Math.exp(-3 * dt); p.x += p.vx * dt; p.z += p.vz * dt; p.a += p.va * dt;
    const c = Math.cos(p.a), s = Math.sin(p.a);
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]]) { const px = p.x + c * u * p.hl - s * v * p.hw, pz = p.z + s * u * p.hl + c * v * p.hw;
      for (const w of board.walls) { if (px <= w.x0 || px >= w.x1 || pz <= w.z0 || pz >= w.z1) continue; const dl = px - w.x0, dr = w.x1 - px, dtp = pz - w.z0, db = w.z1 - pz, m = Math.min(dl, dr, dtp, db);
        if (m === dl) { p.x -= dl; if (p.vx > 0) p.vx *= -0.2; } else if (m === dr) { p.x += dr; if (p.vx < 0) p.vx *= -0.2; } else if (m === dtp) { p.z -= dtp; if (p.vz > 0) p.vz *= -0.2; } else { p.z += db; if (p.vz < 0) p.vz *= -0.2; } p.va += (u * v) * 0.6; } }
    if (ball && p.tip >= 1) { const b = ball, dx = b.p.x - p.x, dz = b.p.z - p.z, lx = c * dx + s * dz, lz = -s * dx + c * dz, qx = Math.max(-p.hl, Math.min(p.hl, lx)), qz = Math.max(-p.hw, Math.min(p.hw, lz)), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
      if (d < b.r && d > 1e-6) { const nx = (c * ex - s * ez) / d, nz = (s * ex + c * ez) / d, pen = b.r - d; b.p.x += nx * pen * 0.7; b.p.z += nz * pen * 0.7; p.x -= nx * pen * 0.3; p.z -= nz * pen * 0.3;
        const vn = (b.v.x - p.vx) * nx + (b.v.z - p.vz) * nz; if (vn < 0) { b.v.x -= vn * nx * 1.1; b.v.z -= vn * nz * 1.1; p.vx += vn * nx * 0.5; p.vz += vn * nz * 0.5; p.va += (lx / p.hl) * vn * 0.02; G.events.push({ kind: 'plank', speed: -vn }); } } }
  }
}
