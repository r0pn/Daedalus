// The fairness check for act boards, run without a screen: node act/prove.mjs [board id]
// Law (designers, Dec 27): a perfect line always survives; every act has a tell and a way out.
//   aware  the bot drives the line through every act's worst case (plugs open, gates up, your lane shut). It must finish,
//          from the start and from 1 mm off it in four directions.
//   naive  the bot drives the line of the board as it starts, as if the maze never acts. If it still wins, the act does
//          not bite: worth knowing, it is not a failure.
// Learn boards are played three tries in a row, so the maze has a line to learn from.
import { ACT_BOARDS } from './boards.js';
import { boardLevel, makeActs } from './acts.js';
import { checkActs } from './check.js';
import { checkLevel } from '../levels/check.js';
import { makeRun, reset, start, STEP } from '../rules/run.js';
import { makeBot } from '../rules/bot.js';
import { tickActs } from './step.js';

export function play(L, opt = {}) {
  const run = makeRun(boardLevel(L), opt.aspect), mem = opt.mem || {}, acts = makeActs(run, L.acts || [], mem);
  const tries = [];
  for (let n = 0; n < (opt.tries || 1); n++) {
    if (n) { acts.endTry(); acts.reset(); reset(run); }
    const plan = opt.naive ? acts.naive() : acts.worst(), sp = opt.speed || 70; let bot = makeBot(plan, { speed: sp });
    if (!bot) { tries.push({ state: 'no road' }); continue; }
    if (opt.offset) { run.ball.p.x += opt.offset[0]; run.ball.p.z += opt.offset[1]; }
    start(run); let hits = 0, kn = 0, ev = [], sized = false; const seen = [];
    while (run.state === 'play' && run.t < (opt.limit || 25)) { run.events.length = 0; ev.length = 0; const [tx, tz] = bot.tilt(run.ball); tickActs(run, acts, tx, tz, ev);
      if (sized && !run.size) { const p = opt.naive ? acts.naive() : acts.worst(); bot = makeBot({ ...p, start: { x: run.ball.p.x, z: run.ball.p.z } }, { speed: sp * run.ball.r / acts.R0 }) || bot; } sized = !!run.size; /* a resized ball gets a line for its new size, at a pace in step with it */
      for (const e of run.events) if (e.kind === 'hit' && e.speed > 25) hits++; for (const e of ev) { if (e.kind === 'knock') kn++; if (e.kind === 'act' || e.kind === 'size') seen.push(e.act.kind + '@' + run.t.toFixed(1)); } }
    tries.push({ state: run.state === 'play' ? 'timeout' : run.state, t: +run.t.toFixed(2), hits, knocks: kn, acts: seen.join(' '), r: +run.ball.r.toFixed(2), shut: acts.list.filter((a) => a.kind === 'learn').map((a) => a.shut).join('') });
  }
  return tries;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const only = process.argv[2]; let bad = 0;
  for (const L of ACT_BOARDS) { if (only && L.id !== only) continue;
    const fmt = [...checkLevel(boardLevel(L)), ...checkActs(L)]; if (fmt.length) { bad++; console.log(L.id, 'FORMAT', fmt.join('; ')); continue; }
    const learn = (L.acts || []).some((a) => a.kind === 'learn'), tries = learn ? 3 : 1;
    const aware = play(L, { tries }), offs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map((o) => play(L, { tries, offset: o }));
    const naive = play(L, { tries, naive: true }), fast = play(L, { tries, speed: 160 });
    const won = (ts) => ts.every((t) => t.state === 'won'), spread = offs.filter(won).length, fair = won(aware) && spread === 4;
    if (!fair) bad++;
    const fmtT = (ts) => ts.map((t) => `${t.state} ${t.t ?? ''}s${t.hits ? ' hits ' + t.hits : ''}${t.acts ? ' [' + t.acts + ']' : ''}${t.shut !== '' && t.shut !== undefined ? ' shut ' + t.shut : ''}${t.r !== 5.6 && t.r ? ' r ' + t.r : ''}`).join(' | ');
    console.log(`${fair ? 'fair' : 'UNFAIR'}  ${L.id}\n    aware  ${fmtT(aware)}  spread ${spread}/4\n    racing ${fmtT(fast)}\n    naive  ${fmtT(naive)}`);
  }
  process.exitCode = bad ? 1 : 0;
}
