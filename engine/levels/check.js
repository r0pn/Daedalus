// The level format, and the check every board must pass before it is built. A level is data only.
//   id       save key (never change once shipped)       name     shown to the player
//   floor    a floor row of the material table           wall     optional wall material (default birchWall)
//   weather  a recipe name from matter/weather.js        ball     optional { r, mat } (default 5.6 mm bronze)
//   start    [x, z]                                      end      [x, z, r] the finish hole
//   walls    [[x0, x1, z0, z1]]                           holes    [[x, z, r]]
//   medals   optional { gold, silver, bronze } seconds
// Millimetres on the 65 x 141.3 design box, x right, z toward the bottom of the screen, the centre at 0.
import { MAT } from '../core/materials.js';
import { WEATHER } from '../matter/weather.js';
import { BOX } from '../core/board.js';

const FIELDS = new Set(['id', 'name', 'floor', 'wall', 'weather', 'ball', 'start', 'end', 'walls', 'holes', 'medals']);
export function checkLevel(L) {
  const bad = [], num = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
  for (const k of Object.keys(L)) if (!FIELDS.has(k)) bad.push('unknown field: ' + k);
  if (typeof L.id !== 'string' || !L.id) bad.push('id missing');
  if (!MAT[L.floor] || MAT[L.floor].roll === undefined) bad.push('floor is not a floor material: ' + L.floor);
  if (L.wall && !MAT[L.wall]) bad.push('unknown wall material: ' + L.wall);
  if (!WEATHER[L.weather]) bad.push('unknown weather: ' + L.weather);
  if (!num(L.start, 2)) bad.push('start must be [x, z]');
  if (!num(L.end, 3)) bad.push('end must be [x, z, r]');
  for (const w of L.walls || []) if (!num(w, 4) || w[0] >= w[1] || w[2] >= w[3]) bad.push('wall must be [x0, x1, z0, z1] with x0 < x1, z0 < z1');
  for (const h of L.holes || []) if (!num(h, 3) || h[2] <= 0) bad.push('hole must be [x, z, r]');
  const inBox = (x, z, r) => Math.abs(x) + r <= BOX.w / 2 && Math.abs(z) + r <= BOX.h / 2;
  if (num(L.start, 2) && !inBox(L.start[0], L.start[1], (L.ball && L.ball.r) || 5.6)) bad.push('start outside the box');
  for (const h of [...(L.holes || []), L.end]) if (num(h, 3) && !inBox(h[0], h[1], h[2])) bad.push('hole outside the box: ' + h);
  return bad;
}
