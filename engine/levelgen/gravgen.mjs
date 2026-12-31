// Run 4, the gravity run: 23 downhill tracks composed from named pieces and tuned on the road thread's bots
// (road/gravity/api.js: author leans to the inside = the medal reference; nobody touches nothing; sloppy = a beginner's hand, late, half lean, never brakes).
// Since Dec 30 the edges are low (55 degrees) unless a piece names a side, and a fall returns the ball to the last gate. A track is kept only if it never
// passes too close to itself, the author rides it clean under the top speed, a ball nobody steers falls and is at least 30% slower (or never gets down),
// and the beginner's hand gets down with at most one fall per 10 m and never more than three in a row at one gate. Among the kept ones the liveliest wins.
//   node levelgen/gravgen.mjs [--from a --to b] [--tries n]   -> out/run-4/track-N.json, out/run-4.js, out/run-4-report.json
import fs from 'fs';
import { buildTrack, ride, selfCross, GR } from '../road/gravity/api.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, f2 = (x) => +x.toFixed(2), lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { let s = (seed * 2654435761 >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

const TOP = 5500; /* mm/s: the fastest the clean rider may go, until robert has tried a late track by hand (he has judged up to about 4.8 m/s) */
// What level L asks: d = difficulty 0..1; time = the author's ride in seconds; offs = how often the novice may leave the track.
export const ask = (L) => { const d = (L - 1) / 22; return { L, d, time: lerp(11, 32, d), offs: L <= 5 ? 0 : L <= 12 ? 1 : L <= 19 ? 2 : 3, rMin: lerp(1500, 800, d), dive: lerp(40, 54, d) }; /* 60 at the end sent most late candidates over the top speed */ };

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
  crest: (q, r, side) => [['s', 700, 30], ['s', 450, -10], ['t', side * lerp(70, 130, r()), lerp(q.rMin + 200, q.rMin + 600, r()), 10], ['s', 500, 12]], /* a crest, then a bend: the ball lands light just where it must turn (the studio asked for more of these) */
};
const ORDER = ['sweeper', 'ripples', 'crest', 'esses', 'humps', 'spiral', 'rise', 'kink', 'dive'];

// One candidate: a calm start, pieces until the track is long enough, a last dive and a flat run to the line. Returns items, not yet a spec:
// each item is { c: segment } or { dress: [left, right] | null } or { gate: true }, so a bend can be widened or walled afterwards (mend) and the spec written again.
const lenOf = (c) => c[0] === 's' ? c[1] : c[0] === 't' ? Math.abs(c[1]) * Math.PI / 180 * c[2] : 0, GATE = 6000, TIGHT = 1300;
function compose(q, seed) { const r = rng(seed), items = [['s', 1300, 10], ...P.dive(q, r)].map((c) => ({ c })), used = []; let len = 2700, since = 2700, side = r() < 0.5 ? 1 : -1, turned = 0, dressed = 0; const want = q.time * lerp(2600, 3000, q.d), kinds = ORDER.slice(0, q.L <= 3 ? 5 : q.L <= 8 ? 7 : 9);
  while (len < want - 2600) { let k = kinds[Math.floor(r() * kinds.length)]; if (k === used[used.length - 1] || (k === 'spiral' && used.includes('spiral'))) continue;
    if (Math.abs(turned) > 150) side = -Math.sign(turned); else if (r() < 0.6) side = -side; /* keep the track from curling onto itself */
    const seg = P[k](q, r, side), bend = k === 'sweeper' || k === 'spiral', open = k === 'humps' || k === 'rise' || k === 'dive'; let dress = null; /* robert Dec 29: the half pipe taller in some sections, flat boards on the sides in others. Dec 30: low edges are the rule, so these are places chosen, and a dressed piece always ends on its own straight, never in mid bend */
    if (q.L >= 4 && bend && r() < lerp(0.25, 0.45, q.d)) dress = side > 0 ? ['tall', q.L >= 6 && r() < 0.4 ? 'flat' : null] : [q.L >= 6 && r() < 0.4 ? 'flat' : null, 'tall'];
    else if (q.L >= 6 && open && r() < lerp(0.25, 0.5, q.d)) dress = ['flat', 'flat']; /* nothing to lean on over the crests and the drops */
    if (!used.length) for (const s of seg) if (s[0] === 't') s[2] = Math.max(s[2], 1500); /* no tight bend straight under the opening dive, on any track */
    if (since > GATE) { items.push({ gate: true }); since = 0; if (seg[0][0] === 't' && seg[0][2] < TIGHT) { items.push({ c: ['s', 700, 10] }); len += 700; since += 700; } } /* a gate about every 7 m, between pieces, and never right before a tight bend: a ball put back there gets a straight first */
    if (dress) { items.push({ dress }); dressed++; }
    for (const s of seg) { if (since > GATE && s !== seg[0] && (s[0] === 's' || s[2] >= TIGHT) && !dress) { items.push({ gate: true }); since = 0; } /* inside a long piece too, at a straight or a wide bend (pieces run to 8 m: gates only between them left 13 m without one) */ items.push({ c: s }); if (s[0] === 't') turned += s[1]; len += lenOf(s); since += lenOf(s); } if (dress) items.push({ dress: null }); used.push(k); }
  if (since > GATE * 0.6) items.push({ gate: true }); for (const c of [['s', 1200, q.dive], ['s', 600, 0], ['s', 900, 2]]) items.push({ c });
  return { items, used, dressed }; }
// The spec of a candidate. Tracks 1 and 2 keep their opening as it was (a ball nobody steers is carried to the first gate, and a fall only sets it back a little); from track 3 a fall returns the ball to the last gate.
function write(q, items) { const gentle = q.L <= 2, spec = [['set', gentle ? { offTime: 1.5 } : { respawn: 'gate', offTime: 1.5, keep: 0.7, calm: 0.7 }]], at = []; if (!gentle) spec.push(['edges', EDGE]); let low = !gentle, dress = null, pos = 0, carry = false;
  for (const it of items) { if (it.gate) { spec.push(['gate']); if (!low) { spec.push(['edges', EDGE]); low = true; } } else if ('dress' in it) { dress = it.dress; carry = false; spec.push(['sides', ...(dress || [null, null])]); }
    else { const c = it.c, out = it.wall && c[0] === 't' ? (c[1] > 0 ? 0 : 1) : -1; if (out >= 0) { const d = (dress || [null, null]).slice(); if (d[out] !== 'tall') d[out] = it.tall ? 'tall' : 'wall'; spec.push(['sides', ...d]); } spec.push(c); if (out >= 0 && it.ext) carry = true; else if (out >= 0 || carry) { spec.push(['sides', ...(dress || [null, null])]); carry = false; } at.push([pos, pos += lenOf(c), it]); } }
  return { spec, at }; }
// Where the beginner's hand falls too often, the bend it fell in (or the last one before it) is widened once if it is tight, then walled on its outside
// (measured: on low edges a hand that never brakes gets round no bend of 1.5 to 2 m radius at speed, so widening a wide bend buys nothing).
function mend(at, where) { const hits = at.filter(([a, b, it]) => it.c[0] === 't' && a < where + 200 && b > where - 2500).map((h) => h[2]).reverse(); /* nearest bend first, then the ones before it: a ball still high on the last bend's wall goes over the low edge that follows */
  for (const it of hits) { if (!it.wide && it.c[2] < 1400 && it === hits[0]) { it.c = [it.c[0], it.c[1], Math.round(it.c[2] * 1.3), it.c[3]]; it.wide = true; return true; } if (!it.wall) { it.wall = true; return true; } if (!it.ext) { it.ext = true; return true; } /* the wall carries on along the next piece */ if (!it.tall) { it.tall = true; return true; } /* at 3.9 m/s the beginner's hand goes over a wall too: the half pipe holds it */ } return false; }
// Dec 30 acceptance (road thread, after robert's 'all levels can be won by not tilting the ball'): returns null when the track passes, else why not and where to mend.
const worst = (offAt, gates) => { const by = {}; for (const p of offAt) { const k = gates.filter((g) => g <= p).length; (by[k] = by[k] || []).push(p); } return Object.values(by).sort((x, y) => y.length - x.length)[0][0]; };
function judge(q, R, gates) { const a = R.author, n = R.nobody, s = R.sloppy;
  if (R.selfCross) return { why: 'crosses itself' }; if (!a.finished || a.offs) return { why: 'author not clean', at: a.offAt[0] }; if (a.top > TOP) return { why: 'too fast' };
  if (n.finished && n.time < a.time * 1.3) return { why: 'nobody too quick' }; if (q.L >= 3 && n.finished && !n.offs) return { why: 'nobody never falls' };
  if (!s.finished) return { why: 'sloppy never gets down', at: s.offAt[s.offAt.length - 1] }; if (s.offs > R.length / 10000) return { why: 'sloppy falls too often', at: worst(s.offAt, gates) };
  const sec = s.offAt.map((p) => gates.filter((g) => g <= p).length); let run = 1; for (let i = 1; i < sec.length; i++) { run = sec[i] === sec[i - 1] ? run + 1 : 1; if (run > 3) return { why: 'sloppy stuck at one gate', at: s.offAt[i] }; }
  return null; }
const EDGE = 55; /* degrees: how far an edge nobody named curls up (robert said yes to low edges as the rule, Dec 30 6:27 PM) */
const look = (spec) => { const track = buildTrack(spec), R = { length: track.length, drop: track.drop, gates: track.gates.map((g) => g * GR.ds), selfCross: selfCross(track) }; for (const k of ['author', 'nobody', 'sloppy']) R[k] = ride(track, k, 90); return R; };

// Lively = the speed moves (slowest sector pace against the top), the ball rides walls for a fair share, goes light once or twice, and the pieces vary.
function fun(R, used) { const A = R.author, mean = R.length / A.time, range = Math.min(1, (A.top / mean - 1) / 0.8), wall = A.wall / A.time, wallS = 1 - Math.min(1, Math.abs(wall - 0.35) / 0.35), air = Math.min(1, A.air / 0.6), kinds = Math.min(1, new Set(used).size / 5);
  return f2(10 * (0.3 * range + 0.25 * wallS + 0.2 * air + 0.25 * kinds)); }

// Medals (road thread, Dec 30): the author's time is kept as the hidden medal; gold = author + the larger of 0.6 s or 8%; silver = author x 1.25; bronze = author x 1.6,
// and where a ball nobody steers gets down (tracks 1 and 2 only) bronze stays 0.15 s under its time: no medal without a lean.
export const medalsOf = (a, nobody) => ({ author: f2(a), gold: f2(a + Math.max(0.6, a * 0.08)), silver: f2(a * 1.25), bronze: f2(nobody ? Math.min(a * 1.6, nobody - 0.15) : a * 1.6) });
export function make(L, tries = 60) { const q = ask(L), why = {}; let best = null, seen = 0;
  for (let i = 0; i < tries; i++) { const c = compose(q, L * 1000 + i); let W, R, bad, mends = 0;
    for (;;) { W = write(q, c.items); R = look(W.spec); bad = judge(q, R, R.gates); if (!bad || bad.at == null || mends >= 40 || !mend(W.at, bad.at)) break; mends++; }
    if (!bad && Math.abs(R.author.time / q.time - 1) > 0.15) bad = { why: 'wrong length' }; if (bad) { why[bad.why] = (why[bad.why] || 0) + 1; continue; } seen++;
    const f = fun(R, c.used) - 4 * Math.abs(R.author.time / q.time - 1) - 0.4 * R.sloppy.offs; /* lively, the right length, and kind to a beginner's hand */ if (!best || f > best.f) best = { f, c, R, W, mends, seed: L * 1000 + i }; }
  if (!best) return { fail: why }; const { c, R, W } = best, a = R.author.time, n = R.nobody, s = R.sloppy;
  return { id: 'r4-' + String(L).padStart(2, '0'), name: 'Descent ' + L, spec: W.spec, medals: medalsOf(a, n.finished ? n.time : 0),
    info: { level: L, seed: best.seed, pieces: c.used, sides: c.dressed, mends: best.mends, kept: seen, fun: fun(R, c.used), length: Math.round(R.length), drop: Math.round(R.drop), gates: R.gates.length - 1, top: Math.round(R.author.top), air: f2(R.author.air), wall: f2(R.author.wall), nobody: { time: n.finished ? f2(n.time) : null, falls: n.offs }, sloppy: { time: f2(s.time), falls: s.offs } } }; }

if (process.argv[1].endsWith('gravgen.mjs')) { const dir = new URL('./out/run-4/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
  for (let L = +arg('from', 1); L <= +arg('to', 23); L++) { const t0 = Date.now(), T = make(L, +arg('tries', 60)); if (T.fail) { console.log(L, 'NO TRACK', JSON.stringify(T.fail)); continue; } fs.writeFileSync(new URL(`track-${L}.json`, dir), JSON.stringify(T));
    console.log(L, `${(T.info.length / 1000).toFixed(1)} m gates ${T.info.gates} author ${T.medals.author} s (aim ${f2(ask(L).time)}) top ${(T.info.top / 1000).toFixed(1)} m/s nobody ${T.info.nobody.time ?? 'never'} falls ${T.info.nobody.falls} sloppy ${T.info.sloppy.time} falls ${T.info.sloppy.falls} mends ${T.info.mends} fun ${T.info.fun} kept ${T.info.kept} ${T.info.pieces.join(' ')} [${((Date.now() - t0) / 1000).toFixed(0)}s]`); }
  const all = []; for (let L = 1; L <= 23; L++) { const f = new URL(`track-${L}.json`, dir); if (!fs.existsSync(f)) continue; const T = JSON.parse(fs.readFileSync(f)); if (!T.info.nobody) continue; /* a track of the old set */ T.medals = medalsOf(T.medals.author, T.info.nobody.time || 0); fs.writeFileSync(f, JSON.stringify(T)); all.push(T); } /* medals always follow the current rule */
  fs.writeFileSync(new URL('./out/run-4.js', import.meta.url), `// Made by levelgen/gravgen.mjs. Do not edit by hand.\nexport const GEN4 = ${JSON.stringify(all.map(({ id, name, spec, medals }) => ({ id, name, spec, medals })))};\n`);
  fs.writeFileSync(new URL('./out/run-4-report.json', import.meta.url), JSON.stringify(all.map((t) => ({ id: t.id, medals: t.medals, ...t.info })), null, 1)); console.log(all.length, 'tracks joined'); }
