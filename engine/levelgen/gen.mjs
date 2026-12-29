// The level generator: brief -> road -> line -> dress -> prove -> score and keep. Writes only into out/.
//   node levelgen/gen.mjs [--seeds 300] [--levels 8] [--keep 6] [--name set-a]
// Output: out/<name>.json (the boards, levels/check.js format) and out/<name>.js (export const GEN = [...]), out/<name>-report.json
import fs from 'fs';
import { makeRoad, spanRoad, levelFrom, lastCell, GRID11 } from './road.mjs';
import { author, cleanPace, drive, profile, geom } from './flow.mjs';
import { checkLevel } from '../levels/check.js';
import { botRun } from '../rules/bot.js';
import { mat } from '../core/materials.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SEEDS = +arg('seeds', 300), NL = +arg('levels', 8), KEEP = +arg('keep', 6), NAME = arg('name', 'set-a'), G = GRID11, out = new URL('./out/', import.meta.url);
const log = (...a) => console.error(...a), f2 = (x) => +x.toFixed(2);

// 1. many roads, scored on shape alone (cheap): room for run-off pockets, a long straight, both turn rhythms, board use
function shape(road) { const p = road.path, tA = road.tAt, dirs = []; for (let i = 1; i < p.length; i++) dirs.push([p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]]);
  const rot = tA.map((ci) => { const a = dirs[ci - 1], b = dirs[ci]; return Math.sign(a[0] * b[1] - a[1] * b[0]); }); let hair = 0, chic = 0, longS = 0;
  for (let k = 1; k < rot.length; k++) if (tA[k] - tA[k - 1] === 1) { if (rot[k] === rot[k - 1]) hair++; else chic++; }
  let run = 1; for (let i = 1; i < dirs.length; i++) { if (dirs[i][0] === dirs[i - 1][0] && dirs[i][1] === dirs[i - 1][1]) run++; else { if (run >= 3) longS++; run = 1; } } if (run >= 3) longS++;
  const L = levelFrom(road, NL); const pockets = L.info.marks.filter((m) => m.kind === 'pocket').length;
  return { pockets, hair, chic, longS, cover: L.info.cover, score: 2 * pockets + 1.5 * Math.min(longS, 2) + Math.min(hair, 2) + Math.min(chic, 2) + 3 * L.info.cover - Math.max(0, hair - 3) }; }
const roads = [];
for (let s = 1; s <= SEEDS; s++) { const r = makeRoad(s, G, NL); if (r.turns < NL) continue; const e = lastCell(r, NL); r.path = r.path.slice(0, e + 1); r.tAt = r.tAt.slice(0, NL); r.turns = NL; r.shape = shape(r); roads.push(r); }
roads.sort((a, b) => b.shape.score - a.shape.score); log(`${roads.length} roads with ${NL} turns from ${SEEDS} seeds; best shapes:`, roads.slice(0, KEEP).map((r) => r.seed + ':' + r.shape.score.toFixed(1)).join(' '));

// 2. the best shapes are dressed and proven level by level; a road is thrown out when any of its levels has no clean run
function banger(level, au) { let b = null; for (const grip of [1.4, 2, 3]) { const r = drive(level, au.g, profile(au.g, { grip, vEnd: 250, roll: mat(level.floor).roll })); if (r.out === 'won' && r.touches > 0 && (!b || r.t < b.t)) b = r; } return b; }
function build(road) { const lv = levelFrom(road, NL), pocketTurns = new Set(lv.info.marks.map((m) => m.turn)), corner = [];
  // corner holes on older turns with no pocket, kept only while the hardest board still has a clean run that loses under 15%
  let base = author(lv.level); if (base.out !== 'won') return null;
  for (let k = 1; k < NL; k++) { if (pocketTurns.has(k)) continue; const tr = levelFrom(road, NL, { cornerHoles: corner.concat([k]) }), au = author(tr.level); if (au.out === 'won' && au.t < base.t * 1.15) { corner.push(k); } }
  const levels = [];
  for (let N = 1; N <= NL; N++) { const { level, info } = levelFrom(road, N, { cornerHoles: corner }), au = author(level); if (au.out !== 'won') { log(`  seed ${road.seed}: level ${N} has no clean run, road thrown out`); return null; }
    levels.push({ level, info, au, bang: banger(level, au) }); }
  const speed = levels.reduce((a, l) => a + l.au.g.len / l.au.t, 0) / NL, pays = levels.filter((l) => l.bang && l.bang.t < l.au.t * 0.97).length, holes = levels[NL - 1].level.holes.length;
  return { road, levels, corner, speed, pays, holes, score: road.shape.score + speed / 40 + holes - 0.5 * pays }; }
let best = null; const tried = [], GROW = process.argv.includes('--grow'); // --grow: the first way, one road that grows a turn per level (early boards use a corner of the box)
// Default: every level gets its own road with N turns that crosses the whole box, the free cells filled with side branches, and a
// hole budget that grows with the level (level 1: none; dead-end holes up to N - 1; run-off pockets on all but the newest turn).
if (!GROW) { const levels = []; let pays = 0;
  for (let N = 1; N <= NL; N++) { let pick = null;
    for (const dress of [{ deadMax: N - 1, pockets: N > 1 }, { deadMax: N - 1, pockets: false }, { deadMax: Math.floor(N / 3), pockets: false }]) { if (pick) break; // the full hole budget first; fewer holes only when no road can be driven clean with it
    for (let s = 1; s <= KEEP; s++) { const road = spanRoad(s * 1000 + N, G, N); if (!road) continue; const { level, info } = levelFrom(road, N, dress), au = author(level); if (au.out !== 'won') continue;
      const bang = banger(level, au), wp = bang && bang.t < au.t * 0.97 ? 1 : 0, score = road.score + 0.25 * level.holes.length + au.g.len / au.t / 60 - 0.5 * wp; if (!pick || score > pick.score) pick = { level, info, au, bang, score, seed: road.seed, wp }; } }
    if (!pick) { log(`level ${N}: no road with a clean run`); process.exit(1); } pick.level.id = `${NAME}-${N}`; pick.level.name = 'Road ' + N; levels.push(pick); pays += pick.wp; tried.push({ level: N, seed: pick.seed, score: f2(pick.score) }); log(`  level ${N}: seed ${pick.seed}, score ${pick.score.toFixed(2)}, line ${Math.round(pick.au.g.len)} mm`); }
  best = { road: { seed: 0, shape: 'span' }, levels, pays }; }
else for (const road of roads.slice(0, KEEP)) { const t0 = Date.now(), b = build(road); if (!b) { tried.push({ seed: road.seed, out: 'thrown' }); continue; }
  tried.push({ seed: road.seed, score: f2(b.score), speed: f2(b.speed), holes: b.holes, wallPays: b.pays }); log(`  seed ${road.seed}: score ${b.score.toFixed(2)}, mean ${b.speed.toFixed(0)} mm/s, ${b.holes} holes, wall pays on ${b.pays} of ${NL}, ${Date.now() - t0} ms`);
  if (!best || b.score > best.score) best = b; }
if (!best) { log('no road survived'); process.exit(1); }

// 3. the kept road: medals from the simulated hands, splits, the line, the engine's own checks
const boards = [], report = [];
for (const { level, info, au, bang } of best.levels) { const ex = cleanPace(level, 'expert'), rg = cleanPace(level, 'regular', { finish: 'any' }), any = cleanPace(level, 'casual', { finish: 'any' }); // gold needs a clean run; silver and bronze only a finish
  const author_t = Math.ceil(Math.min(au.t, ex ? ex.t : 99) * 100) / 100, gold = Math.max(author_t * 1.06, ex ? ex.t : author_t * 1.3), silver = Math.max(gold * 1.2, rg ? rg.t : gold * 1.5), bronze = Math.max(silver * 1.3, any ? any.t * 1.15 : silver * 1.6);
  level.medals = { gold: f2(gold), silver: f2(silver), bronze: f2(bronze), author: author_t };
  level.line = au.g.p.map((p, i) => [+p[0].toFixed(1), +p[1].toFixed(1), Math.round(au.pr.v[i])]);
  level.splits = info.afterTurn.map(([x, z]) => { let bi = 0, bd = 1e9; au.g.p.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; bi = i; } }); return Math.round(au.g.s[bi]); });
  const bad = checkLevel(level), eb = botRun(level);
  report.push({ id: level.id, turns: level.turns, holes: level.holes.length, dress: info.marks.map((m) => m.kind + ' at turn ' + m.turn), lineMm: Math.round(au.g.len), author: author_t, meanSpeed: Math.round(au.g.len / au.t), topSpeed: Math.round(au.vTop), closestWall: f2(au.minW), closestRim: au.minH > 1e8 ? null : f2(au.minH),
    medals: level.medals, expertClean: ex && f2(ex.t), regularFinish: rg && f2(rg.t), casualFinish: any && f2(any.t), wallLeaner: bang ? { t: f2(bang.t), touches: bang.touches } : null, formatCheck: bad.length ? bad : 'ok', engineBot: eb });
  boards.push(level); log(`${level.id}: author ${author_t} s, gold ${level.medals.gold}, silver ${level.medals.silver}, bronze ${level.medals.bronze}, holes ${level.holes.length}, format ${bad.length ? bad.join('; ') : 'ok'}, wall-leaner ${bang ? bang.t.toFixed(2) + ' s' : 'none finished'}`); }
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(new URL(NAME + '.json', out), JSON.stringify(boards));
fs.writeFileSync(new URL(NAME + '.js', out), `// GENERATED by levelgen/gen.mjs (seed ${best.road.seed}, ${NL} levels). Do not edit by hand: change the generator and run it again.\nexport const GEN = [\n  ${boards.map((b) => JSON.stringify(b)).join(',\n  ')}\n];\n`);
fs.writeFileSync(new URL(NAME + '-report.json', out), JSON.stringify({ made: new Date().toISOString(), seeds: SEEDS, kept: best.road.seed, tried, shape: best.road.shape, levels: report }, null, 1));
log('kept seed', best.road.seed, '->', NAME);
