// The crowd: a population of simulated hands that plays a board, to say what share of players finish it and what share
// beat a given time. Reads flow.mjs (the same driver as the author bot, with a person's error and delay) and writes nothing.
//   hand(z)                     a hand of skill z (standard deviations: -1 casual, 0 regular, +1 expert, anything between)
//   lines(level)                the two lines hands follow (mid-lane and tighter), made once per board
//   session(level, LN, z, seed) one player: up to `tries` tries, slower after a fall, braver after a finish
//   crowd(level, opt)           N players spread evenly over the skill curve -> finish shares, best-time percentiles, medals
//   shareUnder(C, t)            the share of players whose best time beats t
// The hands are guesses until real phone times exist: calibrate(...) shifts the whole curve by one number when they do.
import { G, mat } from '../core/materials.js';
import { drive, geom, profile, racingLine, minTime, makeBoard } from './flow.mjs';

const CAS = { aim: 0.45, period: 0.24, tremor: 0.20, lag: 0.38, kp: 7, kd: 4.5, pace: 0.24 }, REG = { aim: 0.32, period: 0.17, tremor: 0.14, lag: 0.28, kp: 12, kd: 6, pace: 0.38 }, EXP = { aim: 0.20, period: 0.11, tremor: 0.08, lag: 0.2, kp: 25, kd: 8, pace: 0.62 };
export const SHIFT = { z: 0 }; // calibration: added to every player's skill (positive = real players are better than the guess)
export function hand(z) { z = Math.max(-2.5, Math.min(2.5, z + SHIFT.z)); const o = {}; for (const k of Object.keys(REG)) o[k] = z <= 0 ? REG[k] * Math.pow(CAS[k] / REG[k], -z) : REG[k] * Math.pow(EXP[k] / REG[k], z); o.pace = Math.min(0.95, o.pace); return o; }
function noise(K, seed) { const D = Math.PI / 180; let s = (seed * 2654435761 >>> 0) || 1; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, ga = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.2832 * r());
  let next = 0, a = [0, 0], tx = 0, tz = 0; const k = Math.exp(-(1 / 60) / 0.3), q = Math.sqrt(1 - k * k);
  return (t) => { if (t >= next) { next = t + K.period * (0.7 + 0.6 * r()); a = [K.aim * D * ga(), K.aim * D * ga()]; } tx = tx * k + K.tremor * D * q * ga(); tz = tz * k + K.tremor * D * q * ga(); return [a[0] + tx, a[1] + tz]; }; }
// inverse of the normal curve (Acklam), for spreading players evenly over skill
export function zOf(p) { const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) return -zOf(1 - p); const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }

export function lines(level, from) { const S = (level.ball ? level.ball.r : 5.6) / 5.6, B = makeBoard(level), roll = mat(level.floor).roll, vEnd = 250 * S, out = [];
  for (const margin of [3 * S, 1.5 * S]) { let p = racingLine(B, { margin, short: 0.25, pull: S, from }); if (!p) continue; p = minTime(B, p, { margin, vEnd, roll, pull: S }); out.push({ g: geom(p), pr: new Map(), S, Q: B.pull, vEnd, roll }); break; }
  return out; }
const prof = (LN, grip) => { const k = Math.round(grip * 50); if (!LN.pr.has(k)) LN.pr.set(k, profile(LN.g, { grip: k / 50, vEnd: LN.vEnd, roll: LN.roll, pull: LN.Q })); return LN.pr.get(k); };

export function session(level, LN, z, seed, opt = {}) { const K = hand(z), tries = opt.tries ?? 10, maxT = opt.maxT ?? 60; let grip = K.pace, best = Infinity, firstWin = 0; const runs = [];
  for (let k = 1; k <= tries; k++) { const r = drive(level, LN.g, prof(LN, grip), { noise: noise(K, seed * 31 + k), lag: K.lag, kp: K.kp, kd: K.kd, maxT, trace: opt.trace && k === 1 });
    const won = r.out === 'won'; runs.push({ won, t: r.t, touches: r.touches, grip, trace: r.trace, out: r.out, fell: r.fell });
    if (won) { if (!firstWin) firstWin = k; best = Math.min(best, r.t); grip = Math.min(0.95, grip * 1.07); } else grip = Math.max(0.1, grip * 0.85); }
  return { z, best, firstWin, first: runs[0], runs }; }

// N players at evenly spread skill percentiles. Returns the numbers the report and the medals read.
export function crowd(level, opt = {}) { const n = opt.n ?? 100, tries = opt.tries ?? 10, LNs = opt.lines || lines(level, opt.from); if (!LNs.length) return null; const LN = LNs[0];
  const P = []; for (let i = 0; i < n; i++) P.push(session(level, LN, zOf((i + 0.5) / n), (opt.seed ?? 1) * 1000 + i, { tries, maxT: opt.maxT, trace: opt.trace }));
  const best = P.map((p) => p.best).sort((a, b) => a - b), at = (q) => best[Math.min(n - 1, Math.floor(q * n))], fin = (k) => P.filter((p) => p.firstWin && p.firstWin <= k).length / n, f2 = (x) => Number.isFinite(x) ? +x.toFixed(2) : null;
  const wins = P.flatMap((p) => p.runs.filter((r) => r.won)), touchFree = wins.filter((r) => r.touches === 0).length / Math.max(1, wins.length);
  return { n, tries, finish1: fin(1), finish3: fin(3), finishAll: fin(tries), best, pct: { p1: f2(at(0.01)), p5: f2(at(0.05)), p10: f2(at(0.10)), p25: f2(at(0.25)), p50: f2(at(0.5)), p75: f2(at(0.75)), p90: f2(at(0.9)) }, touchFree: +touchFree.toFixed(2), players: opt.keep ? P : undefined }; }
export const shareUnder = (C, t) => C.best.filter((b) => b <= t).length / C.n;

// Medal times from the crowd: gold = the time one player in ten beats, silver one in three, bronze two in three (after `tries` tries).
// Never quicker than the author bot allows; if fewer than two in three ever finish, bronze is any finish.
export function medals(C, authorT) { const fin = C.best.filter(Number.isFinite), q = (s) => C.best[Math.min(C.n - 1, Math.floor(s * C.n))], slow = fin.length ? fin[fin.length - 1] : authorT * 4, f2 = (x) => +x.toFixed(2);
  const cap = (x, k) => Math.min(Number.isFinite(x) ? x : slow, authorT * k), gold = Math.max(authorT * 1.03, cap(q(0.10), 1.25)), silver = Math.max(gold * 1.05, cap(q(0.33), 1.6)), /* on a board few players finish, the percentiles are stragglers' times: gold never asks for more than 1.25 x the bot's time, silver 1.6 x */ bronze = Math.max(silver * 1.05, Math.min(authorT * 2.5, Number.isFinite(q(0.66)) ? q(0.66) : slow * 1.1)); // bronze never asks for less than a run at 2.5 times the bot's
  return { gold: f2(gold), silver: f2(silver), bronze: f2(bronze), author: f2(authorT) }; }
// One number from 0 (anyone, first try) to 10 (almost nobody): how many players fail the first try, and how many never finish.
export const difficulty = (C) => +(10 * (0.6 * (1 - C.finish1) + 0.4 * (1 - C.finishAll))).toFixed(1);
// When real times exist: given a board's crowd and a real player's best time and the percentile we believe that player sits at,
// return the skill shift that would put the simulated crowd in agreement (to average over boards and store in SHIFT.z).
export function calibrate(C, realBest, believedShare) { const sim = shareUnder(C, realBest); const cl = (p) => Math.max(0.005, Math.min(0.995, p)); return zOf(cl(1 - believedShare)) - zOf(cl(1 - sim)); }
