// The act slot: the maze acting against the player. Rules only, no drawing, no clock, no random: it steps with the run,
// so the bots, the game and a replay all see the same act at the same step.
//
// Every act has the same three parts (designers' list, Dec 27):
//   tell     one knock from under the board, TELL seconds before anything moves (the plug rattles, the slot shows)
//   act      the board changes: a plugged hole opens, a gate rises or drops, the board leans by itself, the lane you
//            used last is shut, the ball shrinks or grows
//   way out  the act never lands on the ball: it waits while the ball is on top of it or about to cross it, and a
//            board ships only if the bot's line through every act's worst case still finishes (act/prove.mjs)
//
// Level field `acts` (checked by act/check.js), millimetres on the design box like every other field:
//   { kind: 'open', hole: [x, z, r], when }          a plugged old hole that pops open
//   { kind: 'gate', wall: [x0, x1, z0, z1], up, when } a gate that rises out of its slot (up: true) or drops into it (up: false)
//   { kind: 'lean', deg: [ax, az], hold, when }        the board leans on its own (the side knobs turn); the hand can fight it
//   { kind: 'learn', lanes: [[x0, x1, z0, z1], ...] }  from the second try on, the lane you rolled through last is gated shut
//   { kind: 'size', at: [x, z], r }                    a token: touching it changes the ball's radius to r (live size, act/size.js)
//   when: { zone: [x, z, r] } the ball comes within r of a point (the maze reacts) | { t: s } at a fixed time | absent = at the start
import { setSize, stepSize } from './size.js';

export const TELL = 0.7;            // seconds between the knock and the act
const RATTLE = 1 / 6;               // the plug keeps knocking this often while it waits
const RISE = 0.25, DROP = 0.35;     // how long a gate takes to come up, to go down
const RAMP = 0.3;                   // a lean comes in and goes out over this long
const AHEAD = 0.15;                 // an act never lands where the ball is, or will be within this long (the knock was the warning)

// The board as the page builds it: act holes are cut in the floor from the start (plugged ones are covered by a dowel).
export function boardLevel(level) {
  const L = { ...level }; delete L.acts;
  const extra = (level.acts || []).filter((a) => a.kind === 'open').map((a) => a.hole);
  if (extra.length) L.holes = [...(level.holes || []), ...extra];
  return L;
}

// mem: kept by the page across tries of the same board (the maze remembers your line). Pass {} the first time.
export function makeActs(run, specs, mem = {}) {
  const board = run.board, zs = board.zs, R0 = board.ball.r;
  const Z = (z) => z * zs, rect = (w) => ({ x0: w[0], x1: w[1], z0: Z(w[2]), z1: Z(w[3]), outer: false, mat: board.walls[0].mat, h: board.wallH, gate: true });
  mem.lanes = mem.lanes || []; mem.tries = mem.tries || 0;
  const A = specs.map((s, i) => {
    const a = { i, s, kind: s.kind, phase: 'wait', t: 0, k: 0, rattle: 0 };
    if (s.when && s.when.zone) a.zone = { x: s.when.zone[0], z: Z(s.when.zone[1]), r: s.when.zone[2] };
    if (s.when && s.when.t !== undefined) a.at = s.when.t;
    if (s.kind === 'open') { a.hole = board.holes.find((h) => !h.end && Math.abs(h.x - s.hole[0]) < 1e-6 && Math.abs(h.z - Z(s.hole[1])) < 1e-6); a.r0 = s.hole[2]; }
    if (s.kind === 'gate') a.wall = rect(s.wall);
    if (s.kind === 'learn') a.walls = s.lanes.map(rect);
    if (s.kind === 'size') a.tok = { x: s.at[0], z: Z(s.at[1]), r: s.r };
    return a;
  });
  const acts = { list: A, events: [], tilt: [0, 0], mem, R0, wallsChanged: false };

  const addWall = (w) => { if (!board.walls.includes(w)) { board.walls.push(w); acts.wallsChanged = true; } };
  const dropWall = (w) => { const j = board.walls.indexOf(w); if (j >= 0) { board.walls.splice(j, 1); acts.wallsChanged = true; } };
  // A plugged hole stays in the board's list (the picture, the wear and the light count holes by their place in it) with
  // no width: nothing falls into a hole of radius 0. Opening it gives the width back.
  const addHole = (a) => { a.hole.r = a.r0; };
  const dropHole = (a) => { a.hole.r = 0; if (a.hole.edge) a.hole.edge.fill(0); };
  const say = (kind, a, x, z) => acts.events.push({ kind, act: a, x, z });

  // fairness: the ball, and where it will be in the next `ahead` seconds, stays `gap` mm clear of a point or a box
  const clearOfPoint = (b, x, z, r, ahead) => { for (let f = 0; f <= 1; f += 0.125) { const px = b.p.x + b.v.x * ahead * f, pz = b.p.z + b.v.z * ahead * f; if (Math.hypot(px - x, pz - z) < r) return false; } return true; };
  const clearOfBox = (b, w, gap, ahead) => { for (let f = 0; f <= 1; f += 0.125) { const px = b.p.x + b.v.x * ahead * f, pz = b.p.z + b.v.z * ahead * f; if (px > w.x0 - gap && px < w.x1 + gap && pz > w.z0 - gap && pz < w.z1 + gap) return false; } return true; };

  // a new try: plugs back in, gates back where they started, the ball back to its own size; the lane you used last is chosen
  acts.reset = () => {
    acts.events.length = 0; acts.tilt[0] = acts.tilt[1] = 0; board.ball.r = R0; run.size = null;
    for (const a of A) {
      a.phase = 'wait'; a.t = 0; a.k = 0; a.rattle = 0; a.shut = -1; a.passed = new Set();
      if (a.kind === 'open' && a.hole) dropHole(a);
      if (a.kind === 'gate') { if (a.s.up) dropWall(a.wall); else { addWall(a.wall); a.k = 1; } }
      if (a.kind === 'learn') { for (const w of a.walls) dropWall(w); const use = mem.lanes; let best = -1, bv = 0.3; use.forEach((v, j) => { if (v > bv) { bv = v; best = j; } }); a.shut = best; }
      if (a.kind === 'size') a.phase = 'wait';
    }
    mem.tries++;
  };

  // once per physics step, before tick(): advances every act, moves the board, sets the lean the run must add to the tilt
  acts.step = (dt) => {
    acts.events.length = 0; const b = run.ball, R = b.r, playing = run.state === 'play'; let lx = 0, lz = 0;
    for (const a of A) {
      const s = a.s;
      if (a.phase === 'wait' && playing && a.kind !== 'size' && a.kind !== 'learn') {
        const go = a.zone ? Math.hypot(b.p.x - a.zone.x, b.p.z - a.zone.z) < a.zone.r : a.at !== undefined ? run.t >= a.at : true;
        if (go) { a.phase = 'tell'; a.t = 0; a.rattle = 0; say('knock', a, b.p.x, b.p.z); }
      }
      if (a.kind === 'learn' && a.phase === 'wait' && playing) {
        if (a.shut >= 0) { a.phase = 'tell'; a.t = 0; a.rattle = 0; const w = a.walls[a.shut]; say('knock', a, (w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2); }
      }
      if (a.kind === 'learn' && playing) for (let j = 0; j < a.walls.length; j++) { const w = a.walls[j]; if (b.p.x > w.x0 - R && b.p.x < w.x1 + R && b.p.z > w.z0 - R && b.p.z < w.z1 + R) a.passed.add(j); }
      if (a.phase === 'tell') {
        a.t += dt; a.rattle += dt; if (a.rattle >= RATTLE) { a.rattle -= RATTLE; say('rattle', a, b.p.x, b.p.z); }
        if (a.t >= TELL) {
          let fair = true;
          if (a.kind === 'open' && a.hole) fair = clearOfPoint(b, a.hole.x, a.hole.z, a.hole.r + R + 1, AHEAD);
          if (a.kind === 'gate' && s.up) fair = clearOfBox(b, a.wall, R + 1, AHEAD);
          if (a.kind === 'learn') fair = clearOfBox(b, a.walls[a.shut], R + 1, AHEAD);
          if (fair) { a.phase = 'on'; a.t = 0; say('act', a, b.p.x, b.p.z);
            if (a.kind === 'open' && a.hole) addHole(a);
            if (a.kind === 'gate' && s.up) addWall(a.wall);
            if (a.kind === 'learn') addWall(a.walls[a.shut]); }
        }
      } else if (a.phase === 'on') {
        a.t += dt;
        if (a.kind === 'gate' || a.kind === 'learn') { const up = a.kind === 'learn' || s.up; a.k = up ? Math.min(1, a.t / RISE) : Math.max(0, 1 - a.t / DROP); if (!up && a.k < 0.5) dropWall(a.wall); if (a.k === (up ? 1 : 0)) a.phase = 'done'; }
        if (a.kind === 'open') { a.k = Math.min(1, a.t / 0.6); if (a.k >= 1) a.phase = 'done'; }
        if (a.kind === 'lean') { const hold = s.hold || 1.2, e = Math.min(1, a.t / RAMP, Math.max(0, (hold + RAMP - a.t) / RAMP)); a.k = e; lx += s.deg[0] * e; lz += s.deg[1] * e; if (a.t > hold + RAMP) { a.phase = 'done'; a.k = 0; } }
      }
      if (a.kind === 'size' && a.phase === 'wait' && playing && b.p.y > 0 && Math.hypot(b.p.x - a.tok.x, b.p.z - a.tok.z) < R + 2.8) {
        a.phase = 'done'; setSize(run, a.tok.r); say('size', a, a.tok.x, a.tok.z);
      }
    }
    acts.tilt[0] = lx * Math.PI / 180; acts.tilt[1] = lz * Math.PI / 180;
    stepSize(run, dt);
  };

  // the try is over: the lanes the ball rolled through this time count most next time (older tries fade by half)
  acts.endTry = () => {
    for (const a of A) if (a.kind === 'learn') { for (let j = 0; j < a.walls.length; j++) mem.lanes[j] = (mem.lanes[j] || 0) * 0.5 + (a.passed.has(j) ? 1 : 0); }
  };

  // The board in every act's worst case, for the bot's line (the perfect line must survive all of them):
  // every act hole open, every gate that will rise up, every gate that drops still up, the lane to be shut shut.
  acts.worst = () => {
    const walls = board.walls.filter((w) => !w.gate), holes = board.holes.map((h) => { const a = A.find((q) => q.hole === h); return a ? { ...h, r: a.r0 } : h; });
    for (const a of A) {
      if (a.kind === 'gate') walls.push(a.wall);
      if (a.kind === 'learn' && a.shut >= 0) walls.push(a.walls[a.shut]);
    }
    return { ...board, walls, holes };
  };
  // the board as it starts, for a bot that does not know the maze will act (it shows whether an act bites)
  acts.naive = () => ({ ...board, walls: board.walls.slice(), holes: board.holes.filter((h) => h.r > 0) });

  acts.reset();
  return acts;
}
