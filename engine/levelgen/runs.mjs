// The four runs as the generator sees them (run rules: https://claude.ai/artifact/LKhtqNK8P4dZegNLZmSKCm). Runs 1 to 3 are
// top-down boards grown by grow.mjs; run 4 is rally tracks (rallygen.mjs). Bare: wood only, weather goes on later.
//   node levelgen/runs.mjs make --run 1 --act 2      grow one act (acts are independent: run them side by side)
//   node levelgen/runs.mjs crowd --run 1 --part 0/4  the player crowd on every board of a run (medals, shares), in parts
//   node levelgen/runs.mjs join                      out/run-N.js, out/runs-info.js (for the page), out/runs-report.json
import fs from 'fs';
import { gridFor, blank, prove, addTurn, addHole, fill, toLevel, bends } from './grow.mjs';
import { crowd, medals, difficulty, shareUnder } from './crowd.mjs';
import { checkLevel } from '../levels/check.js';

const lin = (a, b) => (L) => a + (b - a) * (L - 1) / 22, geo = (a, b) => (L) => a * Math.pow(b / a, (L - 1) / 22);
// seq: what each level adds (index = level; T a turn, H a hole). kinds: the family of each level's hole. carry: a fresh act board
// starts with the holes the run has shown so far (run 1, 2) or with none (run 3: each ground starts over).
export const RUNS = {
  1: { key: 'r1', name: 'Wood', acts: [1, 6, 12, 18], balls: [6, 6, 6, 6], ratio: 2.5, holeK: 0.625, time: lin(1, 7), first: (L) => 0.97 - 0.45 * (L - 1) / 22, centre: true, carry: true, wallShare: [1, 1, 1, 0.8],
    seq: ' .TTHTHTHTHTHTHTHTHHTHTH', kinds: { 4: 'over', 6: 'inside', 8: 'lane', 10: 'gate', 12: 'over', 14: 'side', 16: 'finish', 18: 'any', 19: 'gate', 21: 'any', 23: 'lane' } },
  2: { key: 'r2', name: 'Smaller ball', acts: [1, 6, 12, 18], balls: [6, 4.4, 3.1, 2.2], ratio: 2.4, holeK: 0.5625, time: geo(3, 33), many: true, first: (L) => 0.92 - 0.5 * (L - 1) / 22, carry: true, wallShare: [1, 1, 1, 1],
    seq: ' .THTHTHTHTHTHTHTHTHTHTH', kinds: {} },
  3: { key: 'r3', name: 'Weather (bare wood for now)', acts: [1, 6, 11, 16, 21], balls: [5, 5, 5, 5, 5], ratio: 2.8, holeK: 0.5625, time: lin(2.5, 9), first: (L) => 0.9 - 0.3 * (L - 1) / 22 - 0.04 * ((L - 1) % 5), carry: false, wallShare: [1, 1, 1, 1, 1], grounds: ['Mud', 'Sand', 'Ice', 'Snow', 'Mixed'],
    seq: ' .THTH.TTTT.THTH.THTH.TH', kinds: {} }, // sand boards count a filled hole as a turn: the sand act adds turns only
};
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, dir = (r) => new URL(`./out/run-${r}/`, import.meta.url), f2 = (x) => +x.toFixed(2), log = (...a) => console.error(...a);
const actOf = (R, L) => { let a = 0; for (let i = 0; i < R.acts.length; i++) if (L >= R.acts[i]) a = i; return a; };
const passOf = (L) => 0.9 - 0.35 * (L - 1) / 22; // the share of the quick crowd that must finish within three tries falls as the run goes on

function makeAct(r, a) { const R = RUNS[r], L0 = R.acts[a], L1 = (R.acts[a + 1] || 24) - 1, G = gridFor(R.balls[a], R.ratio, R.holeK), seed = +arg('seed', r * 100 + a * 7 + 1), t0 = Date.now();
  fs.mkdirSync(dir(r), { recursive: true }); const S = blank(G, seed, { centre: R.centre && L0 === 1 }); S.A = prove(S, false); if (!S.A) throw new Error('empty box not proven');
  const save = (L, what) => { const name = R.grounds ? `${R.grounds[a]} ${L - L0 + 1}` : `${R.name} ${L}`, level = toLevel(S, `${R.key}-${String(L).padStart(2, '0')}`, name), bad = checkLevel(level); if (bad.length) throw new Error(level.id + ': ' + bad.join('; '));
    const info = { run: r, level: L, act: a + 1, adds: what, target: f2(R.time(L)), author: f2(S.A.t), vTop: Math.round(S.A.vTop), bends: bends(S.A), walls: level.walls.length, holes: level.holes.length, ball: G.ball, grid: G.nx + 'x' + G.nz, lane: f2(Math.min(G.wx, G.wz)), seed, wantFirst: f2(R.first(L)), log: S.log.slice(-3) };
    fs.writeFileSync(new URL(`level-${L}.json`, dir(r)), JSON.stringify({ level, info })); log(`run ${r} L${L} ${what}: author ${info.author}s (aim ${info.target}) walls ${info.walls} holes ${info.holes} bends ${info.bends} top ${info.vTop} mm/s  [${((Date.now() - t0) / 1000).toFixed(0)}s]`); };
  for (let L = L0; L <= L1; L++) { const want = R.seq[L], tgt = R.time(L); let what = 'nothing';
    const f1 = R.first(L); // the share of players who should finish this level on their first try: the difficulty the generator steers to
    if (L === L0) { if (!(r === 1 && L === 1)) { fill(S, tgt * R.wallShare[a]); what = 'fresh board'; } // a fresh board, walled up to this level's time
      if (R.carry) { let n = 0; for (let q = 2; q <= L; q++) if (R.seq[q] === 'H') n++; for (let k = 0; k < n; k++) addHole(S, k === n - 1 && R.kinds[L] ? R.kinds[L] : 'any', 1 - (1 - f1) * (k + 1) / n, { pass: passOf(L) }); } }
    else if (want === 'T' && R.many && S.A.t < tgt * 0.85) { const w0 = S.turns; fill(S, tgt * R.wallShare[a]); if (S.turns > w0) what = S.turns - w0 > 1 ? (S.turns - w0) + ' turns' : 'turn'; else if (addHole(S, 'any', f1, { pass: passOf(L) })) what = 'hole (no turn fitted)'; } // run 2's time climbs faster than one wall a level can follow (3 to 33 s): a turn level adds as many walls as the time asks
    else if (want === 'T') { if (addTurn(S, tgt * R.wallShare[a], { want: f1 })) what = 'turn'; else if (addHole(S, 'any', f1, { pass: passOf(L) })) what = 'hole (no turn fitted)'; }
    else if (want === 'H') { if (addHole(S, R.kinds[L] || 'any', f1, { pass: passOf(L) })) what = 'hole'; else if (addTurn(S, tgt * R.wallShare[a], { want: f1 })) what = 'turn (no hole fitted)'; }
    save(L, what); } }

function crowdPart(r, part) { const [k, n] = part.split('/').map(Number);
  for (let L = 1; L <= 23; L++) { if ((L - 1) % n !== k) continue; const f = new URL(`level-${L}.json`, dir(r)); if (!fs.existsSync(f)) continue; const J = JSON.parse(fs.readFileSync(f)), t0 = Date.now();
    const C = crowd(J.level, { n: +arg('n', 100), tries: 10, maxT: J.info.author * 5 + 10, seed: r * 100 + L }); if (!C) { log('no line', r, L); continue; }
    const M = medals(C, J.info.author); J.level.medals = M; const fin = C.best.filter(Number.isFinite);
    J.info.crowd = { n: C.n, tries: C.tries, finish1: C.finish1, finish3: C.finish3, finishAll: C.finishAll, pct: C.pct, touchFree: C.touchFree, difficulty: difficulty(C), under: { author: shareUnder(C, M.author), gold: shareUnder(C, M.gold), silver: shareUnder(C, M.silver), bronze: shareUnder(C, M.bronze) }, curve: [1, 2, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((p) => [p, Number.isFinite(C.best[Math.floor(p / 100 * C.n)]) ? f2(C.best[Math.floor(p / 100 * C.n)]) : null]), slowest: fin.length ? f2(fin[fin.length - 1]) : null };
    fs.writeFileSync(f, JSON.stringify(J)); log(`run ${r} L${L}: first try ${Math.round(C.finish1 * 100)}% in ten ${Math.round(C.finishAll * 100)}% gold ${M.gold} silver ${M.silver} bronze ${M.bronze} author ${M.author} difficulty ${J.info.crowd.difficulty} [${((Date.now() - t0) / 1000).toFixed(0)}s]`); } }

function join() { const report = {}, page = {};
  for (const r of Object.keys(RUNS)) { const levels = [], infos = []; for (let L = 1; L <= 23; L++) { const f = new URL(`level-${L}.json`, dir(r)); if (!fs.existsSync(f)) { log(`run ${r} level ${L} missing`); continue; } const J = JSON.parse(fs.readFileSync(f)); levels.push(J.level); infos.push(J.info); }
    fs.writeFileSync(new URL(`./out/run-${r}.js`, import.meta.url), `// Made by levelgen/runs.mjs (grow.mjs + crowd.mjs). Do not edit by hand.\nexport const GEN = ${JSON.stringify(levels)};\n`); report[r] = { name: RUNS[r].name, levels: infos };
    page[r] = { name: RUNS[r].name, levels: infos.map((i) => ({ adds: i.adds, target: i.target, author: i.author, vTop: i.vTop, ball: i.ball, crowd: i.crowd && { finish1: i.crowd.finish1, finishAll: i.crowd.finishAll, difficulty: i.crowd.difficulty, curve: i.crowd.curve } })) }; }
  fs.writeFileSync(new URL('./out/runs-report.json', import.meta.url), JSON.stringify(report, null, 1)); fs.writeFileSync(new URL('./out/runs-info.js', import.meta.url), `// Made by levelgen/runs.mjs join. Do not edit by hand.\nexport const INFO = ${JSON.stringify(page)};\n`); log('joined'); }

const cmd = process.argv[2];
if (cmd === 'make') makeAct(+arg('run', 1), +arg('act', 1) - 1); else if (cmd === 'crowd') crowdPart(+arg('run', 1), arg('part', '0/1')); else if (cmd === 'join') join();
