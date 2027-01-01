// What the ball throws up as it rolls and knocks (robert Dec 29: the mud spray was 'too cartoony and static'; 'discreet
// splatters', 'liquid', 'no scale exaggerated'; then water, sand and snow, each behaving its own way).
// One list of small bodies, five kinds, one rule each:
//   mud    thick: a few strands squeezed out at the flanks of the ball that stretch, neck and break into beads, and fine
//          beads flung off the turning ball where its skin leaves the ground (speed there = spin x radius). A dent carries
//          a clot round and lets it go in one go. On wood a bead leaves a wet mark; in the mud it is gone.
//   water  thin: many small drops in two side sheets and a fine mist behind, faster and higher, gone sooner.
//   sand   dry grains: no strands; a low fan pushed ahead and aside, each grain bounces once, rolls and lies still.
//   snow   powder that the air holds: it billows, drifts and sinks slowly; now and then a clump that bursts where it lands.
// Sizes stay small beside the 11 mm ball: beads 0.2 to 0.6 mm across, a tongue of mud about 1 mm wide at its root,
// thinning as it draws out (tried at 0.1 to 0.3 mm first: one or two pixels on the phone, nothing was seen). The fall is slowed (g below, about a quarter of the real
// pull) because a real drop this small is up and down in one frame. Its dice are its own, so a run repeats.
// The picture is view/sprayView.js (the bodies) and view/stainView.js (the marks on wood).
export const NP = 1100;
export const MUD = 0, WATER = 1, SAND = 2, SNOW = 3, CLUMP = 4;
//            pull mm/s2, air drag 1/s, how long it may live s
const KIND = [{ g: 1700, drag: 0.8, life: 2 }, { g: 3400, drag: 1.6, life: 2 }, { g: 5200, drag: 2.2, life: 2 }, { g: 620, drag: 12, life: 0.55 }, { g: 3600, drag: 1.2, life: 2 }];
const FACE = 0.4; // a mark on a wall's face is kept at: foot + out x (0.3 + height x FACE); the view folds it back up

export function makeSpray(board) {
  let sd = 4711, strand = 0; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, sym = () => rnd() * 2 - 1;
  const S = { ps: [], marks: [], mk: 0, t: 0, acc: {}, fired: [] }, P = S.ps;
  const put = (k, x, y, z, vx, vy, vz, r, s = 0, mu = 0, gy = y - 0.3) => { if (P.length >= NP) return null; const d = { k, x, y, z, vx, vy, vz, r, s, mu, age: 0, gy, cut: 0, st: 0, sd: rnd(), life: KIND[k].life * (0.6 + 0.4 * rnd()) }; P.push(d); return d; };
  // a strand: n beads leave one spot, each a little slower than the one before, so the thread draws out and breaks
  const thread = (k, n, x, y, z, vx, vy, vz, r, spread, mu, gy) => { const id = ++strand; for (let j = 0; j < n; j++) { const f = 1 - spread * j / Math.max(1, n - 1); const w = 0.012 * Math.hypot(vx, vz); put(k, x, y, z, vx * f + w * sym(), vy * (1 - 0.5 * spread * j / Math.max(1, n - 1)), vz * f + w * sym(), r * (1 - 0.74 * (j / Math.max(1, n - 1)) ** 0.7) * (0.94 + 0.12 * rnd()), id, mu, gy); } };
  // a mark where something landed on wood. ax: 0 on a top or the floor; 1 / -1 on a face looking along +x / -x; 2 / -2 along +z / -z
  const mark = (x, y, z, ax, r, th, wet, dx = 0, dz = 0, len = 0) => { S.marks.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), ax, +r.toFixed(3), +th.toFixed(2), +wet.toFixed(2), +dx.toFixed(2), +dz.toFixed(2), +len.toFixed(2), +rnd().toFixed(3)]); S.mk++; if (S.marks.length > 400) S.marks.shift(); };
  const take = (key, n) => { const a = (S.acc[key] || 0) + n, w = Math.floor(a); S.acc[key] = a - w; return w; };
  const ground = (x, z) => board.heightAt(x, z);
  const rotq = (q, x, y, z) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; };

  // the mud lets go of a sunk ball (the lurch): a crown of mud thrown up round it, most of it behind, in strands that draw out and fall back (studio Jan 1: 'make the lurch answer back: a wet pop, a small splash of mud')
  S.pop = (ball) => { const x = ball.p.x, z = ball.p.z, R = ball.r, sp = Math.hypot(ball.v.x, ball.v.z), ux = sp > 1 ? ball.v.x / sp : 0, uz = sp > 1 ? ball.v.z / sp : 1, k = R / 5.6;
    for (let n = 0; n < 22; n++) { const an = Math.atan2(-uz, -ux) + sym() * 2.8, c = Math.cos(an), sn = Math.sin(an), q = R * (0.55 + 0.25 * rnd()), px = x + c * q, pz = z + sn * q, out = (70 + 120 * rnd()) * Math.sqrt(k);
      thread(MUD, 6 + Math.floor(5 * rnd()), px, ground(px, pz) + 0.1, pz, c * out, (130 + 160 * rnd()) * Math.sqrt(k), sn * out, (0.75 + 0.6 * rnd() ** 2) * k, 0.3, 0); } /* Mac on 0148: the first crown was 'tiny, easy to miss at phone size': twice the strands, fatter, thrown higher and wider */
    for (let n = 0; n < 30; n++) { const an = rnd() * 6.2832, c = Math.cos(an), sn = Math.sin(an), out = 50 + 170 * rnd(); put(MUD, x + c * R * 0.6, ground(x + c * R * 0.6, z + sn * R * 0.6) + 0.1, z + sn * R * 0.6, c * out, 60 + 170 * rnd(), sn * out, (0.2 + 0.3 * rnd() ** 2) * k); } };
  // 60 times a second. life: the ball's life (its coat and its dents), or nothing
  S.spray = (ball, life, dt) => { if (!ball.contact || ball.hole) return; const sp = Math.hypot(ball.v.x, ball.v.z); if (sp < 22) return;
    const L = board.loose, A = board.water, x = ball.p.x, z = ball.p.z, R = ball.r, ux = ball.v.x / sp, uz = ball.v.z / sp, sx = -uz, sz = ux, y0 = ball.p.y - R;
    const kind = L ? L.kindAt(x, z) : null, deep = A ? A.depth(x, z) : 0, wet = (L ? L.puddle(x, z) > 0.5 : false) || deep > (L ? 0.6 : 0.3), /* on bare wood a puddle is shallow: riding through it splashes (robert Dec 29 night: 'if you ride on puddle, it splashes') */ coat = life ? life.coat : [0, 0, 0, 0], a = R * 0.45;
    // a point on the ball's skin behind the contact, th up from the bottom and l to the side, and how fast the skin moves there
    const skin = (th, l) => { const cl = Math.sqrt(1 - l * l), s = Math.sin(th) * cl, c = Math.cos(th) * cl, k = 1 - c; return { x: x + R * (-s * ux + l * sx), y: ball.p.y - R * c, z: z + R * (-s * uz + l * sz), vx: ball.v.x * k, vy: sp * s, vz: ball.v.z * k, nx: -s * ux + l * sx, ny: -c, nz: -s * uz + l * sz }; };
    const fling = (k, n, r0, r1, gain, kick, mu) => { for (let q = 0; q < n; q++) { const o = skin(0.55 + 1.3 * rnd(), 0.75 * sym()), j = 12 * sym(); put(k, o.x, o.y, o.z, o.vx * gain + o.nx * kick + j, o.vy * gain + o.ny * kick + 8 * rnd(), o.vz * gain + o.nz * kick + j, r0 + (r1 - r0) * rnd() ** 2, 0, mu, y0); } };
    const lip = () => { const side = rnd() < 0.5 ? -1 : 1, f = -0.2 + 0.9 * rnd(), q = a * (1.45 + 0.5 * rnd()), px = x + ux * a * f + sx * side * q, pz = z + uz * a * f + sz * side * q; return { side, px, pz, py: ground(px, pz) + 0.05 }; };
    if (wet) { if (sp < 30) return; const mu = kind === 'mud' ? 0.7 : 0, k = Math.min(1.6, (sp - 30) / 70);
      for (let n = take('wc', dt * (sp - 30) * (L ? 0.7 : 1.3)); n > 0; n--) { const p = lip(), out = (0.55 + 0.6 * rnd()) * sp * (L ? 1 : 1.6), fw = (0.25 + 0.5 * rnd()) * sp; thread(WATER, 3 + Math.floor(4 * rnd()), p.px, p.py, p.pz, sx * p.side * out + ux * fw, (L ? 1 : 1.4) * (50 + 95 * rnd() * (0.5 + k)), sz * p.side * out + uz * fw, (L ? 1 : 2.1) * (0.14 + 0.2 * rnd() ** 2), 0.55, mu); } /* the two side sheets (Mac on 2352: on a bare-wood puddle the splash was small at phone size, no droplets: more and fatter drops there) */
      fling(WATER, take('wm', dt * (sp - 30) * 2.2), 0.07, 0.16, 1.25, 14, mu); return; } /* the mist off the back of the ball */
    if (deep > 0.12 && sp > 60) fling(WATER, take('wf', dt * (sp - 60) * 1.3), 0.06, 0.13, 1.15, 10, 0); /* a wet film (rain on wood): only a fine mist at speed */
    if (kind === 'mud') { const c1 = coat[1], k = Math.min(1.5, (sp - 22) / 80);
      for (let n = take('ml', dt * (sp - 22) * 0.9); n > 0; n--) { const side = rnd() < 0.5 ? -1 : 1, f = -0.2 + 0.9 * rnd(), q = a * (1.45 + 0.5 * rnd()), px = x + ux * a * f + sx * side * q, pz = z + uz * a * f + sz * side * q, out = (0.3 + 0.6 * rnd()) * sp, fw = (0.2 + 0.5 * rnd()) * sp; /* squeezed out along the banks of its rut, beside the ball: a strand that draws out and breaks */
        thread(MUD, 6 + Math.floor(4 * rnd()), px, ground(px, pz) + 0.1, pz, sx * side * out + ux * fw, 65 + 80 * rnd() * (0.5 + k), sz * side * out + uz * fw, 0.5 + 0.35 * rnd() ** 2, 0.28, 0); } /* a tongue a millimetre or so wide at its root; drawn out it is a thread, then beads */
      fling(MUD, take('mf', dt * (sp - 22) * 1.4 * (0.35 + c1)), 0.13, 0.34, 1.15, 16, 0); /* off the turning skin: the muddier the ball, the more */
      if (life && life.dents.length) life.dents.forEach((o, i) => { const w = rotq(ball.q, o.d[0], o.d[1], o.d[2]), back = -(w[0] * ux + w[2] * uz); /* a dent holds a clot of mud; it lets go as it comes up out of the ground behind the ball */
        if (w[1] > 0.5) S.fired[i] = 0; else if (!S.fired[i] && back > 0.45 && w[1] > -0.75 && w[1] < 0.1) { S.fired[i] = 1; const dk = Math.min(1, o.h / 0.04), l = Math.max(-0.8, Math.min(0.8, w[0] * sx + w[2] * sz)), th = Math.acos(Math.max(-1, Math.min(1, -w[1]))), p = skin(th, l);
          thread(MUD, 3 + Math.round(4 * dk), p.x, p.y, p.z, p.vx * 1.15 + p.nx * 22, p.vy * 1.15 + 10, p.vz * 1.15 + p.nz * 22, 0.34 + 0.26 * dk, 0.5, 0, y0); } }); }
    else if (kind === 'sand') { if (sp < 28) return;
      for (let n = take('sf', dt * (sp - 28) * 18); n > 0; n--) { const an = sym() * 2.1, c = Math.cos(an), sn = Math.sin(an), q = R * (0.9 + 0.25 * rnd()), px = x + (ux * c + sx * sn) * q, pz = z + (uz * c + sz * sn) * q, o = (0.25 + 0.75 * rnd()) * sp; /* the bow: grains pushed ahead and aside off the bank the ball shoves along, low */
        const fw = sp * (0.85 + 0.45 * rnd()); put(SAND, px, ground(px, pz) + 0.05, pz, (ux * c + sx * sn) * o * 0.8 + ux * fw, 45 + 150 * rnd() ** 2, (uz * c + sz * sn) * o * 0.8 + uz * fw, 0.1 + 0.14 * rnd() ** 2); } /* it leaves at the ball's own speed and a little more, so the fan runs ahead of the ball */
      fling(SAND, take('sb', dt * (sp - 28) * 1.6 * (0.4 + coat[2])), 0.07, 0.14, 0.8, 6, 0); } /* a few carried up and dropped behind */
    else if (kind === 'snow') { if (sp < 32) return;
      for (let n = take('np', dt * (sp - 32) * 18); n > 0; n--) { const an = (rnd() < 0.5 ? -1 : 1) * (0.8 + 1.7 * rnd()), c = Math.cos(an), sn = Math.sin(an), q = R * (0.92 + 0.3 * rnd()), px = x + (ux * c + sx * sn) * q, pz = z + (uz * c + sz * sn) * q, o = (0.08 + 0.3 * rnd()) * sp; /* powder off both flanks and the back, thrown up more than out; the air the ball drags along carries it a way */
        put(SNOW, px, ground(px, pz) + 0.1, pz, (ux * c + sx * sn) * o + ux * sp * 0.55, 45 + 120 * rnd(), (uz * c + sz * sn) * o + uz * sp * 0.55, 0.06 + 0.09 * rnd() ** 2); }
      fling(SNOW, take('nb', dt * (sp - 32) * 3), 0.06, 0.12, 0.95, 20, 0);
      for (let n = take('nc', dt * (sp - 32) * 0.4); n > 0; n--) { const p = lip(); put(CLUMP, p.px, p.py + 0.2, p.pz, sx * p.side * sp * (0.4 + 0.5 * rnd()) + ux * sp * 0.4, 70 + 90 * rnd(), sz * p.side * sp * (0.4 + 0.5 * rnd()) + uz * sp * 0.4, 0.22 + 0.3 * rnd()); } }
    else if (!kind && coat[1] > 0.12 && sp > 40) fling(MUD, take('mw', dt * (sp - 40) * 0.3 * coat[1]), 0.05, 0.14, 1.05, 10, 0); /* a muddy ball on bare wood sheds beads that mark it */
  };

  // a wall knock: e = the run's 'hit' event (x, y, z, speed, nx, nz: the wall's normal toward the ball). Returns the share of its mud coat the ball leaves there
  S.hit = (e, ball, life) => { if (e.speed < 35) return 0; const coat = life ? life.coat : [0, 0, 0, 0], L = board.loose, A = board.water, kind = L ? L.kindAt(ball.p.x, ball.p.z) : null, R = ball.r, tx = -e.nz, tz = e.nx;
    const ax = Math.abs(e.nx) > Math.abs(e.nz) ? (e.nx > 0 ? 1 : -1) : (e.nz > 0 ? 2 : -2), kv = Math.min(1, (e.speed - 35) / 110), burst = (k, n, r0, r1, up, mu) => { for (let q = 0; q < n; q++) { const al = sym() * (40 + e.speed * 0.8), out = rnd() < 0.25 ? -(0.2 + 0.4 * rnd()) : 0.25 + 0.8 * rnd(); put(k, e.x + tx * sym() * 1.5, R * (0.4 + 0.9 * rnd()), e.z + tz * sym() * 1.5, tx * al + e.nx * e.speed * out, up * (0.3 + rnd()) * (0.4 + kv), tz * al + e.nz * e.speed * out, r0 + (r1 - r0) * rnd() ** 2, 0, mu); } };
    let lost = 0;
    if (coat[1] > 0.08) { const k = kv * Math.min(1, coat[1] * 2.2), yc = Math.max(0.6, Math.min(board.wallH - 0.8, R * (0.6 + 0.5 * rnd()))); burst(MUD, Math.round(2 + 7 * k), 0.06, 0.2, 150, 0);
      for (let q = Math.round(k * 1.6); q > 0; q--) thread(MUD, 3 + Math.floor(3 * rnd()), e.x, yc, e.z, tx * sym() * e.speed * 0.7 + e.nx * e.speed * 0.5, 70 + 80 * rnd(), tz * sym() * e.speed * 0.7 + e.nz * e.speed * 0.5, 0.14 + 0.14 * rnd(), 0.55, 0);
      mark(e.x, yc, e.z, ax, (0.26 + 0.34 * k) * (0.75 + 0.5 * rnd()), 0.6, 1); /* where the muddy skin met the wood: one small blot, and specks thrown along the wall away from it */
      for (let q = Math.round(2 + 4 * k); q > 0; q--) { const al = sym(), d = 0.8 + 4.5 * Math.abs(al) * (0.4 + k), up = sym() * 1.6; mark(e.x + tx * d * Math.sign(al), Math.max(0.4, Math.min(board.wallH - 0.6, yc + up)), e.z + tz * d * Math.sign(al), ax, 0.07 + 0.2 * rnd() ** 2, 0.7, 1, Math.sign(al), up * 0.3, 0.6 + 1.8 * rnd()); }
      lost = 0.12 * k; }
    if (e.speed > 50) { if (kind === 'snow' || coat[0] > 0.15) burst(SNOW, Math.round(8 + 26 * kv), 0.04, 0.1, 130, 0); if (kind === 'sand' || coat[2] > 0.15) burst(SAND, Math.round(5 + 16 * kv), 0.05, 0.12, 120, 0);
      if ((A && A.depth(ball.p.x, ball.p.z) > 0.3) || coat[3] > 0.3) { burst(WATER, Math.round(4 + 12 * kv), 0.04, 0.12, 170, kind === 'mud' ? 0.7 : 0); for (let q = Math.round(2 + 3 * kv); q > 0; q--) mark(e.x + tx * sym() * 3, Math.max(0.4, R * (0.3 + 1.2 * rnd())), e.z + tz * sym() * 3, ax, 0.08 + 0.16 * rnd(), 0, 1); } }
    return lost; };

  // snow shaken off the walls (matter/caps.js hands its puffs and clods over): powder that falls from the wall's top
  S.caps = (C, dt) => { for (const p of C.puffs) for (let q = 0; q < p.n * 2; q++) { const t = (rnd() - 0.5) * p.span;
      if (p.kind === 'knock') put(SNOW, p.x + t * (p.ax === 'x' ? 1 : 0), p.y, p.z + t * (p.ax === 'x' ? 0 : 1), p.dx * (15 + 45 * rnd()) + 18 * sym(), 10 + 40 * rnd(), p.dz * (15 + 45 * rnd()) + 18 * sym(), 0.04 + 0.07 * rnd() ** 2);
      else put(SNOW, p.x - p.dz * t, p.y + 0.2, p.z + p.dx * t, 40 * sym() + p.dx * 25, 25 + 70 * rnd(), 40 * sym() + p.dz * 25, 0.04 + 0.07 * rnd() ** 2); }
    C.puffs.length = 0;
    for (const c of C.clods) if (rnd() < dt * (c.fall ? 60 : 14)) for (let q = c.fall ? 4 : 2; q > 0; q--) put(SNOW, c.x + sym() * c.len * 0.35, c.y, c.z + sym() * c.len * 0.35, c.dx * c.v * 0.5 + 14 * sym(), c.fall ? 6 : 16, c.dz * c.v * 0.5 + 14 * sym(), 0.04 + 0.06 * rnd() ** 2); };

  S.step = (dt, ball) => { S.t += dt; const W = board.walls, L = board.loose, A = board.water, bx = ball ? ball.p.x : 1e9, by = ball ? ball.p.y : 0, bz = ball ? ball.p.z : 0, R2 = ball ? (ball.r * 0.97) ** 2 : 0;
    for (let i = P.length - 1; i >= 0; i--) { const d = P[i], K = KIND[d.k], x0 = d.x, z0 = d.z; d.age += dt; let gone = d.age > d.life;
      if (d.st === 1) { d.vx *= 1 - 14 * dt; d.vz *= 1 - 14 * dt; d.x += d.vx * dt; d.z += d.vz * dt; if (gone) P.splice(i, 1); continue; } /* a grain that has landed: it rolls a little and lies still */
      const f = Math.max(0, 1 - K.drag * dt); d.vx *= f; d.vz *= f; d.vy = d.vy * f - K.g * dt;
      if (d.k === SNOW) { const w = 200 * dt; d.vx += Math.sin(d.z * 1.3 + S.t * 4.1 + d.sd * 20) * w; d.vz += Math.cos(d.x * 1.3 - S.t * 3.7 + d.sd * 31) * w; d.vy += Math.sin(d.x * 0.9 + d.z * 1.1 + S.t * 5 + d.sd * 9) * w * 0.6; } /* the air carries powder: it billows */
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.s && !d.cut && i + 1 < P.length) { const n = P[i + 1]; if (n.s !== d.s || Math.hypot(n.x - d.x, n.y - d.y, n.z - d.z) > (d.r + n.r) * (d.k === WATER ? 2 : 2.7)) d.cut = 1; } /* a thread drawn out too thin breaks; water sooner than mud */
      if (!gone && d.age > 0.04 && (d.x - bx) ** 2 + (d.y - by) ** 2 + (d.z - bz) ** 2 < R2) gone = true; /* it came down on the ball */
      if (!gone) for (const w of W) { if (d.x < w.x0 || d.x > w.x1 || d.z < w.z0 || d.z > w.z1) continue; const h = (w.h !== undefined ? w.h : board.wallH) - (w.outer ? 0 : 1.5); if (d.y > h) continue;
        const side = x0 < w.x0 ? -1 : x0 > w.x1 ? 1 : z0 < w.z0 ? -2 : z0 > w.z1 ? 2 : 0, hv = Math.hypot(d.vx, d.vz) || 1;
        if (d.k === SAND && side) { if (side === 1 || side === -1) { d.x = x0; d.vx *= -0.2; } else { d.z = z0; d.vz *= -0.2; } break; } /* a grain bounces off a wall */
        if (d.k === MUD) { if (side === 1 || side === -1) mark(side < 0 ? w.x0 : w.x1, d.y, d.z, side, d.r * 1.5, 0.45, 1, Math.sign(d.vz), d.vy / 200, Math.min(2.5, Math.hypot(d.vz, d.vy) / 70)); else if (side) mark(d.x, d.y, side < 0 ? w.z0 : w.z1, side, d.r * 1.5, 0.45, 1, Math.sign(d.vx), d.vy / 200, Math.min(2.5, Math.hypot(d.vx, d.vy) / 70)); else mark(d.x, h, d.z, 0, d.r * 1.6, 0.45, 1, d.vx / hv, d.vz / hv, Math.min(2.5, hv / 80)); }
        else if (d.k === WATER) mark(side === 1 || side === -1 ? (side < 0 ? w.x0 : w.x1) : d.x, side ? d.y : h, side === 2 || side === -2 ? (side < 0 ? w.z0 : w.z1) : d.z, side, d.r * 2.2, d.mu * 0.25, 1, d.vx / hv, d.vz / hv, Math.min(0.5, hv / 300));
        else if (d.k === SAND) mark(d.x, h, d.z, 0, d.r * 1.1, 0.8, 0);
        gone = true; break; }
      if (!gone && d.vy < 0 && d.y <= d.gy + 0.6) { const g = ground(d.x, d.z); d.gy = g; if (d.y <= g) { let hole = false; for (const o of board.holes) if ((d.x - o.x) ** 2 + (d.z - o.z) ** 2 < o.r * o.r) hole = true;
          if (hole) d.gy = -100; else { const on = L ? L.kindAt(d.x, d.z) : null, pool = (A && A.depth(d.x, d.z) > 0.15) || (L && L.puddle(d.x, d.z) > 0.5), wood = !on && Math.abs(d.x) < board.W / 2 && Math.abs(d.z) < board.H / 2, hv = Math.hypot(d.vx, d.vz) || 1; gone = true;
            if (d.k === MUD) { if (wood) mark(d.x, g, d.z, 0, d.r * 1.6, 0.45, 1, d.vx / hv, d.vz / hv, Math.min(2.5, hv / 80)); }
            else if (d.k === WATER) { if (wood && !pool) mark(d.x, g, d.z, 0, d.r * 2.2, d.mu * 0.25, 1, d.vx / hv, d.vz / hv, Math.min(0.5, hv / 300)); }
            else if (d.k === SAND) { if (wood && !pool) mark(d.x, g, d.z, 0, d.r * 1.1, 0.8, 0); else if (!d.b) { d.b = 1; d.y = g + 0.02; d.vy *= -0.24; d.vx = d.vx * 0.55 + 14 * sym(); d.vz = d.vz * 0.55 + 14 * sym(); gone = false; } else { d.st = 1; d.y = g + d.r * 0.6; d.age = 0; d.life = 0.12 + 0.2 * rnd(); gone = false; } } /* one hop, then it rolls and lies with the rest */
            else if (d.k === CLUMP) for (let q = 5 + Math.floor(4 * rnd()); q > 0; q--) put(SNOW, d.x, g + 0.15, d.z, d.vx * 0.3 + 45 * sym(), 30 + 60 * rnd(), d.vz * 0.3 + 45 * sym(), 0.04 + 0.05 * rnd()); } } } /* a clump bursts into powder */
      if (gone || d.y < -30) P.splice(i, 1); } };
  S.FACE = FACE; return S;
}
