// The ice sheet of one board, painted once when the board is made (robert's targets, Dec 29: "i want something like these
// images"; the look computed per point from noise stayed "ruler-like even cracks, pale flat colour, snow like spray paint" on the
// Mac after five rounds). Here the sheet is made the way it forms:
//   the ice     dark steel blue where it froze clear, pale where it froze cloudy, long frost streaks lying slantwise
//   cracks      grown as fractures: each starts at a stress point (a hole, a wall end, the frame), runs in jagged steps, throws
//               thinner branches and stops at another crack. A bruised white edge here and there, a shadow below: thickness
//   snow        a height, heaped at the foot of every wall, deeper in corners, lit from the sun's side so a heap has a flank
// Plain arithmetic on arrays (no canvas filters: Safari has none), the same sheet for the same board every time.
// Returns { data: Uint8Array RGBA (sRGB colour; alpha = snow), w, h }, row 0 at z = -H/2.

const PK = 6; // points per mm

export function paintIce(board) {
  const { W, H } = board, w = Math.round(W * PK), h = Math.round(H * PK), n = w * h;
  let sd = 1234567; for (const o of board.holes) sd = (sd * 31 + Math.round(o.x * 10) * 7 + Math.round(o.z * 10)) | 0; for (const q of board.walls) sd = (sd * 31 + Math.round(q.x0 * 10) + Math.round(q.z1 * 10) * 3) | 0;
  const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gau = () => (rnd() + rnd() + rnd() - 1.5) * 1.15, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hs = (i, j) => { let t = (i * 374761393 + j * 668265263 + 1013904223) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hs(i, j), b = hs(i + 1, j), c = hs(i, j + 1), d = hs(i + 1, j + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };

  // 1. how the ice froze: tone 0 (clear, dark) .. 1 (cloudy, pale)
  const tone = new Float32Array(n);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i / PK, z = j / PK, u = (x + z) * .707, v = (z - x) * .707;
    const wx = x + 9 * vn(x * .05 + 3, z * .05), wz = z + 9 * vn(x * .05, z * .05 + 7);
    const cloud = sm(.42, .78, vn(wx * .028 + 5, wz * .028) * .55 + vn(wx * .07 + 9, wz * .07) * .3 + vn(x * .2, z * .2 + 2) * .15);
    const streak = sm(.05, 1., .5 + .5 * Math.sin(v * .2 + 5 * vn(x * .022 + 1, z * .022) + 2 * vn(u * .01, 3))) * sm(.2, .8, vn(u * .016 + 4, v * .05 + 2)) * (.7 + .3 * vn(u * .04, v * .4 + 8)); /* long pale bands slantwise: wind-packed frost */
    tone[j * w + i] = .3 + .1 * cloud + .5 * streak + .06 * (vn(x * .35, z * .35) - .5); }

  // 2. cracks: grown, then drawn as a sharp line (lin), a soft bruise (bru) and a shadow lying below (shd)
  const dst = new Float32Array(n), lin = new Float32Array(n), bru = new Float32Array(n), shd = new Float32Array(n), occ = new Int16Array(Math.ceil(W) * Math.ceil(H)), OW = Math.ceil(W), deep = new Float32Array(n); let segs = [];
  const stamp = (A, x0, z0, x1, z1, hw, soft, amt) => { const m = hw + soft * 2.2, i0 = Math.max(0, Math.floor((Math.min(x0, x1) - m) * PK)), i1 = Math.min(w - 1, Math.ceil((Math.max(x0, x1) + m) * PK)), j0 = Math.max(0, Math.floor((Math.min(z0, z1) - m) * PK)), j1 = Math.min(h - 1, Math.ceil((Math.max(z0, z1) + m) * PK)), dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1e-6;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + .5) / PK - x0, pz = (j + .5) / PK - z0, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l2)), d = Math.hypot(px - t * dx, pz - t * dz) - hw, v = d <= 0 ? amt : amt * Math.exp(-d * d / (2 * soft * soft)), k = j * w + i; if (v > A[k]) A[k] = v; } };
  const stampD = (x0, z0, x1, z1, hw, cap = 1) => { const m = hw + 1.5, i0 = Math.max(0, Math.floor((Math.min(x0, x1) - m) * PK)), i1 = Math.min(w - 1, Math.ceil((Math.max(x0, x1) + m) * PK)), j0 = Math.max(0, Math.floor((Math.min(z0, z1) - m) * PK)), j1 = Math.min(h - 1, Math.ceil((Math.max(z0, z1) + m) * PK)), dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1e-6;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + .5) / PK - x0, pz = (j + .5) / PK - z0, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l2)), v = Math.min(cap, 1 - Math.max(0, Math.hypot(px - t * dx, pz - t * dz) - hw) / 1.5), k = j * w + i; if (v > dst[k]) dst[k] = v; } }; /* how far the nearest break is (1 on it, 0 from 1.5 mm): the shader cuts a razor line from it and reads it again deeper down for the sheet of the break */
  // 2a. plates: the sheet broke into angular slabs (Mac on 2027: 'targets fracture angularly into plates with bright edges of varying width and a few broad white planes'). Each slab lies a little out of level, so each catches the sky differently (tilt, read by the shader)
  const tilt = new Uint8Array(n * 4), CELL = 24, seed = (ci, cj) => [(ci + .15 + .7 * hs(ci * 7 + 3, cj * 13 + 1)) * CELL, (cj + .15 + .7 * hs(ci * 5 + 11, cj * 3 + 7)) * CELL];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x0 = i / PK, z0 = j / PK, x = x0 + 2.2 * (vn(x0 * .11, z0 * .11) - .5), z = z0 + 2.2 * (vn(x0 * .11 + 9, z0 * .11 + 4) - .5), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let f1 = 1e9, f2 = 1e9, a1 = 0, b1 = 0, a2 = 0, b2 = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const [sx, sz] = seed(ci + di, cj + dj), d = Math.hypot(x - sx, z - sz); if (d < f1) { f2 = f1; a2 = a1; b2 = b1; f1 = d; a1 = ci + di; b1 = cj + dj; } else if (d < f2) { f2 = d; a2 = ci + di; b2 = cj + dj; } }
    const k = j * w + i, e = (f2 - f1) * .5, pair = hs((a1 + a2) * 31 + a1 * a2, (b1 + b2) * 17 + b1 * b2 + 5), on = pair > .22 ? 1 : 0, wd = (.03 + .26 * pair * pair * pair) * (.4 + 1.3 * vn(x0 * .13 + pair * 40, z0 * .13)); /* each break has its own weight: a hair, or a gaping one */
    if (on) { const dv = 1 - Math.max(0, e - wd * .35) / 1.5; if (dv > dst[k]) dst[k] = dv; const l = sm(wd + .24, wd * .5, e) * (.5 + .5 * pair); /* never thinner than the picture's own points: thin breaks came out as stairs (Mac on 2108) */ if (l > lin[k]) lin[k] = l; const b = sm(wd + .25 + .9 * pair * pair, wd, e) * (.06 + .22 * pair * pair) * (.4 + 1.2 * vn(x0 * .4 + 3, z0 * .4)); if (b > bru[k]) bru[k] = b; if (wd > .3) { const g = sm(wd * .4, 0, e) * .9; if (g > shd[k]) shd[k] = g; } const ks = Math.min(h - 1, j + 5) * w + Math.min(w - 1, i + 3), sv = sm(wd + .5, wd * .3, e) * .6; if (sv > shd[ks]) shd[ks] = sv; }
    const frosted = hs(a1 * 3 + 2, b1 * 5 + 9) > .78 ? 1 : 0; if (frosted) tone[k] += .07; /* a slab that froze white */
    tilt[k * 4] = Math.round(255 * hs(a1 * 11 + 1, b1 * 7 + 3)); tilt[k * 4 + 1] = Math.round(255 * hs(a1 * 13 + 5, b1 * 17 + 2)); tilt[k * 4 + 2] = frosted * 255; tilt[k * 4 + 3] = 255; }
  let id = 0; const grow = (x, z, a, len, wd, depth) => { const me = ++id, a0 = a, ph = rnd() * 50; let done = 0, steps = 0;
    while (done < len) { const st = .9 + 2.6 * rnd(); a += gau() * .16 - (a - a0) * .1; if (rnd() < .07) a += (rnd() < .5 ? -1 : 1) * (.45 + .5 * rnd()); /* a kink: ice breaks along its grain, then jumps */
      const nx = x + Math.cos(a) * st, nz = z + Math.sin(a) * st; if (nx < .5 || nx > W - .5 || nz < .5 || nz > H - .5) break;
      const oc = Math.floor(nz) * OW + Math.floor(nx), hit = occ[oc] && occ[oc] !== me && steps > 2;
      const tp = Math.min(1, (len - done) / (len * .35)), ww = wd * (.3 + .7 * tp) * (.35 + 1.9 * sm(.3, .8, vn(done * .09 + ph, me * 1.7))); /* a hair here, gaping there */ segs.push([x, z, nx, nz, ww, depth]);
      if (!occ[oc]) occ[oc] = me; x = nx; z = nz; done += st; steps++; if (hit) break; /* it ran into an older crack and ends there */
      if (depth < 2 && rnd() < (depth ? .025 : .05)) grow(x, z, a + (rnd() < .5 ? -1 : 1) * (.5 + .7 * rnd()), len * (.25 + .3 * rnd()), wd * .6, depth + 1); } };
  const X = (x) => x + W / 2, Z = (z) => z + H / 2, big = Math.max(3, Math.round(W * H / 2600));
  for (let k = 0; k < big; k++) { const side = Math.floor(rnd() * 4), t = rnd(); const [x, z, a] = k % 3 ? [4 + rnd() * (W - 8), 4 + rnd() * (H - 8), rnd() * 6.283] : side === 0 ? [1, t * H, 0] : side === 1 ? [W - 1, t * H, Math.PI] : side === 2 ? [t * W, 1, Math.PI / 2] : [t * W, H - 1, -Math.PI / 2]; /* hairlines inside the plates */ grow(x, z, a + gau() * .6, 14 + 30 * rnd(), .1, 1); } /* the long breaks: frame to frame */
  for (const o of board.holes) if (!o.end && rnd() < .18) { const a = rnd() * 6.283; grow(X(o.x) + Math.cos(a) * (o.r + .3), Z(o.z) + Math.sin(a) * (o.r + .3), a, 12 + 30 * rnd(), .15, 1); } /* thin ice over a hole pulls on the sheet round it */
  for (const q of board.walls) if (!q.outer && !q.soft) { const lx = q.x1 - q.x0 > q.z1 - q.z0; for (const e of [0, 1]) if (rnd() < .2) { const x = lx ? (e ? q.x1 + .3 : q.x0 - .3) : (q.x0 + q.x1) / 2, z = lx ? (q.z0 + q.z1) / 2 : (e ? q.z1 + .3 : q.z0 - .3), a = (lx ? (e ? 0 : Math.PI) : (e ? Math.PI / 2 : -Math.PI / 2)) + gau() * .7; grow(X(x), Z(z), a, 10 + 26 * rnd(), .14, 1); } } /* a wall end is a wedge in the ice */
  for (let k = 0, m = Math.max(1, Math.round(W * H / 9000)); k < m; k++) { const x = 6 + rnd() * (W - 12), z = 6 + rnd() * (H - 12), rays = 4 + Math.floor(rnd() * 3), a0 = rnd() * 6.283; for (let r = 0; r < rays; r++) grow(x, z, a0 + r * 6.283 / rays + gau() * .45, 3 + 8 * rnd(), .22, 2); stamp(bru, x, z, x + .01, z, .5, .9, .8); } /* a star: something struck the sheet here */
  for (const s of segs) { const [x0, z0, x1, z1, ww, dp] = s, st = (dp ? .6 : .9) * (.65 + .35 * rnd()), l = Math.hypot(x1 - x0, z1 - z0) || 1, px = -(z1 - z0) / l, pz = (x1 - x0) / l;
    stamp(shd, x0 + .5, z0 + .8, x1 + .5, z1 + .8, ww * .4, .4, .75 * st);
    if (ww > .42) { const e = ww * .5; stamp(lin, x0 + px * e, z0 + pz * e, x1 + px * e, z1 + pz * e, .06, .08, st); stamp(lin, x0 - px * e, z0 - pz * e, x1 - px * e, z1 - pz * e, .05, .07, st * .8); stamp(shd, x0, z0, x1, z1, ww * .25, .1, .9); stamp(bru, x0, z0, x1, z1, e, .45, .3); } /* a gaping break: two bright broken edges and the dark of the gap between them */
    else stamp(lin, x0, z0, x1, z1, ww * .3, .06, st); if (ww > .42) { const e = ww * .5; stampD(x0 + px * e, z0 + pz * e, x1 + px * e, z1 + pz * e, .02); stampD(x0 - px * e, z0 - pz * e, x1 - px * e, z1 - pz * e, .02); } else stampD(x0, z0, x1, z1, ww * .22, .905); /* a hairline: a line at the surface only. Only the plate breaks and the gaping ones stand as sheets in the ice (Mac on 2316: eight to ten ribbons tangled round the finish) */
    stamp(bru, x0, z0, x1, z1, 0, .16, .1);
    if (rnd() < .28) { const o = (rnd() < .5 ? -1 : 1) * (.25 + .8 * rnd()), t = rnd(), cx = x0 + (x1 - x0) * t + px * o, cz = z0 + (z1 - z0) * t + pz * o; stamp(bru, cx, cz, cx + px * .4 * rnd(), cz + pz * .4 * rnd(), .05, .2 + .35 * rnd(), .35 + .45 * rnd()); } } /* crushed white chips along the edge */
  { const main = segs; segs = []; occ.fill(0); for (let k = 0, m = Math.max(2, Math.round(W * H / 3500)); k < m; k++) grow(4 + rnd() * (W - 8), 4 + rnd() * (H - 8), rnd() * 6.283, 25 + 45 * rnd(), .3, 1); /* older breaks, healed over: seen down in the ice, soft and out of focus */
    for (const [x0, z0, x1, z1, ww] of segs) stamp(deep, x0 + 1.1, z0 + 1.6, x1 + 1.1, z1 + 1.6, ww * .3, .5, .55); segs = main; }
  // 3. snow: a height from how near the wood is, heaped unevenly
  const snow = new Float32Array(n), near = new Float32Array(n), inner = board.walls.filter((q) => !q.outer && !q.soft);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / PK - W / 2, z = (j + .5) / PK - H / 2; let e1 = Math.exp(-(W / 2 - Math.abs(x)) / 2.2), e2 = Math.exp(-(H / 2 - Math.abs(z)) / 2.2); if (e2 > e1) { const t = e1; e1 = e2; e2 = t; }
    for (const q of inner) { const ax = Math.max(q.x0 - x, x - q.x1, 0), az = Math.max(q.z0 - z, z - q.z1, 0), d = Math.hypot(ax, az); if (d > 14) continue; const lx = q.x1 - q.x0 > q.z1 - q.z0, past = lx ? ax : az, e = .9 * Math.exp(-d / 1.9) * Math.exp(-past * 1.2); /* nothing piles round a wall's end: the wind takes it */ if (e > e1) { e2 = e1; e1 = e; } else if (e > e2) e2 = e; }
    const gx = x + W / 2, gz = z + H / 2, run = sm(.38, .72, .6 * vn(gx * .06 + 31, gz * .06) + .4 * vn(gx * .17, gz * .17 + 9)), F = e1 * (.25 + 1.2 * run) + 2.4 * Math.sqrt(e1 * e2) * (.6 + .4 * run); /* thin along a run, and gone in stretches; deep where two walls make a corner */
    const t = F - .5 + .1 * (vn(gx * .45, gz * .45 + 5) - .5);
    snow[j * w + i] = t; near[j * w + i] = F; }

  // 4. bubbles: air caught as the water froze, in clouds and short strings (the shader floats them at several depths)
  const bub = new Float32Array(n);
  for (let c = 0, m = Math.max(4, Math.round(W * H / 500)); c < m; c++) { const cx = rnd() * W, cz = rnd() * H, sp = 2 + 6 * rnd() * rnd(), cnt = 4 + Math.floor(16 * rnd() * rnd()), str = rnd() < .3, a = rnd() * 6.283;
    for (let b = 0; b < cnt; b++) { const x = str ? cx + Math.cos(a) * b * .7 + gau() * .3 : cx + gau() * sp, z = str ? cz + Math.sin(a) * b * .7 + gau() * .3 : cz + gau() * sp, r = .12 + .5 * rnd() * rnd(); stamp(bub, x, z, x + .01, z, r, .1, .35 + .45 * rnd()); stamp(bub, x - r * .3, z - r * .35, x - r * .3 + .01, z - r * .35, r * .25, .05, 1); } } /* each a pale bead with a bright glint up-left */

  // 5. the pictures the shader reads. data: R cracks at the surface, G frost (how cloudy the ice froze, and rime reaching out from the snow), B bubbles, A snow.
  //    tilt: R,G how each plate leans, B how the snow is lit (the sun stands up-left: a heap's flank facing it is bright, the far flank blue)
  const data = new Uint8Array(n * 4), by = (v) => Math.round(255 * Math.max(0, Math.min(1, v)));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = i / PK, z = j / PK;
    const fr = Math.min(1, Math.max(0, tone[k]) + .35 * sm(.03, .5, near[k])); /* Mac on 2059: square 3-4 point blocks all over the frost: the rime's reach was cut from a height that carried fine noise. It now follows the plain nearness to wood */
    let a = 0, lit = .6; const sn = snow[k]; if (sn > -.36) { const sx = snow[k + (i < w - 1 ? 1 : 0)] - snow[k - (i > 0 ? 1 : 0)], sz = snow[k + (j < h - 1 ? w : 0)] - snow[k - (j > 0 ? w : 0)], hgt = Math.min(1, Math.max(0, sn) * 1.5);
      lit = Math.max(0, Math.min(1, .62 + (sx * .6 + sz * .8) * PK * .9 * (1 - .5 * hgt))) * (.96 + .04 * vn(x * 5, z * 5));
      const body = sm(-.04, .75, sn) * (.82 + .18 * sm(.2, .6, sn)), pw = hs(i * 5 + 3, j * 3 + 11) * .75 + vn(x * .6, z * .6) * .25; a = Math.max(body, sm(-.34, .2, sn) * sm(.8 - .7 * sm(-.3, .2, sn), .96, pw + .2 * sm(-.1, .2, sn))); } /* the heap itself, then powder thinning out over the ice in grains */
    data[k * 4] = by(dst[k]); data[k * 4 + 1] = by(Math.max(fr, bru[k] * .9)); data[k * 4 + 2] = by(bub[k]); data[k * 4 + 3] = by(a); tilt[k * 4 + 2] = by(lit); }
  return { data, tilt, w, h };
}
