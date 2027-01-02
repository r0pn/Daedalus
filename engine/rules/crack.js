// The ball's life in a descent (robert Jan 1: 'three fall cracks the ball and you have to restart from zero'; yes to the rule at 8:24 PM).
// Counted in quarters of a crack: a wrong hole is one crack, a hard knock on a wall (one that dents, rules/life.js) a quarter, at most one a try.
// The third crack splits the ball. A repair closes one crack; dents stay. No drawing and no sound: the picture and the bell read `q`.
import { dents } from './life.js';
export const SPLIT = 12, WHOLE = 4;
export const makeCracks = () => ({ q: 0, knocked: false, falls: 0, knocks: 0 });
export const newTry = (C) => { C.knocked = false; };
// events: what the run reported. Returns the quarters added (0, 1, 4 or 5).
export function crackStep(C, run, events) { const q0 = C.q;
  for (const e of events) { if (e.kind === 'hit' && !e.soft && !C.knocked && dents(run.board, run.ball.r, e.speed)) { C.knocked = true; C.knocks++; C.q++; } else if (e.kind === 'fell' && !e.hole.end) { C.falls++; C.q += WHOLE; } }
  C.q = Math.min(SPLIT, C.q); return C.q - q0; }
export const split = (C) => C.q >= SPLIT;
export function mend(C) { const was = C.q; C.q = Math.max(0, C.q - WHOLE); return was - C.q; }
