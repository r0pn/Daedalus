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
    const streak = sm(.15, .95, .5 + .5 * Math.sin(v * .2 + 5 * vn(x * .022 + 1, z * .022) + 2 * vn(u * .01, 3))) * sm(.3, .7, vn(u * .016 + 4, v * .05 + 2)) * (.7 + .3 * vn(u * .04, v * .4 + 8)); /* long pale bands slantwise: wind-packed frost */
    tone[j * w + i] = .24 + .28 * cloud + .5 * streak + .07 * (vn(x * .9, z * .9) - .5) + .04 * (vn(x * 3.1, z * 3.1) - .5); }

  // 2. cracks: grown, then drawn as a sharp line (lin), a soft bruise (bru) and a shadow lying below (shd)
  const lin = new Float32Array(n), bru = new Float32Array(n), shd = new Float32Array(n), occ = new Int16Array(Math.ceil(W) * Math.ceil(H)), OW = Math.ceil(W), segs = [];
  const stamp = (A, x0, z0, x1, z1, hw, soft, amt) => { const m = hw + soft * 2.2, i0 = Math.max(0, Math.floor((Math.min(x0, x1) - m) * PK)), i1 = Math.min(w - 1, Math.ceil((Math.max(x0, x1) + m) * PK)), j0 = Math.max(0, Math.floor((Math.min(z0, z1) - m) * PK)), j1 = Math.min(h - 1, Math.ceil((Math.max(z0, z1) + m) * PK)), dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1e-6;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + .5) / PK - x0, pz = (j + .5) / PK - z0, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l2)), d = Math.hypot(px - t * dx, pz - t * dz) - hw, v = d <= 0 ? amt : amt * Math.exp(-d * d / (2 * soft * soft)), k = j * w + i; if (v > A[k]) A[k] = v; } };
  let id = 0; const grow = (x, z, a, len, wd, depth) => { const me = ++id; let done = 0, steps = 0;
    while (done < len) { const st = 2 + 5 * rnd(); a += gau() * .11; if (rnd() < .1) a += (rnd() < .5 ? -1 : 1) * (.45 + .5 * rnd()); /* a kink: ice breaks along its grain, then jumps */
      const nx = x + Math.cos(a) * st, nz = z + Math.sin(a) * st; if (nx < .5 || nx > W - .5 || nz < .5 || nz > H - .5) break;
      const oc = Math.floor(nz) * OW + Math.floor(nx), hit = occ[oc] && occ[oc] !== me && steps > 2;
      const tp = Math.min(1, (len - done) / (len * .35)), ww = wd * (.45 + .55 * tp) * (.7 + .6 * rnd()); segs.push([x, z, nx, nz, ww, depth]);
      if (!occ[oc]) occ[oc] = me; x = nx; z = nz; done += st; steps++; if (hit) break; /* it ran into an older crack and ends there */
      if (depth < 2 && rnd() < (depth ? .04 : .07)) grow(x, z, a + (rnd() < .5 ? -1 : 1) * (.5 + .7 * rnd()), len * (.25 + .3 * rnd()), wd * .6, depth + 1); } };
  const X = (x) => x + W / 2, Z = (z) => z + H / 2, big = Math.max(3, Math.round(W * H / 2600));
  for (let k = 0; k < big; k++) { const side = Math.floor(rnd() * 4), t = rnd(); const [x, z, a] = side === 0 ? [1, t * H, 0] : side === 1 ? [W - 1, t * H, Math.PI] : side === 2 ? [t * W, 1, Math.PI / 2] : [t * W, H - 1, -Math.PI / 2]; grow(x, z, a + gau() * .6, 60 + 90 * rnd(), .2, 0); } /* the long breaks: frame to frame */
  for (const o of board.holes) if (!o.end && rnd() < .6) { const a = rnd() * 6.283; grow(X(o.x) + Math.cos(a) * (o.r + .3), Z(o.z) + Math.sin(a) * (o.r + .3), a, 12 + 30 * rnd(), .15, 1); } /* thin ice over a hole pulls on the sheet round it */
  for (const q of board.walls) if (!q.outer && !q.soft) { const lx = q.x1 - q.x0 > q.z1 - q.z0; for (const e of [0, 1]) if (rnd() < .55) { const x = lx ? (e ? q.x1 + .3 : q.x0 - .3) : (q.x0 + q.x1) / 2, z = lx ? (q.z0 + q.z1) / 2 : (e ? q.z1 + .3 : q.z0 - .3), a = (lx ? (e ? 0 : Math.PI) : (e ? Math.PI / 2 : -Math.PI / 2)) + gau() * .7; grow(X(x), Z(z), a, 10 + 26 * rnd(), .14, 1); } } /* a wall end is a wedge in the ice */
  for (let k = 0, m = Math.max(1, Math.round(W * H / 6000)); k < m; k++) { const x = 6 + rnd() * (W - 12), z = 6 + rnd() * (H - 12), rays = 5 + Math.floor(rnd() * 4), a0 = rnd() * 6.283; for (let r = 0; r < rays; r++) grow(x, z, a0 + r * 6.283 / rays + gau() * .25, 4 + 9 * rnd(), .13, 2); stamp(bru, x, z, x + .01, z, .5, .9, .8); } /* a star: something struck the sheet here */
  for (const s of segs) { const [x0, z0, x1, z1, ww, dp] = s, st = (dp ? .5 : .85) * (.6 + .4 * rnd()); stamp(lin, x0, z0, x1, z1, ww * .2, .07, st); stamp(shd, x0 + .5, z0 + .8, x1 + .5, z1 + .8, ww * .3, .45, .7 * st); if (rnd() < .16) stamp(bru, x0, z0, x1, z1, .05, .3 + .8 * rnd() * rnd(), .25 + .4 * rnd()); else stamp(bru, x0, z0, x1, z1, 0, .2, .12); }

  // 3. snow: a height from how near the wood is, heaped unevenly
  const snow = new Float32Array(n), inner = board.walls.filter((q) => !q.outer && !q.soft);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) / PK - W / 2, z = (j + .5) / PK - H / 2; let F = Math.exp(-(W / 2 - Math.abs(x)) / 2.4) + Math.exp(-(H / 2 - Math.abs(z)) / 2.4);
    for (const q of inner) { const d = Math.hypot(Math.max(q.x0 - x, x - q.x1, 0), Math.max(q.z0 - z, z - q.z1, 0)); if (d < 14) F += .8 * Math.exp(-d / 2); }
    const gx = x + W / 2, gz = z + H / 2, amp = .35 + 1.15 * sm(.2, .8, .6 * vn(gx * .05 + 31, gz * .05) + .4 * vn(gx * .13, gz * .13 + 9)) , t = F * amp - .5 + .1 * (vn(gx * 1.3, gz * 1.3 + 5) - .5) + .05 * (vn(gx * 4, gz * 4) - .5);
    snow[j * w + i] = t; }

  // 4. the picture
  const data = new Uint8Array(n * 4), mix = (a, b, t) => a + (b - a) * t, C0 = [.27, .33, .41], C1 = [.53, .6, .67], C2 = [.84, .88, .91];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = i / PK, z = j / PK; let t = Math.max(0, Math.min(1, tone[k]));
    t = Math.min(1, t + .3 * sm(-.16, 0, snow[k])); /* frost reaching out from the snow's edge */
    let c = t < .5 ? C0.map((v, q) => mix(v, C1[q], t * 2)) : C1.map((v, q) => mix(v, C2[q], t * 2 - 2 + 1));
    const sh = shd[k] * (1 - lin[k]); c = c.map((v, q) => v * (1 - .38 * sh) + [.0, .01, .03][q] * sh); /* the crack's own shadow down in the ice */
    const b = bru[k]; c = c.map((v) => mix(v, .93, b * .75)); const l = lin[k]; c = [mix(c[0], .95, l * .92), mix(c[1], .97, l * .92), mix(c[2], 1, l * .92)];
    if (hs(i * 3 + 1, j * 7 + 2) > .9988) c = c.map((v) => mix(v, .96, .3 + .5 * hs(i, j))); /* specks */
    let a = 0; const s = snow[k]; if (s > -.02) { const sx = snow[k + (i < w - 1 ? 1 : 0)] - snow[k - (i > 0 ? 1 : 0)], sz = snow[k + (j < h - 1 ? w : 0)] - snow[k - (j > 0 ? w : 0)];
      const hgt = Math.min(1, Math.max(0, s) * 1.5), lit = Math.max(0, Math.min(1, .62 + (sx * .6 + sz * .8) * PK * .9 * (1 - .5 * hgt))) /* the sun stands up-left: a heap's flank facing it is bright, the far flank blue */, g = .96 + .04 * vn(x * 5, z * 5);
      const sc = [mix(.6, .97, lit) * g, mix(.68, .975, lit) * g, mix(.8, .985, lit) * g]; a = sm(-.02, .1, s); c = c.map((v, q) => mix(v, sc[q], a)); }
    data[k * 4] = Math.round(255 * Math.max(0, Math.min(1, c[0]))); data[k * 4 + 1] = Math.round(255 * Math.max(0, Math.min(1, c[1]))); data[k * 4 + 2] = Math.round(255 * Math.max(0, Math.min(1, c[2]))); data[k * 4 + 3] = Math.round(255 * a); }
  return { data, w, h };
}
