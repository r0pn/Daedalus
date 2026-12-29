// The ball's life: what marks it and what sticks to it. The frozen game's rules. Hard wall knocks scrape it and, rarely,
// flatten it; a drop into a hole dents and scuffs it. In snow it frosts over slowly (rime in patches), the frost then grabs a
// thin dusting of snow, and the snow keeps building as it rolls, clumps breaking off now and then; mud and sand
// stick where it rolls through them; water washes it and leaves it wet; everything wears off in its own time (snow melts,
// sand falls away, mud stays longest). Marks stay for the session and are kept by whoever owns the ball (the page), not by
// a run. Picture only so far: the roll is not changed by dents (as in the frozen game). Its dice are its own.
const NDN = 16, r3 = (a) => a.map((v) => +v.toFixed(3));

// What the ball carries, as a shape: how far the stuck snow, mud or sand stands out from the bronze at each place on its
// skin. The lumps are fixed to the ball (they turn with it), thicker the more it carries. The ground's rut is cut with this
// (matter/loose.js O.lump), so a snowball leaves a wider, lumpier track whose pattern comes round once a turn.
export function lumpFn(life, ball) { const C = life.coat, H = Math.min(1.5, 12 * C[0]) + Math.min(1.1, 2.5 * C[1]) + Math.min(0.4, 6 * C[2]); /* Mac on 1413: a ball that looks half white carries coat 0.07, so the first scale (1.3 mm at coat 1) cut nothing */ if (H < 0.04) return null; const q = ball.q;
  return (dx, dz, d2, RB) => { const d = toLocal(q, dx, -Math.sqrt(RB * RB - d2), dz), a = d[0] * 2.7, b = d[1] * 2.7, c = d[2] * 2.7, n = 0.5 + 0.5 * Math.sin(a * 2.3 + 1.3 * Math.sin(b * 1.9 + 2)) * Math.sin(c * 2.1 + 1.7 * Math.sin(a * 1.7 + 5)); return H * (0.25 + Math.max(0, (n - 0.4) / 0.6)); }; }
export function makeLife(seed = 7) {
  return { dents: [], sc: [], coat: [0, 0, 0, 0] /* snow, mud, sand, wet */, frost: 0, age: [0, 0, 0] /* tarnish, verdigris, water marks */, stamps: [], sheds: [], acc: [0, 0, 0], accN: 0, rev: 0, redo: false, seed };
}
const rnd = (life) => (life.seed = (life.seed * 16807) % 2147483647) / 2147483647;
// a direction in the room, as the ball's own skin sees it
export function toLocal(q, x, y, z) { const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3];
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx]; }
function perp(d, w) { const k = d[0] * w[0] + d[1] * w[1] + d[2] * w[2]; const x = w[0] - d[0] * k, y = w[1] - d[1] * k, z = w[2] - d[2] * k, l = Math.hypot(x, y, z); if (l < 1e-4) return perp(d, [d[1], d[2], d[0] + 0.5]); return [x / l, y / l, z / l]; }

function dentAdd(life, q, wx, wy, wz, h, k = 0) { const d = toLocal(q, wx, wy, wz), D = life.dents; life.rev++;
  for (const o of D) if (o.k === k && o.d[0] * d[0] + o.d[1] * d[1] + o.d[2] * d[2] > (k === 0 ? 0.86 : 0.92)) { o.h = +Math.min(0.12, o.h + 0.6 * h).toFixed(4); return; } // the same blow on the same spot: the dent grows
  if (D.length >= NDN) { let m = 0, best = -2; D.forEach((o, i) => { const c = o.d[0] * d[0] + o.d[1] * d[1] + o.d[2] * d[2]; if (c > best) { best = c; m = i; } }); D[m].h = +Math.min(0.12, D[m].h + 0.5 * h).toFixed(4); return; } // nothing ever pops away
  D.push({ d: r3(d), k, h: +Math.min(0.12, h).toFixed(4) }); }
function scratchAdd(life, q, cw, sw, Ln, band, ty = 0, k = 1) { const d = toLocal(q, cw[0], cw[1], cw[2]), t = perp(d, toLocal(q, sw[0], sw[1], sw[2]));
  const s = { d: r3(d), t: r3(t), b: +band.toFixed(3), L: +Ln.toFixed(3), ty, sd: +(rnd(life) * 50).toFixed(2), k: +Math.min(1, k).toFixed(2) };
  life.sc.push(s); life.rev++; if (life.sc.length > 160) { let m = 0; life.sc.forEach((o, i) => { if (o.k < life.sc[m].k) m = i; }); life.sc.splice(m, 1); life.redo = true; } }
// a gold time polishes the ball a little: scratches fade, the deepest dent eases. Never wiped clean.
export function repair(life) { for (const s of life.sc) s.k = +(s.k * 0.85).toFixed(2); life.sc = life.sc.filter((s) => s.k > 0.08);
  let m = null; for (const d of life.dents) if (!m || d.h > m.h) m = d; if (m) m.h = +(m.h * 0.7).toFixed(4); life.dents = life.dents.filter((d) => d.h > 0.002); life.rev++; life.redo = true; }

// One step of the run. events = what happened in this step; vol = matter the ball pressed aside in this step (mm3).
export function lifeStep(life, run, events, from, dt, vol) { const b = run.ball, board = run.board, L = board.loose, A = board.water, C = life.coat, sp = Math.hypot(b.v.x, b.v.z), q = b.q;
  for (let n = from; n < events.length; n++) { const e = events[n];
    if (e.kind === 'hit') { const hit = e.speed, dx = e.nx, dz = e.nz, tg = e.slide;
      if (hit > 60 && life.dents.length) { const cd = toLocal(q, -dx, -0.05, -dz); let e = 0; for (const o of life.dents) if (o.d[0] * cd[0] + o.d[1] * cd[1] + o.d[2] * cd[2] > 0.9) e = Math.max(e, Math.min(1, o.h / 0.05)); /* the ball met the wall on a dent: a flat does not spring back like the round, and it throws the ball off line (robert Dec 28: 'damages on the ball will eventually affect the bounce'). A deep dent takes up to a third of the rebound and turns it by up to 25 degrees either way */
        if (e > 0) { const a = (rnd(life) - 0.5) * 0.87 * e, c = Math.cos(a), sn = Math.sin(a), k = 1 - 0.33 * e, vx = b.v.x, vz = b.v.z; b.v.x = (vx * c - vz * sn) * k; b.v.z = (vx * sn + vz * c) * k; } }
      if (hit > 110) scratchAdd(life, q, [-dx, -0.12, -dz], [b.v.x + 1e-3, 0, b.v.z], 0.22 + 0.5 * Math.min(1, tg / 300), 0.07 + 0.04 * rnd(life), tg > 120 && rnd(life) < 0.3 ? 3 : 0, 0.25 + 0.75 * Math.min(1, (hit - 110) / 400));
      if (hit > 205) dentAdd(life, q, -dx, -0.05, -dz, (0.008 + 0.03 * Math.min(1, (hit - 205) / 215)) * (0.55 + 0.9 * rnd(life)), 0); } /* panel Dec 29 on 0316: 'many flat coins, hammered penny': fewer (from 205, and a blow near an old dent deepens it), sizes vary */ /* measured Dec 29: the ball tops out near 270 mm/s on these boards, so the old mark of 320 meant a wall never dented it. From 190 (a hard, careless hit) a small flat, deeper with speed; the same spot hit again deepens */ // bronze barely gives on wood: only hard knocks flatten it
    if (e.kind === 'fell') { if (rnd(life) < 0.5) dentAdd(life, q, (rnd(life) - 0.5) * 0.6, -1, (rnd(life) - 0.5) * 0.6, 0.006 + 0.006 * rnd(life), 1); // the drop onto the box bottom
      scratchAdd(life, q, [(rnd(life) - 0.5) * 0.5, -1, (rnd(life) - 0.5) * 0.5], [rnd(life) - 0.5, 0, rnd(life) - 0.5], 0.3 + 0.3 * rnd(life), 0.12, 4, 0.35); } } // scuffed in the return chute
  if (b.contact && !b.hole && sp > 10 && life.dents.length) { const dn = toLocal(q, 0, -1, 0); for (const o of life.dents) { const c = o.d[0] * dn[0] + o.d[1] * dn[1] + o.d[2] * dn[2]; if (c > 0.96) { const sg = o.d[0] + o.d[2] > 0 ? 1 : -1, k = o.h * 60 * dt * sg; b.v.x += -b.v.z * k; b.v.z += b.v.x * k; b.v.x *= 1 - o.h * 4 * dt; b.v.z *= 1 - o.h * 4 * dt; } } } /* rolling over its own dent: the flat gives the ball a small sideways hitch and costs it a little speed, more for a deeper dent (0.03 deep at 100 mm/s: about 3 mm/s off line each turn) */
  // picking up and losing the stains
  const on = L && b.contact && !b.hole, kind = on ? L.kindAt(b.p.x, b.p.z) : null, ki = kind === 'snow' ? 0 : kind === 'mud' ? 1 : kind === 'sand' ? 2 : -1;
  const cold = board.level.cover && board.level.cover.mat === 'snow' ? 0.3 : 0; /* robert Dec 28: the bronze went grey "too fast". In snow levels the cold air rimes the ball lightly over ~40 s even off the snow; rolling in the snow rimes it fully in ~16 s; off the snow the frost melts in ~14 s */
  life.frost = ki === 0 ? Math.min(1, life.frost + dt / 16) : life.frost < cold ? Math.min(cold, life.frost + dt / 40) : Math.max(cold, life.frost - dt / 14);
  if (vol > 0 && ki >= 0) { const fg = ki === 0 ? Math.min(1, Math.max(0, (life.frost - 0.3) / 0.4)) : 1; /* on snow the ball rimes first; the rime grabs a thin layer of snow, and snow sticks to snow ever more easily */
    if (fg > 0) { if (ki === 0) C[0] = Math.min(0.85, C[0] + (vol * 0.000009 + sp * dt * 0.0004) * fg * (0.55 + 1.4 * C[0])); /* by the snow pressed aside and by the distance rolled: a slow ball in an old rut still gathers (Mac check Dec 28: no clumps in a minute on an open board) */ /* slow: a dusting after ~10 s of rolling, clumps after ~30 s, a snowball after a minute and more */ else C[ki] = Math.min(0.85, C[ki] + vol * (ki === 1 ? 0.00015 : 0.0004));
      life.acc[ki] += Math.min(0.35, vol * 0.02) * fg; } }
  if (++life.accN >= 8) { life.accN = 0; for (let k = 0; k < 3; k++) if (life.acc[k] > 0) { life.stamps.push([k, Math.min(0.35, life.acc[k]), +C[k].toFixed(3)]); life.acc[k] = 0; } } /* one press on the skin map per 8 steps (30 a second), not one per step: the picture repaints the map for each */
  if (ki === 0 && C[0] > 0.3 && sp > 8 && rnd(life) < dt * 1.3 * (C[0] - 0.15)) { life.stamps.push([0, -(0.65 + 0.3 * rnd(life)), +C[0].toFixed(3)]); C[0] *= 0.97; } /* a thick clump breaks off under the ball now and then and leaves thin snow there: thick here, thin there */
  const inWater = b.contact && !b.hole && ((L && L.puddle(b.p.x, b.p.z) > 0.5) || (A && A.depth(b.p.x, b.p.z) > (ki === 1 ? 0.6 : 0.15))); /* on mud a film of rain is not a wash: only real standing water (over 0.6 mm) counts, or the ball was 'in water' on most of the rainy mud board */
  if (ki === 1 && sp > 4 && !inWater) { C[1] = Math.min(0.9, C[1] + sp * dt * 0.001); life.acc[1] += sp * dt * 0.006; } /* robert Dec 28 night on 2254: 'mud on ball sucks. it should cover more the ball ... the ball can't stay shiny that long'. Mud now also sticks by the distance rolled in it, in an old rut too: a film after about 20 mm, well covered after a board's length (it only gathered where the ball pressed fresh mud aside)  Not in water: there the wash must win, or a fast pass through a puddle no longer cleaned the ball (Mac on 0006) */
  if (inWater) { const w = Math.exp(-(0.02 + 6 * Math.min(1, sp / 150) ** 2) * dt); /* Mac on 0028: 1.5 a second at full speed took a third of the coat in a 0.3 s pass through a puddle, which did not read as a wash. 6 a second: a fast pass leaves about a sixth (75 mm/s: 1.5 a second, 25: .19) */ /* Mac on 2236: with .2 at rest the coat still went in about 5 s on the rainy mud board, where there is water under the ball nearly everywhere. Still water hardly takes mud off; it is the ball's speed through it that scrubs (25 mm/s: .06 a second, 75: .39, 150 and more: 1.5) */ /* robert Dec 28 night on 2016: mud coating the ball and water washing it were 'a constant battle'. Standing or creeping in water now only soaks the coat off slowly (half gone in 3.5 s); rolling through at speed scrubs it as before (was 1.5 a second at any speed) */ C[0] *= w; C[1] *= w; C[2] *= w; C[3] = 1; } /* water washes the rest and leaves it wet */
  C[0] = Math.max(0, C[0] - dt * (cold ? (ki === 0 ? 0 : 0.004) : 0.03)); /* in the cold the snow stays on; in the warm it melts in half a minute */ C[2] = Math.max(0, C[2] - dt * (0.01 + sp * 0.0004)); C[1] = Math.max(0, C[1] - dt * 0.004);
  life.ice = Math.max(0, Math.min(1, (life.ice || 0) + (C[0] > 0.3 ? dt / 45 : -dt / 10))); /* snow that stays on the ball slowly sets to ice: the thick white layer greys toward the rime under it (robert Dec 28 night: 'to signify the layer is crystallizing to the ball') */
  if (A && A.rainK > 0.05) C[3] = Math.max(C[3], 0.85 * A.rainK); /* the rain keeps the ball wet */
  const w0 = C[3]; C[3] = Math.max(0, C[3] - dt * (1 + 1.5 * Math.min(1, sp / 100)) / 16); /* dries in ~16 s at rest, ~6 s rolling fast */
  if (ki === 2 && sp > 6 && rnd(life) < dt * sp / 25) scratchAdd(life, q, [(rnd(life) - 0.5) * 0.5, -1, (rnd(life) - 0.5) * 0.5], [b.v.x, 0, b.v.z], 0.2 + 0.2 * rnd(life), 0.05 + 0.05 * rnd(life), 0, 0.1 + 0.08 * rnd(life)); /* the floor marks the ball: sand scours it. A faint scratch along the roll about every 25 mm rolled in sand (the ball is slow there); together they take the mirror off the bronze where it has run in sand. Faint ones are the first to go when the skin is full, so wall scars outlast them */
  life.age[2] = Math.max(0, Math.min(1, life.age[2] + (w0 - C[3]) * 0.6 - (b.contact ? sp * dt / 500 : 0))); /* drying leaves water marks; rolling rubs them off */
  if (b.contact && sp > 30 && rnd(life) < dt * 3) { const cov = board.level.cover ? ['snow', 'mud', 'sand'].indexOf(board.level.cover.mat) : -1; for (let k = 0; k < 3; k++) if (k !== ki && k !== cov) life.sheds.push([k, 0.3 + 0.25 * rnd(life)]); } /* never the board's own cover: in a packed rut or a puddle the ground reports no mud under the ball, and the mud coat broke off within 2 s of slow rolling on a mud board (Mac on 2159) */ /* rolling on clean wood the thinnest clumps break off first */
  if (life.stamps.length > 64) life.stamps.length = 0; if (life.sheds.length > 64) life.sheds.length = 0; /* with no picture to draw them, nothing piles up */
}
