// Par (robert Jan 1: playing it slow must not unlock everything). Time never ends a try. A board left under its par joins time attack;
// past par the day goes, and at twice par it is night. The clock starts when the ball first rolls: looking the board over is free.
export const ROLLS = 8; // mm a second: from here the ball counts as rolling
export const makeClock = () => ({ t0: -1 });
export function clockStep(C, run) { if (run.t < C.t0) C.t0 = -1; if (C.t0 < 0 && run.state === 'play' && Math.hypot(run.ball.v.x, run.ball.v.z) > ROLLS) C.t0 = run.t; }
export const rolled = (C, run) => (C.t0 < 0 ? 0 : run.t - C.t0);
export const late = (C, run, par) => (par ? Math.max(0, Math.min(1, rolled(C, run) / par - 1)) : 0); // 0 in time, 1 at twice par
export const under = (C, run, par) => !par || rolled(C, run) <= par;
