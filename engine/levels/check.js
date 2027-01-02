// The level format, and the check every board must pass before it is built. A level is data only.
//   id       save key (never change once shipped)       name     shown to the player
//   floor    a floor row of the material table           wall     optional wall material (default birchWall)
//   weather  a recipe name from matter/weather.js        ball     optional { r, mat } (default 5.6 mm bronze)
//   start    [x, z]                                      end      [x, z, r] the finish hole
//   puddles  [[x, z, r]] water lying in a shallow dish on bare wood (the ball slides through it: tilt bites 40% less)
//   pegs     [[x, z, r]] round dowels (r 0.8 to 8 mm)
//   walls    [[x0, x1, z0, z1]]                           holes    [[x, z, r]]
//   damage   optional 'none' | 'light' | 'full' (default full): what the board does to the ball. light = fine scratches only, never a dent
//   bags     optional [[x0, x1, z0, z1]] impact bags: leather padding, 4 to 9 mm thick and 10 to 40 mm long, one long side flush
//            against a wall or the box side. The ball sinks in, is handed back gently and takes no mark from it
//   end2     optional [x, z, r] a second way out (the descent's choice); pull optional 0 to 1: how the tilt's pull follows the ball's size
//            (1 = in step, the game's rule and the default; 0.5 = by its square root); day optional true: daylight shines up the finish hole
//   par      optional seconds: a board left under it joins time attack, and past it the light goes (rules/par.js)
//   turbo    optional [[x0, x1, z0, z1, dir]] strips that drive the ball toward dir (degrees, 0 = right, 90 = down the screen). A sixth number is its strength in degrees of tilt (4 if left out); above 5, the most a hand can tilt, only a run-up gets a ball through against it
//   wax      optional [[x, z, r]] waxed patches: a third of the grip, back the moment the ball leaves
//   portals  optional [{ in: [x, z, r], out: [x, z, r], dir, lean, kick }] Backrooms: the ball falls in one hole and is thrown out of the other,
//            drilled at lean degrees (20 to 80) above the floor and pointing dir degrees (0 = right, 90 = down the screen); kick 0 to 4 (rules/portal.js)
//   fall     optional 'abyss': a fall down a hole follows the ball into the dark (Backrooms) instead of the box's own scenes
//   medals   optional { gold, silver, bronze, author } seconds; author = the bot run that touches nothing
// Written by the level generator, never typed by hand (all optional):
//   seed     integer the board was generated from, so it can be rebuilt
//   acts     what the maze does during the run, a list of { kind, ... } (the act slot's own checker reads the rest)
//   line     [[x, z, v], ...] the clean racing line with its planned speed in mm/s (ghost, splits, wear hint)
//   turns    integer, the level's turn count        splits   [s, ...] mm along line where each turn ends
//   play     { road, gold, gate } mm: lane width less the ball, as the board was dressed
// Millimetres on the 65 x 141.3 design box, x right, z toward the bottom of the screen, the centre at 0.
import { MAT } from '../core/materials.js';
import { WEATHER } from '../matter/weather.js';
import { BOX } from '../core/board.js';

const FIELDS = new Set(['id', 'name', 'floor', 'cover', 'water', 'wall', 'weather', 'sun', 'ball', 'start', 'end', 'walls', 'holes', 'medals', 'seed', 'line', 'turns', 'splits', 'play', 'acts', 'rim', 'damage', 'bags', 'guide', 'pegs', 'puddles', 'tall', 'wet', 'glint', 'portals', 'fall', 'end2', 'turbo', 'wax', 'pull', 'day', 'par', 'depth', 'spot']);
export function checkLevel(L) {
  const bad = [], num = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
  for (const k of Object.keys(L)) if (!FIELDS.has(k)) bad.push('unknown field: ' + k);
  if (typeof L.id !== 'string' || !L.id) bad.push('id missing');
  if (!MAT[L.floor] || MAT[L.floor].roll === undefined) bad.push('floor is not a floor material: ' + L.floor);
  if (L.wall && !MAT[L.wall]) bad.push('unknown wall material: ' + L.wall);
  if (!WEATHER[L.weather]) bad.push('unknown weather: ' + L.weather);
  if (L.water && !(L.water.depth >= 0.1 && L.water.depth <= 6 && (L.water.rain === undefined || (L.water.rain > 0 && L.water.rain <= 5)) && Object.keys(L.water).every((k) => k === 'depth' || k === 'rain'))) bad.push('water must be { depth, rain? }: 0.1 to 6 mm deep, rain up to 5 mm a minute');
  if (L.sun !== undefined && !(L.sun >= -180 && L.sun <= 180)) bad.push('sun must be a direction in degrees, -180 to 180 (0 = from the top of the screen, + = from the left)');
  if (L.cover) { const c = L.cover, m = MAT[c.mat]; if (!m || !m.packed) bad.push('cover is not a loose material: ' + c.mat); if (Object.keys(c).some((k) => !['mat', 'depth', 'sink', 'flow', 'heaps', 'fill', 'bury', 'firm', 'deep', 'keep'].includes(k))) bad.push('cover has unknown fields'); if ((c.flow || c.heaps || c.fill !== undefined || c.bury !== undefined) && c.mat !== 'sand') bad.push('only sand takes flow, heaps, fill, bury'); if (c.keep !== undefined && (typeof c.keep !== 'boolean' || c.flow)) bad.push('keep is true or false, and not for sand that moves (it starts fresh each try)'); if ((c.firm !== undefined || c.deep !== undefined) && c.mat !== 'mud') bad.push('only mud takes firm, deep'); if (c.firm !== undefined && !(Array.isArray(c.firm) && c.firm.length <= 6 && c.firm.every((q) => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite) && Math.abs(q[1] - q[0]) >= 4 && Math.abs(q[3] - q[2]) >= 4))) bad.push('firm is up to 6 boxes [x0, x1, z0, z1], each 4 mm or more a side'); if (c.deep !== undefined && !(c.deep > 0 && c.deep <= 0.9 && c.sink)) bad.push('deep is 0..0.9 of the ball radius and needs sink'); if (c.heaps && !(Array.isArray(c.heaps) && c.heaps.every((q) => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite) && q[2] >= 2 && q[3] > 0 && q[3] <= 12))) bad.push('heaps are [x, z, r >= 2, height 0..12 mm]'); if (c.fill !== undefined && !(c.fill >= 0 && c.fill <= 40)) bad.push('fill must be 0 to 40 mm'); if (c.bury !== undefined && !(c.bury > 0 && c.bury <= 3)) bad.push('bury must be over 0, up to 3 mm'); if (c.sink && c.mat !== 'mud') bad.push('only mud takes sink'); if (c.depth !== undefined && !(c.depth >= 0.2 && c.depth <= 8)) bad.push('cover depth must be 0.2 to 8 mm'); }
  if (!num(L.start, 2)) bad.push('start must be [x, z]');
  if (!num(L.end, 3)) bad.push('end must be [x, z, r]');
  for (const w of L.walls || []) if (!num(w, 4) || w[0] >= w[1] || w[2] >= w[3]) bad.push('wall must be [x0, x1, z0, z1] with x0 < x1, z0 < z1');
  for (const h of L.holes || []) if (!num(h, 3) || h[2] <= 0) bad.push('hole must be [x, z, r]');
  for (const g of L.puddles || []) if (!(num(g, 3) || num(g, 4) || num(g, 5) || num(g, 6)) || !(g[2] >= 2 && g[2] <= 30)) bad.push('puddle must be [x, z, r] or [x, z, r, shape, turn, mirrored]: r 2 to 30 mm');
  { // holes never touch a wall or each other (robert Dec 30: 'holes never ever intersect with walls'). Measured on the board as it is played (the one 1.6 shape), with a margin that shrinks with the ball.
    const zs = 1.6 * 65 / 141.3, m = Math.max(0.4, ((L.ball && L.ball.r) || 5.6) / 11.2), hs = [...(L.holes || []), ...(Array.isArray(L.portals) ? L.portals.flatMap((P) => [P && P.in, P && P.out]) : []), ...(L.end2 ? [L.end2] : []), ...(L.end ? [L.end] : [])].filter((h) => Array.isArray(h) && h.length >= 3); const gw = Math.max(1.5, 0.3 * ((L.ball && L.ball.r) || 5.6)); /* the number agreed with the level generator and the release gate */ /* robert Dec 30: 'the holes needs always to be a bit away from walls': wood you can see between a hole's edge and any wall, dowel or the box side, at least 1 mm and a quarter of the ball's radius */
    hs.forEach(([x, z, r], i) => { const Z = z * zs, tag = i === hs.length - 1 && L.end ? 'the finish hole' : 'hole ' + (i + 1);
      if (Math.abs(x) + r + gw > 32.5 || Math.abs(Z) + r + gw > 52) bad.push(tag + ' is too near the box side');
      for (const w of L.walls || []) if (Array.isArray(w) && Math.hypot(Math.max(w[0] - x, x - w[1], 0), Math.max(w[2] * zs - Z, Z - w[3] * zs, 0)) < r + gw) { bad.push(tag + ' is too near a wall'); break; }
      for (const p of L.pegs || []) if (Math.hypot(p[0] - x, p[1] * zs - Z) < r + p[2] + gw) { bad.push(tag + ' is too near a dowel'); break; }
      for (let j = 0; j < i; j++) if (Math.hypot(hs[j][0] - x, hs[j][1] * zs - Z) < r + hs[j][2] + m) { bad.push(tag + ' touches hole ' + (j + 1)); break; } }); }
  if (L.puddles && L.puddles.length && L.cover) bad.push('puddles lie on bare wood only: a covered board makes its own in the ruts');
  for (const g of L.pegs || []) if (!num(g, 3) || !(g[2] >= 0.8 && g[2] <= 8)) bad.push('peg must be [x, z, r]: a round dowel, r 0.8 to 8 mm');
  if (L.cover && L.cover.mat === 'sand' && (L.water || (WEATHER[L.weather] && WEATHER[L.weather].rain))) bad.push('sand and water never share a board (robert Dec 28: sand cannot pour down a hole that holds water)');
  if (L.floor === 'ice' && (L.cover || L.water)) bad.push('an iced board takes no cover and no water');
  if (L.damage !== undefined && !['none', 'light', 'full'].includes(L.damage)) bad.push("damage must be 'none', 'light' or 'full'");
  if (L.bags !== undefined) { if (!Array.isArray(L.bags)) bad.push('bags must be a list of [x0, x1, z0, z1]'); else for (const b of L.bags) {
    if (!num(b, 4) || b[0] >= b[1] || b[2] >= b[3]) { bad.push('bag must be [x0, x1, z0, z1] with x0 < x1, z0 < z1'); continue; }
    const lx = b[1] - b[0], lz = b[3] - b[2], thin = Math.min(lx, lz), long = Math.max(lx, lz), alongX = lx >= lz, e = 0.1, hw = BOX.w / 2, hh = BOX.h / 2;
    if (thin < 4 || thin > 9 || long < 10 || long > 40) bad.push('bag must be 4 to 9 mm thick and 10 to 40 mm long: ' + b);
    if (b[0] < -hw - e || b[1] > hw + e || b[2] < -hh - e || b[3] > hh + e) bad.push('bag outside the box: ' + b);
    const lap = (a0, a1, c0, c1) => Math.min(a1, c1) - Math.max(a0, c0), sides = [...(L.walls || []).filter((w) => num(w, 4)), [-hw - 9, -hw, -hh, hh], [hw, hw + 9, -hh, hh], [-hw, hw, -hh - 9, -hh], [-hw, hw, hh, hh + 9]];
    let flush = false; for (const w of sides) { if (lap(b[0], b[1], w[0], w[1]) > e && lap(b[2], b[3], w[2], w[3]) > e) bad.push('bag overlaps a wall: ' + b);
      if (alongX ? (lap(b[0], b[1], w[0], w[1]) >= long - e && (Math.abs(b[2] - w[3]) < e || Math.abs(b[3] - w[2]) < e)) : (lap(b[2], b[3], w[2], w[3]) >= long - e && (Math.abs(b[0] - w[1]) < e || Math.abs(b[1] - w[0]) < e))) flush = true; }
    if (!flush) bad.push('bag must lie with one long side flush against a wall or the box side: ' + b);
    for (const h of [...(L.holes || []), L.end]) if (num(h, 3) && Math.hypot(h[0] - Math.max(b[0], Math.min(b[1], h[0])), h[1] - Math.max(b[2], Math.min(b[3], h[1]))) < h[2]) bad.push('bag over a hole: ' + b);
    if (num(L.start, 2) && Math.hypot(L.start[0] - Math.max(b[0], Math.min(b[1], L.start[0])), L.start[1] - Math.max(b[2], Math.min(b[3], L.start[1]))) < ((L.ball && L.ball.r) || 5.6) + 1) bad.push('bag on the start: ' + b); } }
  if (L.portals !== undefined) { if (!Array.isArray(L.portals)) bad.push('portals must be a list'); else for (const P of L.portals) { if (!P || !num(P.in, 3) || !num(P.out, 3)) { bad.push('portal must be { in: [x, z, r], out: [x, z, r], dir, lean, kick }'); continue; }
    if (Object.keys(P).some((k) => !['in', 'out', 'dir', 'lean', 'kick'].includes(k))) bad.push('portal has unknown fields'); if (P.lean !== undefined && !(P.lean >= 20 && P.lean <= 80)) bad.push('portal lean must be 20 to 80 degrees'); if (P.kick !== undefined && !(P.kick >= 0 && P.kick <= 4)) bad.push('portal kick must be 0 to 4'); if (P.dir !== undefined && !Number.isFinite(P.dir)) bad.push('portal dir must be degrees'); } }
  if (L.fall !== undefined && L.fall !== 'abyss' && L.fall !== 'box') bad.push("fall must be 'abyss' (the default) or 'box' (the shallow box and its tray scenes)");
  if (L.seed !== undefined && !Number.isInteger(L.seed)) bad.push('seed must be an integer');
  if (L.rim !== undefined && !(L.rim >= 6 && L.rim <= 40)) bad.push('rim must be a height from 6 to 40 mm');
  if (L.acts !== undefined && !(Array.isArray(L.acts) && L.acts.every((a) => a && typeof a === 'object' && typeof a.kind === 'string'))) bad.push('acts must be a list of { kind, ... } (each act is checked by engine/act)');
  if (L.turns !== undefined && !Number.isInteger(L.turns)) bad.push('turns must be an integer');
  if (L.guide !== undefined && !['line', 'numbers', 'none'].includes(L.guide)) bad.push('guide must be line, numbers or none');
  if (L.line !== undefined && !(Array.isArray(L.line) && L.line.length > 1 && L.line.every((p) => num(p, 3)))) bad.push('line must be [[x, z, v], ...]');
  if (L.splits !== undefined && !(Array.isArray(L.splits) && L.splits.every(Number.isFinite))) bad.push('splits must be numbers');
  if (L.play !== undefined) { const p = L.play; if (!p || ![p.road, p.gold, p.gate].every(Number.isFinite)) bad.push('play must be { road, gold, gate }'); else if (p.road < p.gate) bad.push('lane narrower than its gate: ' + p.road + ' < ' + p.gate); }
  const inBox = (x, z, r) => Math.abs(x) + r <= BOX.w / 2 && Math.abs(z) + r <= BOX.h / 2;
  if (num(L.start, 2) && !inBox(L.start[0], L.start[1], (L.ball && L.ball.r) || 5.6)) bad.push('start outside the box');
  if (L.end2 !== undefined && !num(L.end2, 3)) bad.push('end2 must be [x, z, r]');
  if (L.pull !== undefined && !(L.pull >= 0 && L.pull <= 1)) bad.push('pull must be 0 to 1');
  if (L.day !== undefined && typeof L.day !== 'boolean') bad.push('day must be true or false');
  if (L.par !== undefined && !(L.par > 0)) bad.push('par must be seconds above 0');
  for (const t of L.turbo || []) if (!(num(t, 5) || (num(t, 6) && t[5] > 0 && t[5] <= 30)) || t[0] >= t[1] || t[2] >= t[3]) bad.push('turbo must be [x0, x1, z0, z1, dir]');
  for (const w of L.wax || []) if (!num(w, 3) || !(w[2] >= 2 && w[2] <= 30)) bad.push('wax must be [x, z, r]: r 2 to 30 mm');
  if ((L.turbo || L.wax) && (L.cover || L.water || L.floor === 'ice')) bad.push('turbo and wax lie on bare wood only');
  for (const h of [...(L.holes || []), ...(L.end2 ? [L.end2] : []), L.end]) if (num(h, 3) && !inBox(h[0], h[1], h[2])) bad.push('hole outside the box: ' + h);
  return bad;
}
