// Bots for the Backrooms puzzle boards. All of them hold the board with the tilt a player has and step the game's own run.
//   play(level, script, noise)  a scripted player: proves the designers' solution and, with noise, how forgiving it is
//   explore(level)              tries every run-up into every paired hole from every room: the map of what leads where (finds shortcuts and dead ends)
import { makeRun, start, tick, TILT_MAX, STEP } from '../../rules/run.js';

// rooms: the floor cut into connected places a ball's centre can be (1 mm cells), plus each block's top
export function rooms(board) {
  const { W, H, walls } = board, R = board.ball.r, nx = Math.round(W), nz = Math.round(H), id = new Int16Array(nx * nz).fill(-1);
  const X = (i) => -W / 2 + i + 0.5, Z = (j) => -H / 2 + j + 0.5, inner = walls.filter((w) => !w.outer && !w.soft);
  const free = (x, z) => { if (Math.abs(x) > W / 2 - R || Math.abs(z) > H / 2 - R) return false; for (const w of inner) if (Math.hypot(x - Math.max(w.x0, Math.min(w.x1, x)), z - Math.max(w.z0, Math.min(w.z1, z))) < R) return false; return true; };
  let n = 0; const size = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (id[j * nx + i] >= 0 || !free(X(i), Z(j))) continue; const st = [[i, j]]; id[j * nx + i] = n; let c = 0;
    while (st.length) { const [a, b] = st.pop(); c++; for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = a + da, q = b + db; if (p < 0 || q < 0 || p >= nx || q >= nz || id[q * nx + p] >= 0 || !free(X(p), Z(q))) continue; id[q * nx + p] = n; st.push([p, q]); } }
    size.push(c); n++; }
  const at = (x, z) => { const i = Math.max(0, Math.min(nx - 1, Math.floor(x + W / 2))), j = Math.max(0, Math.min(nz - 1, Math.floor(z + H / 2))); let b = id[j * nx + i]; if (b >= 0) return b;
    for (let r = 1; r < 6 && b < 0; r++) for (let dj = -r; dj <= r && b < 0; dj++) for (let di = -r; di <= r; di++) { const p = i + di, q = j + dj; if (p >= 0 && q >= 0 && p < nx && q < nz && id[q * nx + p] >= 0) { b = id[q * nx + p]; break; } } return b; };
  const where = (ball) => { if (ball.p.y > R + 2 && ball.contact) { const k = inner.findIndex((w) => ball.p.x >= w.x0 && ball.p.x <= w.x1 && ball.p.z >= w.z0 && ball.p.z <= w.z1); if (k >= 0) return 'top' + k; } return 'r' + at(ball.p.x, ball.p.z); };
  return { n, size, at, where, free, id, nx, nz, X, Z };
}

const KP = 0.004, KD = 0.0023, clampT = (tx, tz) => { const m = Math.hypot(tx, tz); return m > TILT_MAX ? [tx * TILT_MAX / m, tz * TILT_MAX / m] : [tx, tz]; };
const goTo = (b, x, z) => clampT(KP * (x - b.p.x) - KD * b.v.x, KP * (z - b.p.z) - KD * b.v.z), brake = (b) => clampT(-KD * b.v.x, -KD * b.v.z);

// script steps (played mm): ['to', x, z] drive there and stop · ['run', x, z, power] from rest, lean the board toward that point until the ball drops in a hole
// ['push', x, z, power, seconds] lean toward a point for a while (off a shelf) · ['in', x, z] roll into the finish · ['ride', seconds, tx, tz] hold a tilt through a flight (tx, tz in shares of full tilt)
// After every throw the bot lets the ball fly, then brakes it to rest ('coast' as a step's last word: it lets it roll on instead).
// noise { pos mm, ang deg, pow share }: a hand that stops a little off its mark and leans a little off its line
export function play(level, script, opt = {}) {
  const run = makeRun(level), b = run.ball, nz = opt.noise, rnd = opt.rnd || Math.random, g = () => (rnd() + rnd() + rnd() - 1.5) / 0.5; start(run);
  let k = 0, t = 0, mode = 'step', stepT = 0, throws = 0, flyT = 0, off = null, ang = 0, pw = 1; const log = [], trace = opt.trace ? [] : null;
  const next = () => { k++; stepT = 0; off = null; };
  while (run.state === 'play' && t < (opt.limit || 60) && k < script.length) {
    const s = script[k]; let tl = [0, 0];
    if (mode === 'fly') { flyT += STEP; const ride = script[k] && script[k][0] === 'ride' ? script[k] : null; if (ride) tl = [ride[2] * TILT_MAX, ride[3] * TILT_MAX];
      if (!b.tube && !b.air && b.contact && flyT > 0.15) { mode = script[k - 1] && script[k - 1].includes('coast') ? 'step' : 'settle'; if (ride) next(); } }
    else if (mode === 'settle') { tl = brake(b); if (Math.hypot(b.v.x, b.v.z) < 12 || b.tube) mode = 'step'; }
    else if (s[0] === 'to') { if (!off) off = nz ? [g() * nz.pos, g() * nz.pos] : [0, 0]; tl = goTo(b, s[1] + off[0], s[2] + off[1]); if (Math.hypot(s[1] + off[0] - b.p.x, s[2] + off[1] - b.p.z) < 1.2 && Math.hypot(b.v.x, b.v.z) < 8) next(); else if (stepT > 8) { log.push('stuck going to ' + s[1] + ',' + s[2]); break; } }
    else if (s[0] === 'run' || s[0] === 'push') { if (!off) { off = [b.p.x, b.p.z]; ang = nz ? g() * nz.ang * Math.PI / 180 : 0; pw = (s[3] || 1) * (nz ? 1 - Math.abs(g()) * nz.pow : 1); }
      const a = Math.atan2(s[2] - off[1], s[1] - off[0]) + ang; tl = [Math.cos(a) * TILT_MAX * pw, Math.sin(a) * TILT_MAX * pw];
      if (s[0] === 'push' && stepT > (s[4] || 0.5)) next(); else if (stepT > 6) { log.push('run never dropped in'); break; } }
    else if (s[0] === 'in') { tl = goTo(b, s[1], s[2]); if (stepT > 8) { log.push('never reached the finish'); break; } }
    else if (s[0] === 'ride') next();
    tick(run, tl[0], tl[1]); t += STEP; stepT += STEP;
    for (const e of run.events) { if (e.kind === 'portal') { throws++; mode = 'fly'; flyT = 0; if (script[k] && (script[k][0] === 'run' || script[k][0] === 'push')) next(); } if (e.kind === 'launch') log.push(`throw ${throws}: in ${e.vIn.toFixed(0)} out ${e.speed.toFixed(0)} heading ${(e.hd * 180 / Math.PI).toFixed(0)}`); if (e.kind === 'lid') log.push('lid broken'); }
    run.events.length = 0; if (trace && (run.n & 7) === 0) trace.push([b.p.x, b.p.z, b.p.y]);
  }
  return { state: run.state, t: +run.t.toFixed(2), throws, step: k, log, trace, at: [b.p.x, b.p.z] };
}

// explore: from every room, every clear run-up into every paired hole (and every push off a block's edge into one), at full and at 60% tilt, braking or coasting after the landing.
// Returns edges { from, hole, to: { place: count }, eg: { place: [x, z, power, policy] } } and the places reachable from the start.
export function explore(level, opt = {}) {
  const base = makeRun(level), bd = base.board, rm = rooms(bd), R = bd.ball.r, stepG = opt.grid || 3, edges = [];
  const pairs = bd.holes.filter((h) => h.pair), solid = bd.walls.filter((w) => !w.outer && !w.soft);
  const clear = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (i < n - 3 && !rm.free(x, z)) return false; for (const h of bd.holes) if (h !== undefined && Math.hypot(x - h.x, z - h.z) < h.r && !(Math.abs(h.x - x1) < 0.01 && Math.abs(h.z - z1) < 0.01) && !(h.lid > 0)) return false; } return true; };
  const shot = (x, z, y, H, pw, policy) => { const run = makeRun(level), b = run.ball; start(run); b.p.x = x; b.p.z = z; b.p.y = y; const a = Math.atan2(H.z - z, H.x - x); let fl = 0, t = 0, n = 0, still = 0;
    while (run.state === 'play' && t < 7) { let tl = fl === 0 ? [Math.cos(a) * TILT_MAX * pw, Math.sin(a) * TILT_MAX * pw] : policy === 'brake' && !b.air && !b.tube ? brake(b) : [0, 0]; tick(run, tl[0], tl[1]); t += STEP;
      for (const e of run.events) if (e.kind === 'portal') { fl = 1; n++; } run.events.length = 0; if (fl === 0 && t > 3) return null; if (fl && !b.tube && !b.air && Math.hypot(b.v.x, b.v.z) < 10) { if (++still > 60) break; } else still = 0; if (n > 6) return 'loop'; }
    return run.state === 'won' ? 'WIN' : run.state === 'lost' ? 'LOST' : rm.where(b); };
  const add = (from, H, x, z, y, pw, policy) => { const to = shot(x, z, y, H, pw, policy); if (to === null) return; let e = edges.find((q) => q.from === from && q.hole === H); if (!e) edges.push(e = { from, hole: H, to: {}, eg: {} }); e.to[to] = (e.to[to] || 0) + 1; if (!e.eg[to]) e.eg[to] = [Math.round(x), Math.round(z), pw, policy]; };
  for (const H of pairs) { const home = 'r' + rm.at(H.x, H.z);
    for (let z = -bd.H / 2 + R + 0.5; z < bd.H / 2 - R; z += stepG) for (let x = -bd.W / 2 + R + 0.5; x < bd.W / 2 - R; x += stepG) { if (!rm.free(x, z) || 'r' + rm.at(x, z) !== home || Math.hypot(x - H.x, z - H.z) < H.r + 1 || !clear(x, z, H.x, H.z)) continue;
      for (const pw of [1, 0.6]) for (const policy of ['brake', 'coast']) add(home, H, x, z, R, pw, policy); }
    solid.forEach((w, k) => { if (Math.min(w.x1 - w.x0, w.z1 - w.z0) < 2 * R) return; const dx = H.x - Math.max(w.x0, Math.min(w.x1, H.x)), dz = H.z - Math.max(w.z0, Math.min(w.z1, H.z)); if (Math.hypot(dx, dz) > 3 * R + H.r) return;
      for (let z = w.z0 + 1.5; z < w.z1 - 1; z += 2) for (let x = w.x0 + 1.5; x < w.x1 - 1; x += 2) for (const pw of [1, 0.5, 0.25]) add('top' + k, H, x, z, w.h + R, pw, 'brake'); }); }
  // what can be reached: a place is a room, or a block's top
  const st = makeRun(level), from0 = rm.where(st.ball), seen = new Map([[from0, 0]]), q = [from0]; let win = Infinity;
  while (q.length) { const p = q.shift(), d = seen.get(p); for (const e of edges) { if (e.from !== p) continue; for (const to of Object.keys(e.to)) { if (to === 'WIN') win = Math.min(win, d + 1); else if (to !== 'LOST' && to !== 'loop' && !seen.has(to)) { seen.set(to, d + 1); q.push(to); } } } }
  // a finish that can simply be rolled into from a reached room
  const E = bd.holes.find((h) => h.end), endRoom = 'r' + rm.at(E.x, E.z); if (!bd.lidded && seen.has(endRoom)) win = Math.min(win, seen.get(endRoom));
  return { rm, edges, start: from0, reach: seen, win, endRoom };
}
