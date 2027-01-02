// The author bot as a pilot for the real game page: the same control as levelgen/flow.mjs drive() (feed-forward tilt along
// the board's proven line plus corrections, a new tilt every 4 physics steps), stepped live so the board is drawn while it
// rolls. Used by the game's ?bench mode: a bot playthrough of every board with frame times measured. Lines come from
// shell/lines.js (made by tools/lines.mjs from the generator's author runs).
import { G, mat } from '../core/materials.js';
import { tick, STEP, TILT_MAX } from '../rules/run.js';
import { A, LAG, geom } from '../levelgen/flow.mjs';
export function makePilot(run, line) { // line = { p: [[x, z]], v: [mm/s] }
  const g = geom(line.p), v = line.v, n = g.p.length, b = run.ball, dt = 4 * STEP, TL = LAG + dt / 2, kp = 150, kd = 22, fr = mat(run.board.level.floor).roll * G, P = run.board.pull;
  let i0 = 0, cx0 = 0, cz0 = 0, ux = 0, uz = 0, k = 0;
  const idx = (s) => { let i = i0; while (i < n - 1 && g.s[i] < s) i++; return i; };
  function aim() { const p = b.p, vv0 = b.v; let best = 1e9, bi = i0; for (let i = Math.max(0, i0 - 3); i < Math.min(n, i0 + 40); i++) { const d = (p.x - g.p[i][0]) ** 2 + (p.z - g.p[i][1]) ** 2; if (d < best) { best = d; bi = i; } } i0 = Math.max(i0, bi);
    const sp = Math.hypot(vv0.x, vv0.z), j = idx(g.s[i0] + sp * TL), j2 = Math.min(n - 1, j + 1), dv = (v[j2] ** 2 - v[j] ** 2) / (2 * ((g.s[j2] - g.s[j]) || 1)), vv = v[j] ** 2 * g.k[j];
    let ax = dv * g.tx[j] - vv * g.tz[j], az = dv * g.tz[j] + vv * g.tx[j]; if (sp > 2) { ax += fr * vv0.x / sp; az += fr * vv0.z / sp; }
    const ex = g.p[i0][0] - p.x, ez = g.p[i0][1] - p.z, lat = -ex * g.tz[i0] + ez * g.tx[i0];
    ax += kp * lat * -g.tz[i0] + kd * (v[i0] * g.tx[i0] - vv0.x); az += kp * lat * g.tx[i0] + kd * (v[i0] * g.tz[i0] - vv0.z);
    const TM = TILT_MAX, cl = (a) => Math.max(-TM, Math.min(TM, a)), cx = cl(Math.asin(Math.max(-1, Math.min(1, ax / (A * P))))), cz = cl(Math.asin(Math.max(-1, Math.min(1, az / (A * P)))));
    ux = cl(cx + (cx - cx0) * (LAG / dt) * 0.8); uz = cl(cz + (cz - cz0) * (LAG / dt) * 0.8); cx0 = cx; cz0 = cz; }
  // one frame: the physics steps the frame owes, a new tilt every 4 steps (as drive() does); returns the events
  return { advance(dt0) { run.events.length = 0; run.acc += Math.max(0, Math.min(dt0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; if (k++ % 4 === 0) aim(); tick(run, ux, uz); } return run.events; }, get tilt() { return [ux, uz]; } };
}
