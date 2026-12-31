// Snow on the walls, the frozen game's rule. On a snow board every wall, the box's rim too, wears a lumpy cap of snow.
// A hard knock (over 70 mm/s) shakes the snow off the stretch of wall the ball struck; a hard held tilt (about 3.7 deg
// and more) lets stretches go by themselves. What comes off breaks into clods: they slide the way the board leans, tip
// over the edge, drop, add their snow to the layer at the wall's foot and, if the ball is there, land on the ball.
// While it snows the caps build back up over a minute or two. Its dice are its own (seeded per wall), so a run repeats.
// The picture is view/capView.js: it draws `s` (cap height along each wall), `clods` and the `puffs` it is handed.
// Does a hard held tilt alone shake snow off the walls? No (robert Dec 28: 'maybe tilt should not make all the snow fall ... just keep snow falling from the wall from the ball's bangs'):
// snow comes down only where the ball knocks a wall. The frozen game's tilt rule stays below, switched off.
const TILT_SHEDS = false;
export function makeCaps(board) {
  const C = { w: [], clods: [], puffs: [], nid: 0 };
  board.walls.forEach((w, wi) => { const { x0, x1, z0, z1 } = w, ob = !!w.outer, ax = (x1 - x0) >= (z1 - z0) ? 'x' : 'z', len = ax === 'x' ? x1 - x0 : z1 - z0, wd = ax === 'x' ? z1 - z0 : x1 - x0, nl = Math.max(4, Math.round(len));
    let sd = 7 + wi * 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const s = new Float32Array(nl + 1), th = new Float32Array(nl + 1);
    for (let k = 0; k <= nl; k++) { s[k] = 1.5 + .5 * Math.sin(k * .7 + wi) * Math.sin(k * .23 + 2 * wi) + .3 * Math.sin(k * 1.9 + 3 * wi) + .45 * rnd(); /* lumpy along the wall */ th[k] = .065 + .004 * rnd(); } /* only a hard, held tilt sheds it, so it stays a surprise: 3.7 to 3.95 deg */
    C.w.push({ round: w.round || 0, wi, ax, x0, x1, z0, z1, len, wd, nl, s, th, rnd, top: ob ? w.h : w.h - 1.5, ob, rev: 0, grown: 0 }); });
  const puff = (p) => { if (C.puffs.length < 48) C.puffs.push(p); }; /* with no picture to take them, nothing piles up */

  // a wall knock at (px, pz), speed `hit`, wall normal (nx, nz) pointing at the ball
  C.hit = (px, pz, hit, nx, nz) => { if (hit < 70 || C.clods.length >= 24) return;
    for (const c of C.w) { if (px < c.x0 - 1 || px > c.x1 + 1 || pz < c.z0 - 1 || pz > c.z1 + 1) continue; const t = c.ax === 'x' ? px - c.x0 : pz - c.z0, kc = Math.round(t / c.len * c.nl); if (kc < 0 || kc > c.nl) continue;
      const half = Math.round(1 + Math.min(4, (hit - 70) / 70)), k0 = Math.max(0, kc - half), k1 = Math.min(c.nl, kc + half); let hm = 0; for (let q = k0; q <= k1; q++) hm = Math.max(hm, c.s[q]); if (hm < .35) return;
      const shake = Math.min(1, (hit - 70) / 250); for (let q = k0; q <= k1; q++) c.s[q] *= q === k0 || q === k1 ? 1 - .5 * shake : .15 * (1 - shake); c.rev++;
      const span = (k1 - k0) / c.nl * c.len, nc = Math.max(1, Math.round(span / 2)); for (let q = 0; q < nc && C.clods.length < 24; q++) { const L0 = span / nc * (.7 + .4 * c.rnd()), tm = (k0 + (q + .5) * (k1 - k0) / nc) / c.nl * c.len, shape = Math.floor(c.rnd() * 4);
        const ac = Math.min((c.wd + .4) / 2, L0 * .7), vs = .45 + .5 * c.rnd(), sy = hm * (.25 + .25 * c.rnd()) * vs, ry = (c.rnd() - .5) * .8;
        C.clods.push({ id: C.nid++, c, shape, sx: (c.ax === 'x' ? L0 / 2 : ac) * vs, sy, sz: (c.ax === 'x' ? ac : L0 / 2) * vs, ry, x: c.ax === 'x' ? c.x0 + tm : (c.x0 + c.x1) / 2, y: c.top + hm * .35, z: c.ax === 'x' ? (c.z0 + c.z1) / 2 : c.z0 + tm,
          dx: nx, dz: nz, v: hit * .56 + 40 + 60 * c.rnd(), vy: 40 + 50 * c.rnd(), /* Mac check of 1233: the snow sprayed off the wall but none landed on the ball. The wall's top is level with the ball's top, so a clod has to catch the ball up within its short flight: it now leaves at the ball's own rebound speed (0.56 of the hit) plus 40 to 100 mm/s */ hm, fall: true, rot: 0, len: L0, spin: (c.rnd() - .5) * 6 }); const cl = C.clods[C.clods.length - 1]; cl.x += nx * (c.wd / 2 + .3); cl.z += nz * (c.wd / 2 + .3); } /* a knock throws the snow off the wall's top toward the ball that struck it, about as fast as the ball leaves: it comes down on the ball (robert Dec 28). It used to creep to the edge first and fell where the ball no longer was */
      puff({ kind: 'knock', x: px, y: c.top + .5, z: pz, dx: nx, dz: nz, n: Math.round(10 + 20 * shake), span, ax: c.ax }); return; } };

  // 60 times a second. sx, sz: the lean of the board (sines); ball, loose, life: who the falling snow can land on
  C.step = (dt, sx, sz, ball, loose, life) => { const tq = Math.hypot(sx, sz), gdx = tq > 1e-4 ? sx / tq : 0, gdz = tq > 1e-4 ? sz / tq : 0;
    for (const c of C.w) { let ch = false;
      for (let k = 0; k <= c.nl; k++) if (c.s[k] < 1.6) { c.s[k] = Math.min(1.6, c.s[k] + dt * .012); c.grown++; } /* it keeps snowing: caps build back up over a minute or two */
      if (TILT_SHEDS && tq > .055 && C.clods.length < 24) { for (let k = 0; k <= c.nl; k++) { if (c.s[k] < .5 || tq < c.th[k] || c.rnd() > dt * .7) continue; /* past its angle a stretch lets go within a fraction of a second */
          const n = 2 + Math.floor(c.rnd() * 5), k0 = Math.max(0, k - (n >> 1)), k1 = Math.min(c.nl, k0 + n); let hm = 0; for (let q = k0; q <= k1; q++) { hm = Math.max(hm, c.s[q]); c.s[q] *= q === k0 || q === k1 ? .5 : .08; }
          const t0 = k0 / c.nl * c.len, t1 = k1 / c.nl * c.len, nc = Math.max(1, Math.round((t1 - t0) / 2.2)); /* the slab breaks into clods as it goes */
          for (let q = 0; q < nc; q++) { const L0 = (t1 - t0) / nc * (1.1 + .3 * c.rnd()), tm = t0 + (q + .5) * (t1 - t0) / nc, shape = Math.floor(c.rnd() * 4);
            const ac = Math.min((c.wd + .4) / 2, L0 * .7), vs = .55 + .7 * c.rnd(), sy = hm * (.3 + .3 * c.rnd()) * vs, szk = .6 + .5 * c.rnd(), ry = (c.rnd() - .5) * .5;
            C.clods.push({ id: C.nid++, c, shape, sx: (c.ax === 'x' ? L0 / 2 : ac) * vs, sy, sz: (c.ax === 'x' ? ac : L0 / 2) * szk, ry, x: c.ax === 'x' ? c.x0 + tm : (c.x0 + c.x1) / 2, y: c.top + hm * .35, z: c.ax === 'x' ? (c.z0 + c.z1) / 2 : c.z0 + tm,
              dx: gdx, dz: gdz, v: c.rnd() * 8, vy: 0, hm, fall: false, rot: 0, len: L0, spin: (c.rnd() - .5) * 4 }); } ch = true; if (C.clods.length >= 24) break; } }
      if (ch) c.rev++; }
    for (let i = C.clods.length - 1; i >= 0; i--) { const s = C.clods[i];
      if (tq > .02) { const k = Math.min(1, dt * 4); s.dx += (gdx - s.dx) * k; s.dz += (gdz - s.dz) * k; const l = Math.hypot(s.dx, s.dz) || 1; s.dx /= l; s.dz /= l; } /* it follows the lean as you tilt */
      if (!s.fall) { s.v += (tq * 9810 * .05 + 30) * dt; s.x += s.dx * s.v * dt; s.z += s.dz * s.v * dt; const c = s.c, out = Math.max(Math.max(c.x0 - s.x, s.x - c.x1), Math.max(c.z0 - s.z, s.z - c.z1));
        s.rot = Math.min(.25, Math.max(0, out + 1) * .1); /* it creeps, then tips over the edge */ if (out > .6) { s.fall = true; s.vy = 0; } }
      else { s.vy -= 9810 * .35 * dt; s.y += s.vy * dt; s.x += s.dx * s.v * dt; s.z += s.dz * s.v * dt; s.rot += 3 * dt; } /* the drop itself is quick, like the real toy: about a tenth of a second. (In the frozen game a clod also sank while it still slid along the wall top and showed as a dark streak at the wall's foot: here it drops only once it is over the edge) */
      if (s.fall && !s.hitBall && ball && !ball.hole) { const ex = s.x - ball.p.x, ey = s.y - ball.p.y, ez = s.z - ball.p.z, d = Math.hypot(ex, ey, ez); /* snow shaken off a wall lands on the ball beside it and bounces off it, breaking into powder (robert Dec 28) */
        if (d < ball.r + 1.2 && ey > -1) { const hl = Math.hypot(ex, ez) || 1e-3, away = hl > .3 ? [ex / hl, ez / hl] : [s.dx, s.dz]; s.hitBall = true; s.dx = away[0]; s.dz = away[1]; s.v = 35 + 45 * s.c.rnd() + Math.hypot(ball.v.x, ball.v.z) * .3; s.vy = 70 + 60 * s.c.rnd(); s.y = ball.p.y + Math.sqrt(Math.max(0, (ball.r + 1) ** 2 - hl * hl)); s.spin *= 2;
          if (life) life.coat[0] = Math.min(1, life.coat[0] + .1 * s.hm); puff({ kind: 'land', x: s.x, y: s.y, z: s.z, dx: s.dx, dz: s.dz, n: 10, span: s.len * .6 }); } }
      if (s.fall && s.y < s.hm * .4) { const x = s.x, z = s.z;
        if (ball && life && !ball.hole && !s.hitBall && Math.hypot(x - ball.p.x, z - ball.p.z) < ball.r + s.len * .6 + 1.5) life.coat[0] = Math.min(1, life.coat[0] + .18 * s.hm); /* a clod knocked off can land on the ball */
        if (loose && Math.abs(x) < board.W / 2 - .5 && Math.abs(z) < board.H / 2 - .5) { const k = Math.ceil(s.len / 1.5); for (let q = 0; q < k; q++) { const t = (q / Math.max(1, k - 1) - .5) * s.len; loose.deposit(x - s.dz * t, z + s.dx * t, 0, .35 * s.hm); } }
        puff({ kind: 'land', x, y: .6, z, dx: s.dx, dz: s.dz, n: 14, span: s.len }); C.clods.splice(i, 1); } } };
  return C;
}
