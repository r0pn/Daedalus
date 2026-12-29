// Mud thrown by the ball (robert Dec 28-29: 'mud splatter, spray'). On a mud board:
//  - spray: a ball rolling fast through mud throws a low tail of drops up behind it, more and lighter through water;
//  - splatter: a muddy ball that knocks a wall bursts drops off the contact and leaves stains on the wall's face.
// Drops fly, fall, and where they land on wood (a wall's top, the rim, a bare island) they leave a stain that stays for
// the try. A drop that lands in the mud is gone (mud on mud), one that falls in a hole too. Water drops leave nothing.
// The fall is slowed (G below) so that a splash a few millimetres high can be seen from straight above; everything else
// is plain ballistics. Its dice are its own, so a run repeats. The picture is view/splatView.js: it draws `drops` and `stains`.
export const NDROP = 180, NSTAIN = 140;
const G = 2000; // mm/s2: a fifth of the real pull, so a drop stays in the air long enough to be seen

export function makeSplat(board) {
  let sd = 4711; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const S = { drops: [], stains: [], rev: 0, t: 0, n: 0 };
  const drop = (x, y, z, vx, vy, vz, r, wet) => { if (S.drops.length < NDROP) S.drops.push({ x, y, z, vx, vy, vz, r, wet: wet ? 1 : 0 }); };
  // ax: 0 lies flat (a top or the floor); 1 / -1 on a face that looks along +x / -x; 2 / -2 along +z / -z
  const stain = (x, y, z, ax, r) => { if (S.stains.length >= NSTAIN) S.stains.shift(); S.stains.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), ax, +r.toFixed(2), +(rnd() * 6.283).toFixed(2), +(0.7 + 0.6 * rnd()).toFixed(2)]); S.rev++; };

  // 60 times a second: the tail behind a fast ball in the mud. coat: how much mud the ball carries (0..1)
  S.spray = (ball, coat, dt) => { const L = board.loose; if (!L || !ball.contact || ball.hole) return; const sp = Math.hypot(ball.v.x, ball.v.z); if (sp < 30) return; /* in mud the ball tops out near 110 mm/s at full lean: the tail starts at a brisk roll */
    const wet = L.puddle(ball.p.x, ball.p.z) > 0.5 || (board.water && board.water.depth(ball.p.x, ball.p.z) > 0.6), mud = L.kindAt(ball.p.x, ball.p.z) === 'mud'; if (!mud && !wet) return;
    S.n += dt * (sp - 30) / (wet ? 0.5 : 0.8); /* at 70 mm/s about 50 drops a second in mud, 100 at full speed (Mac 0221: 3-5 drops alive read as grit); twice that through water */
    const dx = ball.v.x / sp, dz = ball.v.z / sp, y0 = ball.p.y - ball.r * 0.7;
    while (S.n >= 1) { S.n -= 1; const side = (rnd() - 0.5) * 2, back = 20 + 70 * rnd() + sp * 0.3, up = 110 + 190 * rnd() * (0.5 + sp / 220), out = 40 + 100 * rnd();
      drop(ball.p.x - dx * ball.r * 0.7 - dz * side * ball.r * 0.5, y0, ball.p.z - dz * ball.r * 0.7 + dx * side * ball.r * 0.5, -dx * back - dz * side * out, up, -dz * back + dx * side * out, (wet ? 0.18 : 0.2) + 1.25 * rnd() ** 2.5 * (0.6 + coat), wet && rnd() < 0.7); /* mostly fine drops, now and then a fat gob */ } };

  // a wall knock: e = the run's 'hit' event (x, y, z, speed, nx, nz: the wall's normal toward the ball)
  S.hit = (e, ball, coat) => { if (e.speed < 35 || coat < 0.08) return 0; const k = Math.min(1, (e.speed - 35) / 110) * Math.min(1, coat * 2.2), tx = -e.nz, tz = e.nx, ax = Math.abs(e.nx) > Math.abs(e.nz) ? (e.nx > 0 ? 1 : -1) : (e.nz > 0 ? 2 : -2);
    const n = Math.round(3 + 13 * k); for (let q = 0; q < n; q++) { const al = (rnd() - 0.5) * 2 * (60 + e.speed), out = rnd() < 0.3 ? -(0.3 + 0.5 * rnd()) : 0.3 + 0.9 * rnd(); /* most bounce back off the wall with the ball, some go over its top */
      drop(e.x + tx * (rnd() - 0.5) * 2, ball.r * (0.5 + 0.9 * rnd()), e.z + tz * (rnd() - 0.5) * 2, tx * al + e.nx * e.speed * out, 130 + 240 * rnd() * (0.4 + k), tz * al + e.nz * e.speed * out, 0.3 + 0.6 * rnd() * (0.4 + k), 0); }
    const m = 1 + Math.round(3 * k); for (let q = 0; q < m; q++) { const al = (rnd() - 0.5) * (2 + 7 * k); stain(e.x + tx * al, Math.max(0.6, Math.min(board.wallH - 0.6, ball.r * (0.35 + 1.1 * rnd()))), e.z + tz * al, ax, (q === 0 ? 1.5 : 0.7) * (0.6 + 1.1 * k) * (0.7 + 0.6 * rnd())); } /* where the mud hit the wood: one main blot at the contact, smaller ones along the wall */
    return 0.12 * k; }; /* the share of its coat the ball leaves on the wall */

  S.step = (dt) => { S.t += dt; const D = S.drops, W = board.walls, Hs = board.holes;
    for (let i = D.length - 1; i >= 0; i--) { const d = D[i], x0 = d.x, z0 = d.z; d.vy -= G * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; let gone = false;
      for (const w of W) { if (d.x < w.x0 || d.x > w.x1 || d.z < w.z0 || d.z > w.z1) continue; const h = w.h !== undefined ? w.h : board.wallH; if (d.y > h) continue;
        if (!d.wet) { if (x0 < w.x0) stain(w.x0, d.y, d.z, -1, d.r * 2.2); else if (x0 > w.x1) stain(w.x1, d.y, d.z, 1, d.r * 2.2); else if (z0 < w.z0) stain(d.x, d.y, w.z0, -2, d.r * 2.2); else if (z0 > w.z1) stain(d.x, d.y, w.z1, 2, d.r * 2.2); else stain(d.x, h, d.z, 0, d.r * 2.6); } /* came in from a side: a blot on that face; from above: on the top */
        gone = true; break; }
      if (!gone && d.vy < 0) { const g = board.heightAt(d.x, d.z); if (d.y <= g) { gone = true; let hole = false; for (const o of Hs) if ((d.x - o.x) ** 2 + (d.z - o.z) ** 2 < o.r * o.r) hole = true;
          if (!hole && !d.wet && Math.abs(d.x) < board.W / 2 && Math.abs(d.z) < board.H / 2 && !(board.loose && board.loose.kindAt(d.x, d.z))) stain(d.x, g, d.z, 0, d.r * 2.6); } } /* on bare wood a blot; in the mud it is gone */
      if (gone || d.y < -30) D.splice(i, 1); } };
  return S;
}
