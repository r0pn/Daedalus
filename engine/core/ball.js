// The ball: a solid sphere rolling in the box frame. Pure rules, no drawing, no sound.
// Every touch is reported in `out` (hits, landings, falls) with its speed and energy, so wear, damage and sound
// can all read the same contact instead of each guessing its own.
import { G, mat } from './materials.js';

export const WAX = 0.33, TURBO = Math.sin(4 * Math.PI / 180); // wax: the share of the tilt's pull that still bites on a fully waxed ball; a turbo strip: its push, as a tilt (a strip may name its own)
export const waxGrip = (b) => 1 - (1 - WAX) * (b.wax || 0); // a waxed ball (matter/wax.js) answers the tilt less, until the wax has worn off
export function makeBall(board) {
  const { r, mat: name } = board.ball, m = mat(name);
  return { r, mat: name, mass: m.density * 4 / 3 * Math.PI * r ** 3,
    p: { x: board.start.x, y: r, z: board.start.z }, v: { x: 0, y: 0, z: 0 }, q: [0, 0, 0, 1], contact: true, hole: null, wax: 0 };
}

// g: gravity in the box frame (mm/s2). dt: a small fixed step.
export function stepBall(b, board, g, dt, out) {
  const p = b.p, v = b.v, R = b.r, was = b.contact, bm = mat(b.mat);
  let gp = board.grip ? board.grip(p.x, p.z) : 1; if (gp < 1 && was) b.wet = 1; else if (b.wet > 0) { const wr = board.wetRule || [0.5, 40]; b.wet = Math.max(0, b.wet - Math.max(dt / wr[0], Math.hypot(b.v.x, b.v.z) * dt / wr[1])); gp = Math.min(gp, 1 - 0.67 * b.wet); } /* studio rule, Dec 30 evening: grip is back after 0.5 s or 40 mm of travel, whichever comes first (1.5 s was 300 mm of sliding on a 104 mm board); level field wet: [seconds, mm] */ /* out of the water the ball is still wet: its grip comes back over a second and a half (robert Dec 30: 'behavior of the ball should be change for a second or two after rolling in water') */
  const gl = board.glide || 0; if (was && b.wax) gp = Math.min(gp, waxGrip(b)); const k = was ? (5 / 7 + 2 / 7 * gl) * gp : 1; // a rolling solid sphere takes 5/7 of the pull along its contact; one that slides (ice) takes all of it
  const T = was && board.pushes && board.pushes.length ? board.pushAt(p.x, p.z) : null; if (T) { const a = 5 / 7 * G * (T.k || TURBO) * board.pull * dt; v.x += T.ux * a; v.z += T.uz * a; }
  v.x += g.x * k * dt; v.y += g.y * dt; v.z += g.z * k * dt;
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  b.contact = false; let flat = false;

  // ground, or the rim of a hole. Falling in is plain geometry: no floor under the ball and the rim cannot hold it.
  const top = wallTop(board, p, R, v.y * dt), hole = b.hole && board.abyss && !b.hole.link && p.y < -board.floorT ? b.hole /* fallen and under the floor: it stays the ball of that hole wherever it flies in the pit (the floor above it is not a floor to land on) */ : top === null ? board.holeAt(p.x, p.z) : null; /* a ball in the air can come down on top of a wall and roll along it */
  if (hole !== b.over) { b.over = hole; if (hole) b.vIn = Math.hypot(v.x, v.y, v.z); } /* how fast the ball was going as it came over a hole: rolling in, or dropping out of the air (rules/portal.js reads it) */
  if (!hole) {
    const yF = (top === null ? board.heightAt(p.x, p.z, b) : top) + R;
    if (p.y < yF) { const hit = -v.y; if (!was && hit > 80) out.push({ kind: 'land', speed: hit, energy: 0.5 * b.mass * v.y * v.y, x: p.x, z: p.z }); p.y = yF; if (v.y < 0) v.y = 0;
      if (b.air && hit > 60) { const e = bm.bounce * board.matAt(p.x, p.z).bounce * Math.sqrt(Math.min(1, (hit - 60) / 120)); v.y = e * hit; } /* a ball coming down out of a jump bounces as off a wall; a ball rolling off a lip does not (the old feel) */
      else { b.air = false; b.contact = true; flat = true; } }
  } else {
    const hx = p.x - hole.x, hz = p.z - hole.z, hd = Math.hypot(hx, hz), ux = hd > 1e-6 ? hx / hd : 1, uz = hd > 1e-6 ? hz / hd : 0;
    // The rim is a real edge the ball leans on: it pushes up and toward the middle of the hole, which bends the path
    // round the hole (a golf lip-out) with no rule of its own. A new edge is a sharp 90 degrees (round = 0); wear
    // rounds it sector by sector (hole.edge), and a rounded edge is a quarter circle the ball follows further down.
    const round = hole.edge ? hole.edge[(Math.atan2(uz, ux) / (2 * Math.PI) * hole.edge.length + hole.edge.length | 0) % hole.edge.length] : 0;
    const rr = hole.r + round, rx = hole.x + ux * rr, rz = hole.z + uz * rr; // centre line of the edge's rounding
    const ox = p.x - rx, oy = p.y + round, oz = p.z - rz, D = Math.hypot(ox, oy, oz);
    if (D < R + round && p.y > -board.floorT && D > 1e-9) { const nx = ox / D, ny = oy / D, nz = oz / D; p.x = rx + nx * (R + round); p.y = ny * (R + round) - round; p.z = rz + nz * (R + round);
      let knock = 0; const vn = v.x * nx + v.y * ny + v.z * nz; if (vn < 0) { const hit = -vn, e = bm.bounce * board.matAt(rx, rz).bounce * Math.sqrt(Math.min(1, Math.max(0, (hit - 60) / 120))); // the rim is wood like a wall: a hard knock on it bounces, a roll onto it does not
        v.x -= (1 + e) * vn * nx; v.y -= (1 + e) * vn * ny; v.z -= (1 + e) * vn * nz; knock = hit; }
      b.contact = true; out.push({ kind: 'rim', hole, speed: knock, energy: 0.5 * b.mass * knock * knock, x: rx, z: rz, sector: Math.atan2(uz, ux) }); }
    const lim = hole.r - R;
    const under = board.abyss && !hole.link && p.y + R < -board.floorT; /* wholly below the plywood: the hole is a hole through a 6 mm floor and the pit under it is open, nothing holds the ball there */
    if (p.y < 0 && lim > 0 && hd > lim && !under) { p.x = hole.x + ux * lim; p.z = hole.z + uz * lim; const vr = v.x * ux + v.z * uz; if (vr > 0) { v.x -= vr * ux; v.z -= vr * uz; if (board.abyss) { const K = b.kept || (b.kept = { x: 0, z: 0 }); K.x += vr * ux; K.z += vr * uz; } } } // inside the sleeve
    if (under && b.kept) { v.x += 0.7 * b.kept.x; v.z += 0.7 * b.kept.z; b.kept = null; } /* robert Dec 31, twice: 'the ball falling in the winning hole feels like a ball in an elevator ... it doesn't use the same speed or angle it had', then on run 2 board 16 'still ... straight down, fix for the whole game'. A hole is only a few percent wider than its ball, so inside a shaft there is no room to move sideways at all, whatever the speed. Under the floor the ball now gets back most of the roll the sleeve took from it and flies on that way as it drops */
    if (p.y > R * 0.5 && b.kept) b.kept = null; /* back up on the floor: nothing was kept */
    if (p.y < -(board.floorT + R) && !b.hole) { out.push({ kind: 'fell', hole }); b.hole = hole; }
    if (false && b.hole && board.abyss && v.y < -1400) v.y = -1400; /* Dec 31: no cap either: a fixed speed is what read as an elevator, a real fall keeps getting faster */ /* robert Dec 31 on live 2335: 'the ball falling in the winning hole feels like a ball in an elevator. it doesn't use the same speed or angle it had': my slow sink of the evening is gone. It drops as it would, keeps the speed it came with and rattles off the shaft's wall; only the air holds it to 1.4 m a second, so the fall into the dark still lasts about a second */ /* down the abyss the ball sinks slowly at first and ever faster with depth: from the usual eye the shaft's wall hides it after a few centimetres, and a free fall would be gone in a tenth of a second (robert: 'the ball could take more time to disappear in the hole')  */
    if (p.y < R - board.depth) { p.y = R - board.depth; v.x = 0; v.y = 0; v.z = 0; } // the bottom of the box
  }

  // rolling resistance and drag from the material under the ball
  if (flat) {
    b.vFloor = Math.hypot(v.x, v.z);
    { const du = board.loose && board.loose.dune && board.loose.dune(p.x, p.z); if (du) { v.x -= du[0] * G * 5 / 7 * dt; v.z -= du[1] * G * 5 / 7 * dt; } } /* sand dunes: the ball rolls down their faces and has to be tilted up them (robert Dec 28) */
    { const A = board.water, dp = A && A.dipAt && !board.loose ? A.dipAt(p.x, p.z) : null; if (dp) { const sz2 = board.pull; v.x -= dp[0] * G * 5 / 7 * sz2 * dt; v.z -= dp[1] * G * 5 / 7 * sz2 * dt; } } /* a puddle's hollow: the ball rolls down into it and has to be tilted out (scaled with ball size as the tilt pull is) */
    const F = board.matAt(p.x, p.z, b), sp = Math.hypot(v.x, v.z);
    // TRIAL (Dec 30, level field cover.sink, mud only): a slow ball settles into the mud. Below the mark it sinks over t seconds; sunk, it needs
    // deg of tilt to start and drags more while it crawls; above the mark it comes free in a third of a second. Off unless the level asks.
    const SK = board.sink && F.sinks && !(board.firm.length && board.firmAt(p.x, p.z)) ? board.sink : null; let sk = 0;
    if (SK) { if (sp >= SK.v) b.sunkOnce = 1; /* the start spot is exempt: nothing settles until the ball has first got up to speed */ sk = b.sink = Math.max(0, Math.min(1, (b.sink || 0) + (b.slip > 0 ? 0 : b.rise ? -dt / SK.out : sp < SK.v ? (b.sunkOnce ? dt / SK.t : 0) : -dt / 0.3))); } else if (b.sink) b.sink = Math.max(0, b.sink - dt / 0.3);
    if (b.rise && (!SK || !SK.deep || sk <= 0 || sp >= (SK ? SK.v : 0))) b.rise = 0;
    const sz = board.pull /* the run pulls a small ball more gently by this much, so the hold is scaled the same and deg means the hand's tilt at every size */, rr = (F.roll + (SK ? sk * SK.roll * sz : 0)) * G * dt, rest = SK ? Math.max(F.rest, F.rest + sk * (Math.sin(SK.deg * Math.PI / 180) * sz - F.rest)) : F.rest;
    if (sp <= rr || (SK && sk > 0.5 && sp < 4)) { if (Math.hypot(g.x, g.z) < rest * G) { v.x = 0; v.z = 0; b.rise = 0; } else if (SK && SK.deep && sk > 0.12) { b.rise = 1; v.x = 0; v.z = 0; /* the bog: leaned on hard enough, the ball climbs out of its hollow first (the hold eases as it comes up), then rolls */ } else { if (SK && sk > 0.5 && SK.lurch && !(b.slip > 0)) { b.slip = SK.lurch; out.push({ kind: 'lurch', x: p.x, z: p.z }); } /* THE LURCH (run 5 Mud, generator thread Dec 31: 'a sunk ball that breaks free jumps forward'): the suction lets go all at once and the mud that held the ball is stirred thin under it, so for a moment it hardly drags */ if (sp <= rr) { /* free to start */ } else { const f = 1 - rr / sp; v.x *= f; v.z *= f; } } }
    else { const f = 1 - rr / sp; v.x *= f; v.z *= f; }
    const thin = b.slip > 0 ? (F.sinks ? 0.1 : 1) : 1; if (b.slip > 0) { b.slip -= dt; b.sink = Math.max(0, (b.sink || 0) - dt / 0.08); /* it is out: nothing of the hold is left within a tenth of a second */ }
    if (F.drag) { const f = Math.exp(-F.drag * thin * dt); v.x *= f; v.z *= f; }
    if (F.dragQ) { const f = 1 / (1 + F.dragQ * thin * Math.hypot(v.x, v.z) * dt); v.x *= f; v.z *= f; } // ploughing: grows with the square of speed
    // Ground that is not level pushes the ball downhill: old ruts steer it, piles slow it. The slope is read just past the
    // ball's own bank, on ground this pass has not touched yet, so the ball never fights the dimple it is pressing.
    // Loose ground gives way, so it can only push so hard (push across the travel, brake along it).
    if (F.push) { const s2 = Math.hypot(v.x, v.z), d = R + 3, e = R * 0.6, H = (x, z) => board.heightAt(x, z, b); let ax = 0, az = 0;
      if (s2 > 3) { const ux = v.x / s2, uz = v.z / s2, cx = p.x + ux * d, cz = p.z + uz * d, hl = H(cx - uz * e, cz + ux * e), hr = H(cx + uz * e, cz - ux * e);
        const al = Math.max(-F.brake, Math.min(F.brake, -((hl + hr) / 2 - (p.y - R)) / d)), cr = Math.max(-F.push, Math.min(F.push, -(hl - hr) / (2 * e))); ax = al * ux - cr * uz; az = al * uz + cr * ux; }
      else { ax = -(H(p.x + d, p.z) - H(p.x - d, p.z)) / (2 * d); az = -(H(p.x, p.z + d) - H(p.x, p.z - d)) / (2 * d); const m = Math.hypot(ax, az); if (m < F.rest) ax = az = 0; else if (m > F.push) { ax *= F.push / m; az *= F.push / m; } if (sk) { ax *= 1 - sk; az *= 1 - sk; } }
      if (b.slip > 0 && ax * v.x + az * v.z < 0) { ax *= thin; az *= thin; } /* stirred thin, the bank it sat in hardly holds it back either */
      v.x += ax * G * 5 / 7 * dt; v.z += az * G * 5 / 7 * dt; }
  }

  // walls: a circle against rectangles (the box sides are walls like any other)
  const wasBag = b.bag === undefined ? -1 : b.bag; b.bag = -1;
  for (let i = 0; i < board.walls.length; i++) {
    const w = board.walls[i]; if (!w.outer && p.y - R >= w.h - 1e-6) continue; /* above an inner wall's top: it passes over (the box side is a wall of any height: nothing jumps out of the box) */ let cx = Math.max(w.x0, Math.min(w.x1, p.x)), cz = Math.max(w.z0, Math.min(w.z1, p.z));
    if (w.round) { const ex = p.x - w.cx, ez = p.z - w.cz, ed = Math.hypot(ex, ez); if (ed >= w.round + R || ed < 1e-6) continue; cx = w.cx + ex / ed * w.round; cz = w.cz + ez / ed * w.round; } /* a dowel: the nearest point of its round side */
    let dx = p.x - cx, dz = p.z - cz; const d = Math.hypot(dx, dz); if (d >= R || d < 1e-6) continue;
    dx /= d; dz /= d;
    if (w.soft) { // an impact bag (robert Dec 29: 'the impact bag avoids the dent'): the ball sinks into the leather and is pushed back by it, no hard stop, so nothing marks it
      const wm = mat(w.mat), vn = v.x * dx + v.z * dz, a = wm.spring * (R - d) - wm.damp * vn; if (a > 0) { v.x += a * dx * dt; v.z += a * dz * dt; } // the stuffing only pushes, it never pulls the ball back in
      if (R - d > wm.give) { p.x += dx * (R - d - wm.give); p.z += dz * (R - d - wm.give); const vm = v.x * dx + v.z * dz; if (vm < 0) { v.x -= vm * dx; v.z -= vm * dz; } } // as far as it goes
      { const tx = -dz, tz = dx, vt = v.x * tx + v.z * tz, f = Math.exp(-4 * dt) - 1; v.x += vt * tx * f; v.z += vt * tz * f; } // leather grips a little along its face
      if (wasBag !== i && vn < -8) out.push({ kind: 'hit', wall: i, soft: true, x: cx, y: p.y, z: cz, nx: dx, nz: dz, speed: -vn, energy: 0.5 * b.mass * vn * vn, slide: Math.hypot(v.x, v.z) });
      b.bag = i; continue; }
    p.x = cx + dx * R; p.z = cz + dz * R;
    const vn = v.x * dx + v.z * dz; if (vn >= 0) continue; const hit = -vn, wm = mat(w.mat);
    // a gentle touch settles against the wall, a hard hit loses a little more (old feel curve)
    const e = bm.bounce * wm.bounce * Math.sqrt(Math.min(1, Math.max(0, (hit - 5) / 25))) * (1 - 0.22 * Math.min(1, hit / 500));
    const s0 = Math.hypot(v.x, v.z); v.x -= (1 + e) * vn * dx; v.z -= (1 + e) * vn * dz;
    const s1 = Math.hypot(v.x, v.z); if (s1 > s0 * 0.98) { v.x *= s0 * 0.98 / s1; v.z *= s0 * 0.98 / s1; } // nothing leaves a wall faster than it came
    const tf = 1 - wm.slide * Math.min(1, hit / 300); v.x *= tf; v.z *= tf;
    if (hit > 8) out.push({ kind: 'hit', wall: i, x: cx, y: p.y, z: cz, nx: dx, nz: dz, speed: hit, energy: 0.5 * b.mass * hit * hit, slide: Math.hypot(v.x, v.z) }); /* a ball leaning on a wall under tilt touches it at 2 mm/s four times a frame: that is resting, not a hit (Mac check of build 1036: 2000 events in 7 s) */
  }

  // spin for the picture: the ball turns about the axis across its travel
  const sp = Math.hypot(v.x, v.z);
  if (b.contact && sp > 1e-3) { const a = sp * dt / R * (1 - 0.55 * gl) /* on ice it turns less than it travels */, s = Math.sin(a / 2) / sp, c = Math.cos(a / 2); b.q = qmul([v.z * s, 0, -v.x * s, c], b.q); }
}

// The top of the inner wall under the ball's centre, if the ball came down onto it from above (it was over the top a step ago); else null.
function wallTop(board, p, R, dy) {
  let top = null; const was = p.y - dy - R;
  for (const w of board.walls) { if (w.outer || w.soft || was < w.h - 0.5) continue;
    if (w.round ? Math.hypot(p.x - w.cx, p.z - w.cz) > w.round : (p.x < w.x0 || p.x > w.x1 || p.z < w.z0 || p.z > w.z1)) continue;
    if (top === null || w.h > top) top = w.h; }
  return top;
}

// Two balls meeting, on the board or in the air (for every body that rolls: the player's ball and any other on the board).
// Plain spheres: they are pushed apart along the line between centres and swap momentum along it by their masses, with the
// metal's bounce. Returns the knock's speed (0 when they do not touch) and reports it in out.
export function collideBalls(a, b, out) {
  const dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, dz = b.p.z - a.p.z, d = Math.hypot(dx, dy, dz), R = a.r + b.r;
  if (d >= R || d < 1e-9 || a.tube || b.tube) return 0;
  const nx = dx / d, ny = dy / d, nz = dz / d, ma = a.mass, mb = b.mass, push = R - d;
  a.p.x -= nx * push * mb / (ma + mb); a.p.y -= ny * push * mb / (ma + mb); a.p.z -= nz * push * mb / (ma + mb);
  b.p.x += nx * push * ma / (ma + mb); b.p.y += ny * push * ma / (ma + mb); b.p.z += nz * push * ma / (ma + mb);
  const vn = (b.v.x - a.v.x) * nx + (b.v.y - a.v.y) * ny + (b.v.z - a.v.z) * nz; if (vn >= 0) return 0;
  const e = mat(a.mat).bounce * mat(b.mat).bounce, j = -(1 + e) * vn / (1 / ma + 1 / mb);
  a.v.x -= j / ma * nx; a.v.y -= j / ma * ny; a.v.z -= j / ma * nz; b.v.x += j / mb * nx; b.v.y += j / mb * ny; b.v.z += j / mb * nz;
  if (Math.abs(ny) > 0.2 || !a.contact || !b.contact) { a.air = a.air || !a.contact; b.air = b.air || !b.contact; } /* knocked about in the air: they come down bouncing */
  out.push({ kind: 'clash', a, b, speed: -vn, x: a.p.x + nx * a.r, y: a.p.y + ny * a.r, z: a.p.z + nz * a.r }); return -vn;
}

function qmul(a, b) {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  const q = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
