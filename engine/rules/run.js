// One run of one board: the state the game, the bots and the level generator all step. No drawing, no browser.
// Time moves in fixed steps, so the same inputs always give the same run on every machine.
import { G } from '../core/materials.js';
import { makeBoard } from '../core/board.js';
import { makeBall, stepBall } from '../core/ball.js';
import { makeLoose } from '../matter/loose.js';
import { makeWater } from '../matter/water.js';
import { WEATHER } from '../matter/weather.js';

export const STEP = 1 / 240;                      // seconds per physics step
export const TILT_MAX = 5 * Math.PI / 180;        // the most a player, a knob or a bot can tilt the board
const TILT_LAG = 0.052;                           // the board follows the hand with this lag, seconds (the frozen game's 0.06 s less the half frame it ran ahead at 60 fps)

export function makeRun(level, aspect) {
  const board = makeBoard(level, aspect);
  const run = { board, ball: null, state: 'ready', t: 0, acc: 0, tilt: { ax: 0, az: 0 }, up: { x: 0, y: 1, z: 0 }, events: [] };
  reset(run); return run;
}
export function reset(run) { const lv = run.board.level, cover = lv.cover, wx = WEATHER[lv.weather], pool = lv.water || (wx && wx.rain ? { depth: 0.22, rain: wx.rain } : null); /* rain lays a film and keeps feeding it */ run.board.water = null; run.board.loose = cover ? makeLoose(run.board, cover) : null; run.board.water = pool ? makeWater(run.board, pool) : null; if (run.board.loose && pool && pool.rain) run.board.loose.rain = 1; /* rain soaks the layer: it darkens, and the wet sand stops blowing */ // every run starts on freshly poured ground
  run.ball = makeBall(run.board); run.n = 0; if (run.board.loose) run.ball.p.y = run.board.heightAt(run.ball.p.x, run.ball.p.z, run.ball) + run.ball.r; run.state = 'ready'; run.t = 0; run.acc = 0; run.tilt.ax = 0; run.tilt.az = 0; run.up = { x: 0, y: 1, z: 0 }; run.events.length = 0; }
export function start(run) { if (run.state === 'ready') run.state = 'play'; }

// dt: real seconds since the last call. tx, tz: wanted tilt in radians (+x rolls the ball right, +z toward the bottom).
// Returns the events of this call (hits, landings, falls) for sound, wear and the picture.
export function advance(run, dt, tx, tz) {
  run.events.length = 0;
  run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05));
  while (run.acc >= STEP) { run.acc -= STEP; tick(run, tx, tz); }
  return run.events;
}

export function tick(run, tx, tz) {
  const c = (a) => Math.max(-TILT_MAX, Math.min(TILT_MAX, a || 0)), a = 1 - Math.exp(-STEP / TILT_LAG), t = run.tilt;
  t.ax += (c(tx) - t.ax) * a; t.az += (c(tz) - t.az) * a;
  const sx = Math.sin(t.ax), sz = Math.sin(t.az), cy = Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz));
  run.up.x = -sx; run.up.y = cy; run.up.z = -sz;
  if (run.state !== 'play' && run.state !== 'won' && run.state !== 'lost') return;
  const n0 = run.events.length;
  stepBall(run.ball, run.board, { x: G * sx, y: -G * cy, z: G * sz }, STEP, run.events);
  const A = run.board.water; if (A && run.n % 4 === 3) { if (run.board.loose && run.n % 96 === 95) A.rebed(); A.step(4 * STEP, sx / cy, sz / cy, run.ball); } // water flows at 60 a second
  const L = run.board.loose; if (L) { if (run.ball.contact && !run.ball.hole) L.press(run.ball); if (run.n % 4 === 0) L.step(4 * STEP, sx / cy, sz / cy); } // the layer is pressed every step and slides at 60 a second
  run.n++;
  if (run.state !== 'play') return; // after the fall the ball keeps dropping for the picture, nothing else counts
  run.t += STEP;
  for (let i = n0; i < run.events.length; i++) if (run.events[i].kind === 'fell') run.state = run.events[i].hole.end ? 'won' : 'lost';
}
