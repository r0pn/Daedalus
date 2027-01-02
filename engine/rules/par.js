// Par (robert Jan 1: playing it slow must not unlock everything). Time never ends a try. A board left under its par joins time attack;
// nothing shows it while you play (robert Jan 2), the time is told at the exit. The clock starts when the ball first rolls: looking the board over is free.
export const ROLLS = 8; // mm a second: from here the ball counts as rolling
export const makeClock = () => ({ t0: -1 });
export function clockStep(C, run) { if (run.t < C.t0) C.t0 = -1; if (C.t0 < 0 && run.state === 'play' && Math.hypot(run.ball.v.x, run.ball.v.z) > ROLLS) C.t0 = run.t; }
export const rolled = (C, run) => (C.t0 < 0 ? 0 : run.t - C.t0);
export const under = (C, run, par) => !par || rolled(C, run) <= par;
