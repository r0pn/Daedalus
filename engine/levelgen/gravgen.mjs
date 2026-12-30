// Run 4, the gravity run: 23 downhill tracks composed from named pieces and tuned on the road thread's bots
// (road/gravity/api.js: author leans to the inside = the medal reference; nobody touches nothing = a novice; brakes only brakes).
// A track is kept only if it never passes too close to itself, the author rides it without leaving the track, a braking player
// finishes, the novice leaves the track no more often than the level allows, and a ball nobody steers is clearly slower than the author
// (5% up to level 5, 10% after): the medals lie between those two times. Among the kept ones the liveliest wins (fun score).
//   node levelgen/gravgen.mjs [--from a --to b] [--tries n]   -> out/run-4/track-N.json, out/run-4.js, out/run-4-report.json
import fs from 'fs';
import { report, buildTrack } from '../road/gravity/api.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, f2 = (x) => +x.toFixed(2), lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { let s = (seed * 2654435761 >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

const TOP = 5500; /* mm/s: the fastest the clean rider may go, until robert has tried a late track by hand (he has judged up to about 4.8 m/s) */
// What level L asks: d = difficulty 0..1; time = the author's ride in seconds; offs = how often the novice may leave the track.
export const ask = (L) => { const d = (L - 1) / 22; return { L, d, time: lerp(11, 32, d), offs: L <= 5 ? 0 : L <= 12 ? 1 : L <= 19 ? 2 : 3, rMin: lerp(1500, 800, d), dive: lerp(40, 60, d) }; };

// The pieces. Each returns a list of segments; side = +1 right, -1 left; q = the level's ask; r = dice.
const P = {
  dive: (q, r) => [['s', lerp(900, 1500, r()), q.dive + 8 * (r() - 0.5)], ['s', 500, 8]], /* a steep straight, then a run-out */
  sweeper: (q, r, side) => [['t', side * lerp(80, 190, r()), lerp(q.rMin, q.rMin + 500, r()), lerp(8, 12, r())], ['s', lerp(400, 700, r()), 12]], /* one long bend: the wall ride */
  esses: (q, r, side) => { const R = lerp(q.rMin, q.rMin + 300, r()), a = lerp(60, 130, r()); return [['t', side * a, R, 9], ['s', 400, 12], ['t', -side * a * 1.1, R, 9], ['s', 400, 12], ['t', side * a * 0.6, R, 9]]; }, /* left, right, left: the lean has to change sides */
  humps: (q, r) => [['s', 800, 34], ['s', 500, -10], ['s', 600, 30], ['s', 600, -4]], /* two crests: the ball goes light */
  spiral: (q, r, side) => [['t', side * lerp(300, 400, r()), lerp(1100, 1300, r()), lerp(9, 10.5, r())], ['s', 500, 12]], /* more than once round, down */
  rise: (q, r) => [['s', lerp(1100, 1500, r()), q.dive], ['s', lerp(700, 1000, r()), -12], ['s', 500, 4]], /* the big drop and a rise that takes some speed back */
  ripples: (q, r, side) => { const R = lerp(1500, 1800, r()), a = lerp(20, 30, r()), n = r() < 0.5 ? 3 : 4, out = []; for (let i = 0; i < n; i++) out.push(['t', (i % 2 ? -1 : 1) * side * a, R, 11]); return out; }, /* shallow alternating bends: the leaner straight-lines them, the unsteered ball swings kerb to kerb */
  kink: (q, r, side) => [['t', side * 55, 1800, 12], ['t', -side * 55, 1800, 12]], /* a flick both ways at speed */
};
const ORDER = ['sweeper', 'ripples', 'esses', 'humps', 'spiral', 'rise', 'kink', 'dive'];

// One candidate: a calm start, pieces until the track is long enough, gates at the thirds, a last dive and a flat run to the line.
function compose(q, seed) { const r = rng(seed), spec = [['s', 1300, 10], ...P.dive(q, r)], used = []; let len = 2700, side = r() < 0.5 ? 1 : -1, turned = 0, dressed = 0; const want = q.time * lerp(2600, 3000, q.d), kinds = ORDER.slice(0, q.L <= 3 ? 4 : q.L <= 8 ? 6 : 8);
  while (len < want - 2600) { let k = kinds[Math.floor(r() * kinds.length)]; if (k === used[used.length - 1] || (k === 'spiral' && used.includes('spiral'))) continue;
    if (Math.abs(turned) > 150) side = -Math.sign(turned); else if (r() < 0.6) side = -side; /* keep the track from curling onto itself */
    const seg = P[k](q, r, side), bend = k === 'sweeper' || k === 'spiral', open = k === 'humps' || k === 'rise' || k === 'dive'; let dress = null; /* robert Dec 29: the half pipe taller in some sections, flat boards on the sides in others */
    if (q.L >= 4 && bend && r() < lerp(0.35, 0.7, q.d)) dress = side > 0 ? ['tall', q.L >= 6 && r() < 0.4 ? 'flat' : null] : [q.L >= 6 && r() < 0.4 ? 'flat' : null, 'tall']; /* tall on the outside of a long bend (it holds more speed), sometimes a flat board inside */
    else if (q.L >= 6 && open && r() < lerp(0.25, 0.6, q.d)) dress = ['flat', 'flat']; /* nothing to lean on over the crests and the drops */
    if (dress) { spec.push(['sides', ...dress]); dressed++; }
    for (const s of seg) { spec.push(s); if (s[0] === 't') { if (q.L <= 5 && !turned) s[2] = Math.max(s[2], 1500); /* a first-timer meets the first bend at full speed before trusting the lean: keep it wide */ turned += s[1]; len += Math.abs(s[1]) * Math.PI / 180 * s[2]; } else len += s[1]; } if (dress) spec.push(['sides', null, null]); used.push(k); }
  spec.push(['s', 1200, q.dive], ['s', 600, 0], ['s', 900, 2]); const out = [], third = (len + 2700) / 3; let run = 0, cut = 1; /* gates near the thirds, between pieces */
  for (const s of spec) { out.push(s); if (s[0] === 'sides') continue; run += s[0] === 't' ? Math.abs(s[1]) * Math.PI / 180 * s[2] : s[1]; if (cut < 3 && run > third * cut && s[0] === 's') { out.push(['gate']); cut++; } }
  return { spec: out, used, dressed }; }

// Lively = the speed moves (slowest sector pace against the top), the ball rides walls for a fair share, goes light once or twice, and the pieces vary.
function fun(R, used) { const A = R.author, mean = R.length / A.time, range = Math.min(1, (A.top / mean - 1) / 0.8), wall = A.wall / A.time, wallS = 1 - Math.min(1, Math.abs(wall - 0.35) / 0.35), air = Math.min(1, A.air / 0.6), kinds = Math.min(1, new Set(used).size / 5);
  return f2(10 * (0.3 * range + 0.25 * wallS + 0.2 * air + 0.25 * kinds)); }

// No simulated hands for this mode yet, so the medals come from the two bots: the clean rider (author, a hidden medal) and the ball nobody steers.
// Gold is at least 0.6 s off the bot so a good second try earns it, but on levels 1 to 5, where the unsteered ball stays on, it stays 0.15 s under that ball's time: gold always needs a lean.
export const medalsOf = (L, a, nobody) => ({ author: f2(a), gold: f2(L <= 5 ? Math.min(a + 0.6, nobody - 0.15) : a + Math.max(0.6, 0.5 * (nobody - a))), silver: f2(a + Math.max(1.2, 0.9 * (nobody - a))), bronze: f2(Math.max(a + 2, nobody * 1.25)) });
export function make(L, tries = 60) { const q = ask(L); let best = null, seen = 0;
  for (let i = 0; i < tries; i++) { const c = compose(q, L * 1000 + i), R = report(c.spec); if (R.selfCross || !R.author.finished || R.author.offs || !R.brakes.finished || !R.nobody.finished || R.nobody.offs > q.offs || R.author.top > TOP || R.nobody.time < R.author.time * (q.L <= 5 ? 1.05 : 1.1) || Math.abs(R.author.time / q.time - 1) > 0.15) continue; seen++;
    const f = fun(R, c.used) - 4 * Math.abs(R.author.time / q.time - 1) + 20 * Math.min(0.2, R.nobody.time / R.author.time - 1); /* the more the lean saves, the better */ if (!best || f > best.f) best = { f, c, R, seed: L * 1000 + i }; }
  if (!best) return null; const { c, R } = best, a = R.author.time;
  return { id: 'r4-' + String(L).padStart(2, '0'), name: 'Descent ' + L, spec: c.spec, medals: medalsOf(L, a, R.nobody.time),
    info: { level: L, seed: best.seed, pieces: c.used, sides: c.dressed, kept: seen, fun: fun(R, c.used), length: Math.round(R.length), drop: Math.round(R.drop), top: Math.round(R.author.top), air: f2(R.author.air), wall: f2(R.author.wall), novice: { time: f2(R.nobody.time), offs: R.nobody.offs }, braking: { time: f2(R.brakes.time), offs: R.brakes.offs }, wallLine: { time: f2(R.outside.time), offs: R.outside.offs } } }; }

if (process.argv[1].endsWith('gravgen.mjs')) { const dir = new URL('./out/run-4/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
  for (let L = +arg('from', 1); L <= +arg('to', 23); L++) { const t0 = Date.now(), T = make(L, +arg('tries', 60)); if (!T) { console.log(L, 'NO TRACK'); continue; } fs.writeFileSync(new URL(`track-${L}.json`, dir), JSON.stringify(T));
    console.log(L, `${(T.info.length / 1000).toFixed(1)} m drop ${(T.info.drop / 1000).toFixed(1)} m author ${T.medals.author} s (aim ${f2(ask(L).time)}) top ${(T.info.top / 1000).toFixed(1)} m/s novice ${T.info.novice.time} s off ${T.info.novice.offs} fun ${T.info.fun} kept ${T.info.kept} ${T.info.pieces.join(' ')} [${((Date.now() - t0) / 1000).toFixed(0)}s]`); }
  const all = []; for (let L = 1; L <= 23; L++) { const f = new URL(`track-${L}.json`, dir); if (!fs.existsSync(f)) continue; const T = JSON.parse(fs.readFileSync(f)); T.medals = medalsOf(L, T.medals.author, T.info.novice.time); fs.writeFileSync(f, JSON.stringify(T)); all.push(T); } /* medals always follow the current rule */
  fs.writeFileSync(new URL('./out/run-4.js', import.meta.url), `// Made by levelgen/gravgen.mjs. Do not edit by hand.\nexport const GEN4 = ${JSON.stringify(all.map(({ id, name, spec, medals }) => ({ id, name, spec, medals })))};\n`);
  fs.writeFileSync(new URL('./out/run-4-report.json', import.meta.url), JSON.stringify(all.map((t) => ({ id: t.id, medals: t.medals, ...t.info })), null, 1)); console.log(all.length, 'tracks joined'); }
