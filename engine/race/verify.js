// What a records server does with a run before it goes on any table (and what this phone does with its own best before
// it shows it as a ghost). The record is played again from nothing; the claim is only believed if the replay agrees.
// verdict: 'ok' (goes on the tables), 'flag' (kept, held for a human look), 'reject' (never shown).
// It cannot prove a hand played (no game can); it makes cheating cost real work: an exact replay, true real-time pace,
// a phone-like input rate, and on iPhone later the raw sensor trace and app attestation. Runs in node.
import { TILT_Q } from '../rules/record.js';
import { TILT_MAX, STEP } from '../rules/run.js';
import { pace } from '../rules/record.js';
import { ghostOf } from './ghost.js';

const QMAX = Math.ceil(TILT_MAX * TILT_Q);
export function verify(level, rec, claim) {
  const why = [], flags = [];
  if (rec.level !== level.id) why.push('record is for board ' + rec.level);
  if ((rec.version || 1) !== (level.version || 1)) why.push('board changed since (version ' + rec.version + ')');
  const T = rec.tilt; if (!Array.isArray(T) || T.length % 2) why.push('tilt list broken');
  else for (let i = 0; i < T.length; i++) if (!Number.isInteger(T[i]) || Math.abs(T[i]) > QMAX) { why.push('tilt beyond the board (' + T[i] + ')'); break; }
  if (why.length) return { verdict: 'reject', why, flags };
  const g = ghostOf(level, rec, rec.aspect);
  if (g.state !== 'won') return { verdict: 'reject', why: ['replay does not finish (' + g.state + ')'], flags, ghost: g };
  if (claim != null && Math.abs(g.t - claim) > STEP * 1.01) return { verdict: 'reject', why: ['claimed ' + claim + ' s, replay says ' + g.t + ' s'], flags, ghost: g };
  const p = pace(rec);
  if (p == null) flags.push('no real-time clock in the record');
  else if (p > 1.03 || p < 0.85) flags.push('real time and game time disagree (pace ' + p.toFixed(3) + ': slowed or sped play)');
  /* a phone's tilt arrives about 60 times a second and the run steps 240 times: a hand's record changes value on about a
     quarter of the steps. A program that writes a new tilt every step stands out. Cheap to fake; one layer of several. */
  let ch = 0; for (let i = 2; i < T.length; i += 2) if (T[i] !== T[i - 2] || T[i + 1] !== T[i - 1]) ch++;
  const rate = ch / Math.max(1, T.length / 2) / STEP; if (rec.platform !== 'bot' && rate > 130) flags.push('input changes ' + Math.round(rate) + ' times a second (a phone gives about 60)');
  if (!rec.raw && rec.platform === 'iphone') flags.push('no raw sensor trace (not filled yet by the input side)');
  return { verdict: flags.some((f) => !f.startsWith('no raw') && !f.startsWith('no real')) ? 'flag' : 'ok', why, flags, t: g.t, ghost: g, rate: Math.round(rate) };
}
