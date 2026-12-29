// Run 4: 23 rally tracks for the road lab (engine/road), as turtle specs for road/track.js buildRoad. Curved walls only.
// Each track is drawn bend by bend, never coming within a lane of itself, and its length is tuned until the lab's own
// author bot (the drifting bot that touches no wall) runs it in the aimed time. Then a crowd of imperfect drivers says
// what share of players beat the medal times. The rally's rules (road/rally.js RALLY) are read, never changed.
//   node levelgen/rallygen.mjs make [--from 1 --to 23]   -> out/run-4/track-N.json
//   node levelgen/rallygen.mjs join                      -> out/run-4.js (RALLY_GEN, RALLY_INFO)
import fs from 'fs';
import { buildRoad } from '../road/track.js'; // the flat rally of Dec 29: a DRAFT, run 4 is being redesigned as a gravity run (per-segment drop to come) import { makeRallyRun, rallyTick, makeRallyBot, RALLY } from '../road/rally.js';
import { zOf } from './crowd.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, dir = new URL('./out/run-4/', import.meta.url), f2 = (x) => +x.toFixed(2), log = (...a) => console.error(...a);
const rng = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, WIDTH = 150, GAP = 2 * WIDTH + 60; // two lanes never closer than this, centre to centre
export const aim = (k) => 20 * Math.pow(90 / 20, (k - 1) / 22); // seconds for the author bot: 20 s on track 1 to 90 s on track 23

// the centre line of a spec, a point every 25 mm (the same turtle as road/track.js)
function trace(spec) { const P = []; let x = 0, z = 0, th = 0; P.push([x, z]);
  for (const c of spec) { if (c[0] === 's') { const n = Math.ceil(c[1] / 25); for (let i = 1; i <= n; i++) { x += Math.sin(th) * c[1] / n; z -= Math.cos(th) * c[1] / n; P.push([x, z]); } }
    else if (c[0] === 't') { const a = c[1] * Math.PI / 180, len = Math.abs(a) * c[2], n = Math.ceil(len / 25), d = a / n; for (let i = 0; i < n; i++) { th += d / 2; x += Math.sin(th) * len / n; z -= Math.cos(th) * len / n; th += d / 2; P.push([x, z]); } } }
  return P; }
const lenOf = (spec) => spec.reduce((s, c) => s + (c[0] === 's' ? c[1] : c[0] === 't' ? Math.abs(c[1]) * Math.PI / 180 * c[2] : 0), 0);
function clear(P, from) { for (let j = Math.max(0, from); j < P.length; j += 2) for (let i = 0; i < j - 40; i += 2) { if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < GAP) return false; } return true; } // points 40 apart are 1 m of road apart
const boxOf = (P) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } return (x1 - x0 + 600) * (z1 - z0 + 600); };

// One track. hard 0..1: more bends that need a drift (radius 400 to 800 mm), bigger angles, shorter straights, esses back to back.
export function drawTrack(k, seed, length) { const hard = (k - 1) / 22, rnd = rng((seed * 2654435761 + k * 977) >>> 0), head = [['sec', 'rally'], ['sq', false], ['w', WIDTH], ['sectors', 3], ['s', 1500]]; let spec = head.slice(), tries = 0, bends = 0, drifts = 0;
  const pieces = () => { const drift = rnd() < 0.1 + 0.5 * hard, r = Math.round((drift ? 400 + 400 * rnd() : 950 + 750 * rnd()) / 10) * 10, big = rnd() < 0.2 + 0.5 * hard, ang = (big ? [120, 150, 180] : [40, 60, 90])[(rnd() * 3) | 0], st = Math.round((500 + (1400 - 700 * hard) * rnd()) / 50) * 50, ess = rnd() < 0.15 + 0.25 * hard && ang <= 90; return { drift, r, ang, st, ess }; };
  while (lenOf(spec) < length && tries < 4000) { tries++; const q = pieces(), base = trace(spec).length; let best = null;
    for (const sg of [1, -1]) { const add = q.ess ? [['t', sg * q.ang, q.r], ['t', -sg * q.ang, q.r], ['s', q.st]] : [['t', sg * q.ang, q.r], ['s', q.st]], P = trace(spec.concat(add, [['s', 700]])); // room for one more straight after it, so the next piece has somewhere to go
      if (!clear(P, base - 4)) continue; const sc = boxOf(P) * (0.85 + 0.3 * rnd()); if (!best || sc < best.sc) best = { add, sc }; }
    if (!best) { if (tries % 12 === 0 && spec.length > head.length + 2) { spec = spec.slice(0, -2); } continue; } // boxed in: take the last piece back
    spec = spec.concat(best.add); }
  spec.push(['s', 1500]); for (const c of spec) if (c[0] === 't') { bends++; if (c[2] <= 800) drifts++; }
  return { spec, bends, drifts, length: Math.round(lenOf(spec)) }; }

function botRun(road, o = {}, drive) { const run = makeRallyRun(road), bot = makeRallyBot(road, o); let n = 0; while (run.state !== 'won' && n++ < 240 * 400) { run.events.length = 0; let [st, b] = bot.input(run); if (drive) [st, b] = drive(run, st, b); rallyTick(run, st, b); run.fx.length = 0; } return { won: run.state === 'won', t: run.t, hits: run.hits, top: run.top, dashes: run.dashes }; }
// A person at the rally: the bot's steering with a hand's error and delay, a late or early launch, and (below average) no drifting.
function driver(z, seed) { const rnd = rng((seed * 2654435761) >>> 0), ga = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(6.2832 * rnd()), cl = Math.max(-2.5, Math.min(2.5, z)), err = 0.3 * Math.pow(0.5, cl), lag = Math.round(240 * 0.06 * Math.pow(0.7, cl)), comfort = RALLY.vmax * (0.72 + 0.12 * cl), q = []; let e = 0, hold = 0;
  return { opt: cl < -0.4 ? { drift: false } : {}, drive(run, st, b) { if (run.state === 'grid') { if (!b && hold === 0) hold = Math.round(240 * Math.max(0, 0.12 + 0.2 * Math.pow(0.6, cl) * Math.abs(ga()))); if (!b && hold > 1) { hold--; return [0, true]; } return [0, b]; } // lets go a little after green
      e = e * 0.995 + err * 0.1 * ga(); let lift = false; if (cl < 1.5 && run.v > comfort && !run.drift && !b) { b = true; lift = true; } // all but the best lift off above the speed they are at ease with (a guess: the median player cruises at about 72% of top speed)
      q.push([lift ? Math.max(-RALLY.driftIn * 0.9, Math.min(RALLY.driftIn * 0.9, st + e)) : st + e, b]); const o = q.length > lag ? q.shift() : [0, false]; return [Math.max(-1, Math.min(1, o[0])), o[1]]; } }; }
export function rallyCrowd(road, n = 60, seed = 1) { const ts = []; for (let i = 0; i < n; i++) { const z = zOf((i + 0.5) / n); let best = Infinity; for (let k = 0; k < 5; k++) { const d = driver(z + 0.15 * k, seed * 1000 + i * 7 + k), r = botRun(road, d.opt, d.drive); if (r.won) best = Math.min(best, r.t); } ts.push(best); } return ts.sort((a, b) => a - b); } // five tries each, a little better each time

function make(k) { const t0 = Date.now(), tgt = aim(k); let length = tgt * 1330, T = null, road = null, tr = null, seed = +arg('seed', 1);
  for (let it = 0; it < 6; it++) { tr = drawTrack(k, seed, length); road = buildRoad(tr.spec, 8); T = botRun(road, {}); if (!T.won || T.hits > 0) { seed += 17; continue; } const e = T.t / tgt; if (Math.abs(e - 1) < 0.05) break; length /= e; }
  const others = { noDrift: f2(botRun(road, { drift: false }).t), wiggle: f2(botRun(road, { wiggle: true }).t), wall: f2(botRun(road, { wall: 1 }).t) };
  const C = rallyCrowd(road, +arg('n', 60), k), under = (t) => C.filter((x) => x <= t).length / C.length, M = { author: f2(T.t), gold: f2(T.t * 1.08), silver: f2(T.t * 1.2), bronze: f2(T.t * 1.4) };
  const info = { level: k, target: f2(tgt), author: f2(T.t), top: Math.round(T.top), length: tr.length, bends: tr.bends, driftBends: tr.drifts, grid: road.nx + 'x' + road.nz, seed, others, medals: M, under: { gold: under(M.gold), silver: under(M.silver), bronze: under(M.bronze) }, curve: [1, 5, 10, 25, 50, 75, 90].map((p) => [p, f2(C[Math.floor(p / 100 * C.length)])]) };
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(new URL(`track-${k}.json`, dir), JSON.stringify({ spec: tr.spec, info, line: trace(tr.spec).filter((_, i) => i % 4 === 0).map((p) => [Math.round(p[0]), Math.round(p[1])]) }));
  log(`track ${k}: ${tr.length} mm, ${tr.bends} bends (${tr.drifts} drift), bot ${info.author}s (aim ${info.target}), no drift ${others.noDrift}, wall rider ${others.wall}; players under gold ${Math.round(info.under.gold * 100)}% silver ${Math.round(info.under.silver * 100)}% bronze ${Math.round(info.under.bronze * 100)}%  grid ${info.grid} [${((Date.now() - t0) / 1000).toFixed(0)}s]`); }
function join() { const G = {}, I = {}; for (let k = 1; k <= 23; k++) { const f = new URL(`track-${k}.json`, dir); if (!fs.existsSync(f)) { log('missing', k); continue; } const J = JSON.parse(fs.readFileSync(f)); G['g' + k] = J.spec; I['g' + k] = J.info; }
  fs.writeFileSync(new URL('./out/run-4.js', import.meta.url), `// Made by levelgen/rallygen.mjs. Do not edit by hand.\nexport const RALLY_GEN = ${JSON.stringify(G)};\nexport const RALLY_INFO = ${JSON.stringify(I)};\n`); log('joined', Object.keys(G).length); }
const cmd = process.argv[2]; if (cmd === 'make') { for (let k = +arg('from', 1); k <= +arg('to', 23); k++) make(k); } else if (cmd === 'join') join();
