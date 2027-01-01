// The four runs as the generator sees them (run rules: https://claude.ai/artifact/LKhtqNK8P4dZegNLZmSKCm). Runs 1 to 3 are
// top-down boards grown by grow.mjs; run 1 and run 3 are hand-composed sets (big18.mjs, run3.mjs on hand.mjs), run 2 from level 10 is composed (composer.mjs), run 4 is the gravity run (gravgen.mjs).
//   node levelgen/runs.mjs make --run 1 --act 2      grow one act (acts are independent: run them side by side)
//   node levelgen/runs.mjs crowd --run 1 --part 0/4  the player crowd on every board of a run (medals, shares), in parts
//   node levelgen/runs.mjs weather --run R --part k/n   put the run's weather on its dry boards, re-proven by the bot
//   node levelgen/runs.mjs join                      out/run-N.js, out/runs-info.js (for the page), out/runs-report.json
import fs from 'fs';
import { addHoles, gridFor, blank, prove, addTurn, addHole, fill, toLevel, bends } from './grow.mjs';
import { crowd, medals, difficulty, shareUnder } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';
import { author } from './flow.mjs';

const lin = (a, b) => (L) => a + (b - a) * (L - 1) / 22, geo = (a, b) => (L) => a * Math.pow(b / a, (L - 1) / 22);
// seq: what each level adds (index = level; T a turn, H a hole). kinds: the family of each level's hole. carry: a fresh act board
// starts with the holes the run has shown so far (run 1, 2) or with none (run 3: each ground starts over).
export const RUNS = {
  1: { key: 'r1', name: 'Wood', damage: 'light', guide: (L) => L <= 3 ? 'line' : L >= 21 && 'none', /* 21 to 23: the painted hole numbers sat under the header and the ball (Mac check, Dec 30) */ acts: [1, 6, 12, 18], balls: [13, 13, 13, 13], ratio: 1.5, wall: 2, holeK: 0.53, carryN: [0, 0, 1, 1], freshWalls: [0, 2, 2, 2], time: lin(0.8, 3), first: (L) => 0.97 - 0.45 * (L - 1) / 22, centre: true, carry: true, wallShare: [1, 1, 1, 1],
    seq: ' .TTHTHTHTHTHTHTHTHHTHTH', kinds: {} }, // robert Dec 29: a big ball (13 to 17 mm) so the shrink in run 2 surprises; tight is fine. The box holds about 8 things, so each act starts light and builds up again
  2: { key: 'r2', name: 'Smaller', /* robert Dec 30: one theme per run. Run 2 only shrinks the ball; its boards, bags and guides come from run2.mjs */ acts: [1, 4, 7, 10, 13, 16, 19, 22], balls: [13, 10.5, 8.6, 6.9, 5.6, 4.6, 3.7, 3], ratio: [1.5, 1.7, 1.9, 2.1, 2.3, 2.5, 2.75, 3], wall: [2, 0, 0, 0, 0, 0, 0, 0], holeK: 0.53, multiply: true, pass: 0.25, carryN: [0, 1, 3, 5, 8, 13, 21, 34], holesPer: [1, 1, 1, 2, 2, 3, 5, 8], time: geo(1, 20), many: true, first: (L) => 0.92 - 0.5 * (L - 1) / 22, carry: true, wallShare: [1, 1, 1, 1, 1, 0.9, 0.85, 0.8],
    seq: ' .THTHTHTHTHTHTHTHTHTHTH', kinds: {} }, // robert Dec 29: starts on run 1's ball, then scale and lane width change as it goes: every three levels a smaller ball on wider lanes
  3: { key: 'r3', name: 'Rain', /* robert Dec 30: one theme per run. Run 3 is the rain run, drawn by rain.mjs; the old ground boards (mud, sand, snow, ice) wait in out/run-ground for their own runs */ acts: [1, 6, 11, 16, 21], balls: [9, 7, 5, 6, 5], ratio: [2.2, 2.2, 2.6, 2.4, 2.6], holeK: 0.53, time: lin(1.2, 7), first: (L) => 0.9 - 0.3 * (L - 1) / 22 - 0.04 * ((L - 1) % 5), carry: false, wallShare: [0.7, 0.6, 0.75, 0.7, 0.85], grounds: ['Mud', 'Sand', 'Ice', 'Snow', 'Mixed'],
    seq: ' .THTH.TTTT.THTH.THTH.TH', kinds: {} }, // sand boards count a filled hole as a turn: the sand act adds turns only
  5: { key: 'r5', name: 'Mud', leaveOut: [8, 9, 14, 20, 21, 22] }, /* 8, 9, 14 cut by the studio Jan 1 (they repeat 17, 3 and 11 without a new lie); still drawn in mud.mjs */ /* the studio's mud run, drawn by mud.mjs (Jan 1 2027). 20 to 22 wait on the engine: crust, ruts that stay between tries */
  ground: { key: 'r3', name: 'Ground feel test', leaveOut: [11, 12, 13, 14, 15, 21] }, /* the mud, sand and snow boards of run3.mjs (ice left out: robert Dec 29). Joined to out/run-ground.js: the game's stand-in run 3 until the rain run is final; never shown on the runs page */
};
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, dir = (r) => new URL(`./out/run-${r}/`, import.meta.url), f2 = (x) => +x.toFixed(2), log = (...a) => console.error(...a);
const actOf = (R, L) => { let a = 0; for (let i = 0; i < R.acts.length; i++) if (L >= R.acts[i]) a = i; return a; };
const passOf = (L) => 0.9 - 0.35 * (L - 1) / 22; // the share of the quick crowd that must finish within three tries falls as the run goes on

function makeAct(r, a) { const R = RUNS[r], L0 = R.acts[a], L1 = (R.acts[a + 1] || 24) - 1, G = gridFor(R.balls[a], Array.isArray(R.ratio) ? R.ratio[a] : R.ratio, R.holeK, 0.8, (Array.isArray(R.wall) ? R.wall[a] : R.wall) || 0), seed = +arg('seed', r * 100 + a * 7 + 1), t0 = Date.now();
  fs.mkdirSync(dir(r), { recursive: true }); const S = blank(G, seed, { centre: R.centre && L0 === 1 }); S.A = prove(S, false); if (!S.A) throw new Error('empty box not proven');
  const save = (L, what) => { const name = R.grounds ? `${R.grounds[a]} ${L - L0 + 1}` : `${R.name} ${L}`, level = toLevel(S, `${R.key}-${String(L).padStart(2, '0')}`, name), bad = checkLevel(level); if (bad.length) throw new Error(level.id + ': ' + bad.join('; '));
    const info = { run: r, level: L, act: a + 1, adds: what, target: f2(R.time(L)), author: f2(S.A.t), vTop: Math.round(S.A.vTop), bends: bends(S.A), walls: level.walls.length, holes: level.holes.length, ball: G.ball, grid: G.nx + 'x' + G.nz, lane: f2(Math.min(G.wx, G.wz)), seed, wantFirst: f2(R.first(L)), log: S.log.slice(-3) };
    fs.writeFileSync(new URL(`level-${L}.json`, dir(r)), JSON.stringify({ level, info })); log(`run ${r} L${L} ${what}: author ${info.author}s (aim ${info.target}) walls ${info.walls} holes ${info.holes} bends ${info.bends} top ${info.vTop} mm/s  [${((Date.now() - t0) / 1000).toFixed(0)}s]`); };
  for (let L = L0; L <= L1; L++) { const want = R.seq[L], tgt = R.time(L); let what = 'nothing';
    const f1 = R.first(L); // the share of players who should finish this level on their first try: the difficulty the generator steers to
    if (L === L0) { if (!(R.centre && L === 1)) { fill(S, tgt * R.wallShare[a], R.freshWalls ? { max: R.freshWalls[a] } : {}); what = 'fresh board'; } // a fresh board, walled up to this level's time
      if (R.carry) { let n = 0; for (let q = 2; q <= L; q++) if (R.seq[q] === 'H') n++; n = R.carryN ? R.carryN[a] : Math.round(n * (R.carryShare || 1)); /* a big ball's box holds few things: its fresh boards carry a set, small number of holes and each act builds up again */ if (R.multiply) addHoles(S, n, { pass: R.pass, f1min: f1 - 0.3 }); else for (let k = 0; k < n; k++) addHole(S, k === n - 1 && R.kinds[L] ? R.kinds[L] : 'any', 1 - (1 - f1) * (k + 1) / n, { pass: passOf(L) }); } }
    else if (want === 'T' && R.many && S.A.t < tgt * 0.85) { const w0 = S.turns; fill(S, tgt * R.wallShare[a]); if (S.turns > w0) what = S.turns - w0 > 1 ? (S.turns - w0) + ' turns' : 'turn'; else if (addHole(S, 'any', f1, { pass: passOf(L) })) what = 'hole (no turn fitted)'; } // run 2's time climbs faster than one wall a level can follow (3 to 33 s): a turn level adds as many walls as the time asks
    else if (want === 'T') { if (addTurn(S, tgt * R.wallShare[a], { want: f1 })) what = 'turn'; else if (addHole(S, 'any', f1, { pass: passOf(L) })) what = 'hole (no turn fitted)'; }
    else if (want === 'H' && R.multiply) { const n = addHoles(S, R.holesPer[a], { pass: R.pass, f1min: f1 - 0.3 }); if (n) what = n > 1 ? n + ' holes' : 'hole'; else if (addTurn(S, tgt * R.wallShare[a], { want: f1 })) what = 'turn (no hole fitted)'; }
    else if (want === 'H') { if (addHole(S, R.kinds[L] || 'any', f1, { pass: passOf(L) })) { what = 'hole'; for (let k = 1; k < (R.holesPer ? R.holesPer[a] : 1); k++) if (addHole(S, 'any', f1, { pass: passOf(L) })) what = (k + 1) + ' holes'; } else if (addTurn(S, tgt * R.wallShare[a], { want: f1 })) what = 'turn (no hole fitted)'; }
    save(L, what); } }

function crowdPart(r, part) { const [k, n] = part.split('/').map(Number);
  for (let L = +arg('from', 1); L <= 23; L++) { if ((L - 1) % n !== k) continue; const f = new URL(`level-${L}.json`, dir(r)); if (!fs.existsSync(f)) continue; const J = JSON.parse(fs.readFileSync(f)), t0 = Date.now();
    const C = crowd(J.level, { n: +arg('n', 100), tries: 10, maxT: J.info.author * 5 + 10, seed: r * 100 + L }); if (!C) { log('no line', r, L); continue; }
    const M = medals(C, J.info.author); J.level.medals = M; const fin = C.best.filter(Number.isFinite);
    J.info.crowd = { n: C.n, tries: C.tries, finish1: C.finish1, finish3: C.finish3, finishAll: C.finishAll, pct: C.pct, touchFree: C.touchFree, difficulty: difficulty(C), under: { author: shareUnder(C, M.author), gold: shareUnder(C, M.gold), silver: shareUnder(C, M.silver), bronze: shareUnder(C, M.bronze) }, curve: [1, 2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((p) => [p, Number.isFinite(C.best[Math.floor(p / 100 * C.n)]) ? f2(C.best[Math.floor(p / 100 * C.n)]) : null]), slowest: fin.length ? f2(fin[fin.length - 1]) : null };
    fs.writeFileSync(f, JSON.stringify(J)); log(`run ${r} L${L}: first try ${Math.round(C.finish1 * 100)}% in ten ${Math.round(C.finishAll * 100)}% gold ${M.gold} silver ${M.silver} bronze ${M.bronze} author ${M.author} difficulty ${J.info.crowd.difficulty} [${((Date.now() - t0) / 1000).toFixed(0)}s]`); } }

function join() { const report = {}, page = {}, shown = arg('runs', '') ? arg('runs', '').split(',') : Object.keys(RUNS).filter((r) => +r > 0); /* --runs 1: the page shows only these runs (a preview of one run) */
  for (const r of Object.keys(RUNS)) { const levels = [], infos = []; for (let L = 1; L <= 23; L++) { const f = new URL(`level-${L}.json`, dir(r)); if ((RUNS[r].leaveOut || []).includes(L)) continue; /* boards kept in source but not in this build */ if (!fs.existsSync(f)) { log(`run ${r} level ${L} missing`); continue; } const J = JSON.parse(fs.readFileSync(f)), R = RUNS[r]; if (R.damage) J.level.damage = R.damage; if (R.bags && R.bags[L]) J.level.bags = R.bags[L]; if (R.guide && R.guide(L)) J.level.guide = R.guide(L); /* a run's damage, a level's impact bags and painted guide come from the spec */
      const bad = checkLevel(J.level); if (bad.length) throw new Error(`run ${r} level ${L}: ${bad.join('; ')}`); levels.push(J.level); infos.push(J.info); }
    fs.writeFileSync(new URL(`./out/run-${r}.js`, import.meta.url), `// Made by levelgen/runs.mjs (grow.mjs + crowd.mjs). Do not edit by hand.\nexport const GEN = ${JSON.stringify(levels)};\n`); report[r] = { name: RUNS[r].name, levels: infos };
    if (shown.includes(r)) page[r] = { name: RUNS[r].name, levels: infos.map((i) => ({ adds: i.adds, target: i.target, author: i.author, vTop: i.vTop, ball: i.ball, crowd: i.crowd && { finish1: i.crowd.finish1, finishAll: i.crowd.finishAll, difficulty: i.crowd.difficulty, curve: i.crowd.curve } })) }; }
  fs.writeFileSync(new URL('./out/runs-report.json', import.meta.url), JSON.stringify(report, null, 1)); fs.writeFileSync(new URL('./out/runs-info.js', import.meta.url), `// Made by levelgen/runs.mjs join. Do not edit by hand.\nexport const INFO = ${JSON.stringify(page)};\n`); log('joined'); }

// A run's weather (spec.weather) put on boards that were made dry: the bot must run each one clean again under that weather;
// its new line and time are stored and the medals move by the same ratio (robert Dec 29: 'rain in run 2 in the first build').
function weatherPart(r, part) { const [k, n] = part.split('/').map(Number), wx = RUNS[r].weather, f2b = (x) => +x.toFixed(2);
  for (let L = 1; L <= 23; L++) { if ((L - 1) % n !== k) continue; const f = new URL(`level-${L}.json`, dir(r)); if (!fs.existsSync(f)) continue; const J = JSON.parse(fs.readFileSync(f)); if (J.level.weather === wx) { log(`run ${r} L${L}: already ${wx}`); continue; }
    const level = { ...J.level, weather: wx }, t0 = Date.now(), A = author(level, { pull: level.ball.r / 5.6, maxT: J.info.author * 3 + 15 }); if (!A.g) { log(`run ${r} L${L}: NO CLEAN RUN under ${wx}, left dry`); continue; }
    const q = A.t / J.info.author, g = A.g, st = Math.max(1, Math.round(g.p.length / 300)); level.line = []; for (let i = 0; i < g.p.length; i += st) level.line.push([f2b(g.p[i][0]), f2b(g.p[i][1]), Math.round(A.pr.v[i])]);
    if (level.medals) for (const m of Object.keys(level.medals)) level.medals[m] = f2b(level.medals[m] * q); J.info.dry = J.info.author; J.info.author = J.info.target = f2b(A.t); J.info.vTop = Math.round(A.vTop); J.level = level;
    fs.writeFileSync(f, JSON.stringify(J)); log(`run ${r} L${L}: ${wx} bot ${f2b(A.t)} s (dry ${J.info.dry}) [${((Date.now() - t0) / 1000).toFixed(0)}s]`); } }

const cmd = process.argv[2]; if (cmd === 'weather') weatherPart(+arg('run', 2), arg('part', '0/1'));
if (cmd === 'make') makeAct(+arg('run', 1), +arg('act', 1) - 1); else if (cmd === 'crowd') crowdPart(+arg('run', 1), arg('part', '0/1')); else if (cmd === 'join') join();
