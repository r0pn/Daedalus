// One run of one board: the state the game, the bots and the level generator all step. No drawing, no browser.
// Time moves in fixed steps, so the same inputs always give the same run on every machine.
import { G } from '../core/materials.js';
import { makeBoard } from '../core/board.js';
import { makeBall, stepBall, collideBalls } from '../core/ball.js';
import { enter as enterPortal, stepTube } from './portal.js';
import { makeLoose } from '../matter/loose.js';
import { makeWater } from '../matter/water.js';
import { lifeStep, lumpFn, dentRoll, toLocal } from './life.js'; import { makeWax } from '../matter/wax.js'; import { makePolish } from '../matter/polish.js'; import { makeMarks } from '../matter/marks.js'; import { makeRims } from '../matter/rims.js'; import { makeCaps } from '../matter/caps.js'; import { makeSpray } from '../matter/spray.js';
import { WEATHER } from '../matter/weather.js'; import { makeIce } from '../matter/ice.js';

export const STEP = 1 / 240;                      // seconds per physics step
export const TILT_MAX = 5 * Math.PI / 180;        // the most a player, a knob or a bot can tilt the board
const TILT_LAG = 0.052;                           // the board follows the hand with this lag, seconds (the frozen game's 0.06 s less the half frame it ran ahead at 60 fps)

// robert's standing rule (Dec 20: 'no rain on snow'; Dec 29, live 1508: 'why is there water appearing in the snow trails ... it was literally water
// flowing'): a snow-covered board never gets rain, so never rain water either. A rainy weather asked for on snow becomes the snow weather,
// here, once, so the rules, the picture and the page all see the same board.
export function fairWeather(level) { const wx = WEATHER[level.weather]; const m = level.cover && level.cover.mat; if (level.floor === 'ice' && wx && wx.rain) return { ...level, weather: 'snow' }; /* nor on ice */ return (m === 'snow' || m === 'sand') && wx && wx.rain ? { ...level, weather: m } : level; } /* sand the same way (robert Dec 28: never sand and water on one board): tapping rain on a sand board used to stop the page on the level check's refusal (Mac on 1735) */
export function makeRun(level, aspect) {
  level = fairWeather(level); const board = makeBoard(level, aspect);
  const run = { board, ball: null, state: 'ready', t: 0, acc: 0, tilt: { ax: 0, az: 0 }, up: { x: 0, y: 1, z: 0 }, events: [] };
  reset(run); return run;
}
export function reset(run) { run.lip = null; run.timeK = 1; /* a new try starts at full speed. robert on live 2205: 'why the tilt is so slow on the new build ?': the lip's slow motion kept its old clock, so after a fall taken while it was on, the next try ran five times slower until its own clock passed the old one */ const lv = run.board.level, cover = lv.cover, wx = WEATHER[lv.weather], pool = lv.water || (wx && wx.rain ? { depth: 0.22, rain: wx.rain } : lv.puddles && lv.puddles.length && !cover ? { depth: 0 } : null); /* rain lays a film and keeps feeding it */ { const old = run.board.loose, p = run.board.pour; /* RUTS THAT STAY (robert Dec 30: 'yes to ruts and winds drifts stay'; studio Jan 1: 'the one thing that makes mud remember you'): on a board whose cover says keep, the next try starts on the ground as the last one left it. run.fresh = true lays the first pour back once; a run that must leave no trace (run.noWear) never keeps */
    if (old && old.on && p && cover && cover.keep && !cover.flow && !run.noWear && !run.fresh && old.S.length === p.S.length) { if (!run.board.pour0) run.board.pour0 = { S: p.S, K: p.K, P: p.P }; run.board.pour = { ...p, S: old.S.slice(), K: old.K.slice(), P: old.P.slice() }; }
    else if (run.fresh && p && run.board.pour0) run.board.pour = { ...p, ...run.board.pour0 }; run.fresh = false; }
  run.board.water = null; run.board.loose = cover ? makeLoose(run.board, cover) : null; run.board.water = pool ? makeWater(run.board, pool) : null; { const icy = lv.floor === 'ice'; for (const h of run.board.holes) { h.lid = 0; h.cracked = false; } run.board.ice = icy ? makeIce(run.board) : null; run.board.polish = cover || icy ? null : makePolish(run.board); } run.board.wax = run.board.waxed.length ? makeWax(run.board) : null; run.board.marks = makeMarks(); run.board.rims = makeRims(run.board); run.board.caps = cover && cover.mat === 'snow' ? makeCaps(run.board) : null; run.board.spray = makeSpray(run.board); // every run starts on freshly poured ground and unrubbed wood (the page may hand the wood's polish on from the last try)
  run.ball = makeBall(run.board); run.n = 0; if (run.board.loose) run.ball.p.y = run.board.heightAt(run.ball.p.x, run.ball.p.z, run.ball) + run.ball.r; run.state = 'ready'; run.t = 0; run.acc = 0; run.tilt.ax = 0; run.tilt.az = 0; run.up = { x: 0, y: 1, z: 0 }; run.events.length = 0; }
export function start(run) { if (run.state === 'ready') run.state = 'play'; }

// dt: real seconds since the last call. tx, tz: wanted tilt in radians (+x rolls the ball right, +z toward the bottom).
// Will the ball get out of this hole? Asked once, when it has swung a tenth of a turn round the lip: a copy of the ball is
// rolled on for half a second with the hand's tilt held as it is now. Nothing on the board changes (a ball step only reads it).
// Yes only when it swings at least a sixth of a turn in all, never drops, and ends clear of the hole.
// A changed tilt can still prove the guess wrong: then a ball that drops was slowed, or one that got out was not.
function escapes(run, hole, sum, a0, tx, tz) { const b0 = run.ball; if (b0.tube || hole.link) return false;
  const b = { ...b0 }; for (const k in b) { const v = b[k]; if (k !== 'hole' && k !== 'tube' && v && typeof v === 'object') b[k] = Array.isArray(v) ? v.slice() : ArrayBuffer.isView(v) ? v.slice() : { ...v }; }
  const c = (v) => Math.max(-TILT_MAX, Math.min(TILT_MAX, v || 0)), ease = 1 - Math.exp(-STEP / TILT_LAG), pull = run.board.pull, gv = { x: 0, y: 0, z: 0 }, ev = []; let ax = run.tilt.ax, az = run.tilt.az; /* the box goes on easing toward the hand's tilt, as in tick() */
  const wear = !run.noWear, P = run.board.polish, keptE = wear ? run.board.holes.map((h) => h.edge.slice()) : null, keptP = wear && P ? P.save() : null; /* the ball wears the edge and the lane as it goes, and at a lip that is enough to change the outcome (Mac on 1643: 2 of 300 slowed balls dropped): the copy wears them too, then the wood is put back */
  const lf = run.life ? (run.board.loose ? run.life : structuredClone(run.life)) : null, fake = lf && !run.board.loose ? { ball: b, board: run.board, state: 'play', t: run.t, n: run.n } : null;
  let a = a0, off = 0, res = true; for (let n = 0; n < 120 && res; n++) { ev.length = 0; ax += (c(tx) - ax) * ease; az += (c(tz) - az) * ease; { const sx = Math.sin(ax), sz = Math.sin(az), cy = Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz)); gv.x = G * sx * pull; gv.y = -G * cy; gv.z = G * sz * pull; } stepBall(b, run.board, gv, STEP, ev); let on = false;
    if (lf) { if (fake) lifeStep(lf, fake, ev, 0, STEP, 0); else dentRoll(lf, b, STEP); } /* a dented ball hitches as it rolls and bounces off line when it meets a wall on a flat: enough to decide a lip (Mac on 1643). On bare and wet wood the copy lives the ball's whole life on a copy of it, dice included; on loose ground (which the look-ahead cannot pour) only the hitch */
    if (wear) { for (const e of ev) if (e.kind === 'rim') run.board.rims.wear(e.hole, e.sector, e.speed); if (P && b.contact && !b.hole && b.v.x * b.v.x + b.v.z * b.v.z > 400) P.rub(b.p.x, b.p.z); }
    for (const e of ev) { if (e.kind === 'fell') res = false; if (e.kind === 'rim' && e.hole === hole) { let d = e.sector - a; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; sum += d; a = e.sector; on = true; } }
    off = on ? 0 : off + 1; }
  if (wear) { run.board.holes.forEach((h, i) => h.edge.set(keptE[i])); if (keptP) P.load(keptP); }
  return res && off > 14 && !b.hole && Math.hypot(b.p.x - hole.x, b.p.z - hole.z) > hole.r && b.p.y > b.r * 0.9 && Math.abs(sum) > 1.05; } // the whole half second is rolled: a ball that gets out and is knocked back in by a wall, or into the next hole, did not escape

// Returns the events of this call (hits, landings, falls) for sound, wear and the picture.
export function advance(run, dt, tx, tz) {
  run.events.length = 0;
  // slow motion at a hole's lip (robert Dec 30: the roll round the lip 'realistically'; it is in the physics but over in a tenth of a second;
  // Dec 31: 'slow only when ball escape the hole but not that much'): when a ball swinging round one hole's edge is going to get out
  // (escapes(), above), time runs at .4 until it leaves the edge, at most .3 s of game time. A ball that drops is never slowed.
  // The clock is game time, so a slowed moment costs the player nothing. Off with run.noSlow = true.
  const L = run.lip || (run.lip = { hole: null, a: 0, sum: 0, t: -1, on: 0, k: 1, used: 0 });
  if (run.t < L.t || run.t < (L.on0 || 0)) { L.on = 0; L.cool = 0; L.k = 1; L.t = -1; L.on0 = 0; L.sum = 0; L.hole = null; L.seen = 0; } /* the clock went back (a restart by any road): nothing of the old try's slow motion is left */
  if (L.on > 0 && (run.t - L.t > 0.06 || run.t - L.on0 > 0.3 || run.state !== 'play')) { L.on = 0; L.cool = 1; L.off = run.t; } if (run.state !== 'play') { L.on = 0; L.k = 1; } /* a fall or a finish ends it at once (Mac on 1843: the factor stayed low through the fall scene) */ if (L.cool) { if (run.t - L.t < 0.06) L.off = run.t; else if (run.t - L.off > 0.6) L.cool = 0; } /* once only: after a slowed moment it cannot fire again until the ball has been off every lip for 0.6 s (Mac on 1831: a ball riding a lip kept re-firing it) */
  const B = run.ball, fly = run.state === 'play' && ((B.tube && B.tube.ph === 'rise') || (B.air && B.p.y > B.r + 1)); /* a throw out of a portal: over in a tenth of a second at this size, so it plays at a third of the speed (the clock is game time: fair) */
  L.k += ((L.on > 0 && !run.noSlow ? 0.4 /* robert Dec 31: 'slow only when ball escape the hole but not that much' (was 0.2, on every swing round a lip) */ : fly && !run.noSlow ? 0.33 : 1) - L.k) * Math.min(1, (Number.isFinite(dt) ? dt : 0) * 30); run.timeK = L.k;
  run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)) * L.k;
  const ev = run.events; let i0 = 0;
  while (run.acc >= STEP) { run.acc -= STEP; tick(run, tx, tz);
    for (; i0 < ev.length; i0++) { const e = ev[i0]; if (e.kind === 'rim') { if (L.hole !== e.hole || run.t - L.t > 0.05) { L.hole = e.hole; L.sum = 0; L.a = e.sector; L.seen = 0; } let d = e.sector - L.a; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; L.sum += d; L.a = e.sector; L.t = run.t; if (!L.on && Math.abs(L.sum) > 0.6 && !L.cool && !L.seen) { L.seen = 1; /* asked once per visit to a lip */ if (!run.noSlow && escapes(run, e.hole, L.sum, L.a, tx, tz)) { L.on = 1; L.on0 = run.t; } } } } }
  return run.events;
}

export function tick(run, tx, tz) {
  const c = (a) => Math.max(-TILT_MAX, Math.min(TILT_MAX, a || 0)), a = 1 - Math.exp(-STEP / TILT_LAG), t = run.tilt;
  t.ax += (c(tx) - t.ax) * a; t.az += (c(tz) - t.az) * a;
  const sx = Math.sin(t.ax), sz = Math.sin(t.az), cy = Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz));
  run.up.x = -sx; run.up.y = cy; run.up.z = -sz;
  if (run.state !== 'play' && run.state !== 'won' && run.state !== 'lost') return;
  const n0 = run.events.length;
  const pull = run.board.pull; /* core/board.js: ball.r / 5.6 unless the level says otherwise. */ /* a smaller ball is pulled more gently by the same tilt, in step with its size, so a small ball on a small maze asks the same of the hand as the standard ball on a standard one (robert Dec 27: yes to gentler) */
  const gv = { x: G * sx * pull, y: -G * cy, z: G * sz * pull };
  if (!stepTube(run.ball, run.board, STEP, run.events)) stepBall(run.ball, run.board, gv, STEP, run.events);
  for (const o of run.others || []) { if (!stepTube(o, run.board, STEP, run.events)) stepBall(o, run.board, gv, STEP, o.events || (o.events = [])); o.events.length = 0; collideBalls(run.ball, o, run.events); } /* other balls on the board (a later level's dark iron balls): the same physics, the same tubes; they meet the player's ball on the board or in the air */
  for (let n = n0; n < run.events.length; n++) { const e = run.events[n]; if (e.kind === 'fell' && e.hole.link) { e.kind = 'portal'; enterPortal(run.ball, e.hole, run.events); } } /* a portal is not a loss: the tube takes the ball (rules/portal.js) */
  const A = run.board.water; if (A && run.n % 4 === 3) { A.step(4 * STEP, sx / cy, sz / cy, run.ball, run.t); } // water flows at 60 a second
  const L = run.board.loose; if (L && L.hole) { for (const [n, what] of L.holeNews()) run.events.push({ kind: what === 'full' ? 'holeFull' : 'holeOpen', hole: run.board.holes[n] }); } /* sand filled a hole, or the finish was dug out */ if (L) { if (run.ball.contact && !run.ball.hole) { L.lump = run.life ? lumpFn(run.life, run.ball) : null; L.press(run.ball); } if (run.n % 4 === 0) L.step(4 * STEP, sx / cy, sz / cy); } // the layer is pressed every step and slides at 60 a second
  for (let n = n0; n < run.events.length; n++) { const e = run.events[n]; if (e.kind === 'lurch' && run.board.spray && run.board.spray.pop) run.board.spray.pop(run.ball); if (e.kind === 'rim' && !run.noWear) run.board.rims.wear(e.hole, e.sector, e.speed); /* run.noWear: a run that must leave the board as it found it (a pilot, a ghost) */ /* leaning on a hole's edge rounds it there */ if (e.kind !== 'hit' || e.soft) continue; /* a bag takes the knock: no bruise in any wood, nothing shaken or thrown off */ if (e.speed > 110 && !run.noWear) run.board.marks.add(e.x, Math.min(run.board.wallH - 1, e.y), e.z, Math.min(1, (e.speed - 110) / 450)); if (run.board.caps) run.board.caps.hit(e.x, e.z, e.speed, e.nx, e.nz); { const lost = run.board.spray.hit(e, run.ball, run.life); if (run.life) run.life.coat[1] *= 1 - lost; } } /* a knock throws off what the ball carries; a muddy ball leaves some of its mud on the wall */ // a hard knock bruises the wall and shakes the snow off it
  if (run.n % 4 === 2) { const Y = run.board.spray; Y.spray(run.ball, run.life, 4 * STEP); if (run.board.caps) Y.caps(run.board.caps, 4 * STEP); Y.step(4 * STEP, run.ball); } // what the ball throws up (mud, water, sand, snow) flies and lands at 60 a second
  if (run.board.caps && run.n % 4 === 1) run.board.caps.step(4 * STEP, sx, sz, run.ball, L, run.life); // snow on the walls lets go, slides and drops at 60 a second
  if (run.board.ice && run.state === 'play') run.board.ice.step(run.ball, STEP, run.events); // the ball's weight on the thin ice over the holes, and the line it cuts
  { const P = run.board.polish, b = run.ball; if (P && !run.noWear && b.contact && !b.hole && run.state === 'play' && b.v.x * b.v.x + b.v.z * b.v.z > 400) P.rub(b.p.x, b.p.z); } // rolling rubs the bare wood smooth
  if (run.life) lifeStep(run.life, run, run.events, n0, STEP, L && run.ball.contact && !run.ball.hole ? L.vol : 0); // what marks the ball and what sticks to it; the page owns the ball's life (run.life), a run only adds to it
  { const X = run.board.wax, b = run.ball; if (X) X.step(b, STEP, () => toLocal(b.q, 0, -1, 0)); } // wax goes onto the ball and comes off on the wood
  run.n++;
  if (run.state !== 'play') return; // after the fall the ball keeps dropping for the picture, nothing else counts
  run.t += STEP;
  for (let i = n0; i < run.events.length; i++) if (run.events[i].kind === 'fell') run.state = run.events[i].hole.end ? 'won' : 'lost';
}
