// A board built from level data. No drawing here: the game, the bots and the level generator all read this.
// Frame: mm, x to the right of the screen, z toward the bottom, y up, the board's centre at 0, the floor top at y = 0.
import { mat } from './materials.js';

export const BOX = { w: 65, h: 141.3, wallH: 12, wallT: 6.4, floorT: 6, depth: 200 }; /* depth: how far a ball falls down a hole before the dark takes it. 34 until Dec 28 (robert: 'the ball tends to disappear too fast, let them fall deeper'): 200 mm is a fifth of a second of real fall */ // the design box (iPhone 17 Pro screen)

// level: see levels/check.js for the format. aspect = screen height / width; the box follows the real screen,
// positions stretch along z with it and holes stay round.
export const SHAPE = 1.6; /* the board's one shape, long side over short (robert Dec 30: 'every screen get the same board shape'). It fits whole in Safari with its bars; a taller screen shows the box's ends and the table past them. Times, lines and medals are then the same on every phone. */
export function makeBoard(level) {
  const W = BOX.w, H = W * SHAPE, zs = H / BOX.h;
  const hole = ([x, z, r], end) => ({ x, z: z * zs, r, end });
  const holes = (level.holes || []).map((h) => hole(h, false));
  (level.portals || []).forEach((P, i) => { const a = hole(P.in, false), b = hole(P.out, false), d = (P.dir || 0) * Math.PI / 180, lean = Math.max(20, Math.min(80, P.lean || 55)) * Math.PI / 180;
    b.bore = { ux: Math.cos(d), uz: Math.sin(d), lean }; a.link = b; a.portal = b.portal = i; a.kick = P.kick === undefined ? 2.6 : P.kick; holes.push(a, b); }); /* portals (Backrooms): a hole that takes the ball and a hole drilled at an angle (dir: the way it points across the board, degrees, 0 = right, 90 = toward the bottom; lean: degrees above the floor) that throws it back out. The throwing hole only throws: a ball that drops into it is lost like in any hole (Mac on 1943: re-throwing from it looped for ever when the tilt led back into it) */
  holes.push(hole(level.end, true)); if (level.end2) { holes.push(hole(level.end2, true)); holes[holes.length - 1].exit = 1; } /* a board with a choice (the descent): two ways out, the run is won through either; hole.exit says which (0 = end, 1 = end2) */
  const T = BOX.wallT, wallMat = level.wall || 'birchWall';
  const br = level.ball && level.ball.r || 5.6, innerH = level.tall ? BOX.wallH : Math.max(2.5, (BOX.wallH - 1.5) * Math.min(1, br / 5.6)) + 1.5; /* level field tall: inner walls keep the full 12 mm whatever the ball (robert Dec 30) */ /* inner walls stand as high as suits the ball: a small ball in full-height walls rolls at the bottom of trenches */
  const rimH = level.rim || BOX.wallH; /* the box rim's height: a level may ask for a taller rim (its shadow then covers the whole ball, not just its foot) */
  const rect = (x0, x1, z0, z1, outer) => ({ x0, x1, z0, z1, outer, mat: wallMat, h: outer ? rimH : innerH });
  const walls = (level.walls || []).map(([x0, x1, z0, z1]) => rect(x0, x1, z0 * zs, z1 * zs, false));
  for (const [x, z, r] of level.pegs || []) walls.push({ ...rect(x - r, x + r, z * zs - r, z * zs + r, false), round: r, cx: x, cz: z * zs }); /* round dowels standing on the board (robert Dec 29: 'i dont like the big pegs, they should be round dowels if any', 'make pegs round tubes'). To everything that only needs to know roughly where wood stands (the cover, water, the road) a dowel is the square round it; the ball and the picture take it as round */
  for (const [x0, x1, z0, z1] of level.bags || []) { const t = z1 - z0, lo = Math.abs(z0 + BOX.h / 2) < 0.01, hi = Math.abs(z1 - BOX.h / 2) < 0.01; /* a bag against the box's top or bottom side keeps its real thickness (a squeezed bag is too thin to stop the ball) */
    walls.push({ x0, x1, z0: lo ? -H / 2 : hi ? H / 2 - t : z0 * zs, z1: lo ? -H / 2 + t : hi ? H / 2 : z1 * zs, outer: false, mat: 'leatherBag', h: 9.5, soft: true }); } /* impact bags: soft walls (their length along z stretches with the screen like everything else; put them along x on a tall screen if their size matters) */
  walls.push(rect(-W / 2 - T, -W / 2, -H / 2 - T, H / 2 + T, true), rect(W / 2, W / 2 + T, -H / 2 - T, H / 2 + T, true),
    rect(-W / 2, W / 2, -H / 2 - T, -H / 2, true), rect(-W / 2, W / 2, H / 2, H / 2 + T, true));
  const pushes = (level.turbo || []).map(([x0, x1, z0, z1, d, deg]) => { const a = d * Math.PI / 180; return { x0, x1, z0: z0 * zs, z1: z1 * zs, ux: Math.round(Math.cos(a) * 1e6) / 1e6, uz: Math.round(Math.sin(a) * 1e6) / 1e6, k: deg ? Math.sin(deg * Math.PI / 180) : 0 }; }), waxed = (level.wax || []).map(([x, z, r]) => ({ x, z: z * zs, r })), pull = Math.pow(br / 5.6, level.pull === undefined ? 1 : level.pull); /* pull: how much of the tilt reaches this ball. 1 (the game's rule, robert Dec 27) = in step with its size; 0.5 = halfway, by the square root (robert Jan 1: 'does it make sense that it sticks more when smaller? perhaps not!') */
  const floor = mat(level.floor), wetFloor = { ...floor, ...mat('water') }; const worn = { ...floor }, wornOf = (F, p) => { Object.assign(worn, F); worn.roll = F.roll * (1 - 0.6 * p); worn.drag = F.drag * (1 - 0.5 * p); return worn; }; /* a polished lane: the same wood, easier to roll on */
  return {
    level, W, H, zs, holes, walls, floorName: level.floor, glide: floor.glide || 0, floorT: BOX.floorT, abyss: level.fall !== 'box', depth: level.fall !== 'box' ? 1400 : BOX.depth, /* Dec 30 late, robert: 'the ball could take more time to disappear in the hole, to give the feeling the hole is deeper' and 'the ball doesn't fall into the abyss as asked ... it should work for cut scene and usual game view': every hole is an abyss now (it began as a Backrooms field); level field fall: 'box' brings the shallow box and its tray scenes back */ wallH: BOX.wallH, rimH,
    start: { x: level.start[0], z: level.start[1] * zs },
    ball: { r: (level.ball && level.ball.r) || 5.6, mat: (level.ball && level.ball.mat) || 'bronze' },
    pull, pushes, waxed,
    pushAt(x, z) { for (const t of pushes) if (x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1) return t; return null; }, // the turbo strip here, if any: it drives the ball its way as hard as 4 degrees of tilt
    waxAt(x, z) { for (const w of waxed) if ((x - w.x) ** 2 + (z - w.z) ** 2 < w.r * w.r) return true; return false; }, // waxed wood: a third of the tilt's bite, and grip is back the moment the ball leaves it
    // the two questions every system asks the board
    sink: (() => { const k = level.cover && level.cover.mat === 'mud' && level.cover.sink; if (!k) return null; const o = k === true ? {} : k; return { v: o.v || 40, t: o.t || 1, deg: o.deg || 2.5, roll: o.roll === undefined ? 0.012 : o.roll, deep: level.cover.deep > 0 ? Math.min(0.9, level.cover.deep) : 0 /* THE BOG (mud board 23, studio Jan 1): a sunk ball goes down by this share of its radius (as far as the mud is deep) and does not pop out: held past deg, it climbs out over `out` seconds, then rolls. No lurch */, out: o.out || 0.6, lurch: level.cover.deep > 0 ? 0 : o.lurch === undefined ? 0.3 : o.lurch /* seconds the mud drags a tenth after a sunk ball breaks free; 0 = no lurch */ }; })(), // TRIAL: mud that a slow ball sinks into (cover.sink: true or { v mm/s, t s, deg, roll })
    water: null,                           // the sheet of water on this board, if the level pours one (set by the run)
    loose: null,                           // the layer of sand, snow or mud lying on this board, if the level pours one (set by the run)
    caps: null,                            // the snow lying on the walls of a snow board (set by the run)
    rims: null,                            // how far the ball has rounded each hole's edge, sector by sector (set by the run; the numbers live in hole.edge)
    marks: null,                           // the bruises hard knocks have left in the walls (set by the run)
    ice: null,                             // an iced board: the thin lids over its holes and the lines the ball has cut (set by the run; a lid's strength lives in hole.lid)
    polish: null,                          // how smooth the ball has rubbed the bare wood, cell by cell (set by the run on bare boards)
    // top of the ground here; with a ball, where that ball's underside comes to rest (a heavy ball sinks into loose matter)
    heightAt(x, z, ball) { const L = this.loose; if (!L) return 0; if (!ball) return L.depthAt(x, z); const v = L.supportAt(x, z, ball); return ball.sink > 0 && this.sink && this.sink.deep ? Math.max(Math.min(v, 0.15), v - ball.sink * this.sink.deep * ball.r) : v; }, /* in a bog the sunk ball is seen going down */
    firm: ((level.cover && level.cover.mat === 'mud' && level.cover.firm) || []).map(([x0, x1, z0, z1]) => [Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1) * zs, Math.max(z0, z1) * zs]), /* firm ground in the mud (stored measures, as walls): the ball never sinks there, and it is drawn drier and lighter */
    firmAt(x, z) { for (const f of this.firm) if (x > f[0] && x < f[1] && z > f[2] && z < f[3]) return true; return false; },
    wetRule: Array.isArray(level.wet) ? [Math.max(.05, +level.wet[0] || .5), Math.max(1, +level.wet[1] || 40)] : null,
    grip(x, z) { const A = this.water; if (!A || this.loose) return 1; const d = A.depth(x, z); return d > 0.15 ? 0.33 + 0.67 * Math.max(0, Math.min(1, (d - 1) / 1.5)) : 1; } /* the studio's one water rule (Dec 30): in standing water the tilt has a third of its bite; the ball then stays wet for 1.5 s (core/ball.js, ball.wet) */, // how much of the tilt's pull reaches the ball here: on a wet film the wood has less hold on it, so it steers and brakes late (not slower: it keeps what speed it has)
    matAt(x, z, ball) { const L = this.loose, A = this.water, at = L && L.matAt(x, z, ball); if (at) return at; const dW = A ? A.depth(x, z) : 0; if (dW > 0.15) { const sm = Math.max(0, Math.min(1, (dW - 1) / 1.5)); wetFloor.roll = floor.roll * 0.6 + 0.003 * sm; wetFloor.drag = 0.9 * sm; } /* robert Dec 28: 'rain = slide'. A film or a puddle on wood carries the ball: it loses almost nothing rolling through; only water deep enough to plough through (over 1 mm) slows it */ const F = dW > 0.15 ? wetFloor : floor, p = this.polish ? this.polish.at(x, z) : 0; return p > 0 ? wornOf(F, p) : F; }, // what is under the ball here
    holeAt(x, z) { for (const h of holes) if (!(h.lid > 0) && !h.shut /* filled with sand, or still buried: floor */ && (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r) return h; return null; }, // a hole still under its lid of ice is floor
  };
}
