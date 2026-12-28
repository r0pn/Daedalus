// The format check for a level's `acts` field (see act/acts.js). Returns a list of problems, empty when fine.
import { BOX } from '../core/board.js';

const KINDS = { open: ['hole', 'when'], gate: ['wall', 'up', 'when'], lean: ['deg', 'hold', 'when'], learn: ['lanes'], size: ['at', 'r'] };
const num = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
const box = (w) => num(w, 4) && w[0] < w[1] && w[2] < w[3];

export function checkActs(level) {
  const bad = [], acts = level.acts; if (acts === undefined) return bad;
  if (!Array.isArray(acts)) return ['acts must be a list'];
  acts.forEach((a, i) => {
    const at = 'act ' + (i + 1) + ': ', keys = KINDS[a && a.kind];
    if (!keys) { bad.push(at + 'unknown kind ' + (a && a.kind)); return; }
    for (const k of Object.keys(a)) if (k !== 'kind' && !keys.includes(k)) bad.push(at + 'unknown field ' + k);
    if (a.when !== undefined) { const w = a.when, ks = Object.keys(w || {}); if (ks.length !== 1 || !(ks[0] === 'zone' ? num(w.zone, 3) && w.zone[2] > 0 : ks[0] === 't' ? w.t >= 0 : false)) bad.push(at + 'when must be { zone: [x, z, r] } or { t: seconds }'); }
    if (a.kind === 'open' && !(num(a.hole, 3) && a.hole[2] > 0)) bad.push(at + 'hole must be [x, z, r]');
    if (a.kind === 'open' && num(a.hole, 3) && (level.holes || []).some((h) => Math.hypot(h[0] - a.hole[0], h[1] - a.hole[1]) < 1e-6)) bad.push(at + 'the plugged hole is also an open hole');
    if (a.kind === 'gate' && !(box(a.wall) && typeof a.up === 'boolean')) bad.push(at + 'gate needs wall [x0, x1, z0, z1] and up true|false');
    if (a.kind === 'lean' && !(num(a.deg, 2) && Math.hypot(a.deg[0], a.deg[1]) <= 3 && (a.hold === undefined || (a.hold > 0 && a.hold <= 4)))) bad.push(at + 'lean needs deg [ax, az] up to 3 degrees (the hand must be able to beat it: it has 5) and hold up to 4 s');
    if (a.kind === 'learn' && !(Array.isArray(a.lanes) && a.lanes.length >= 2 && a.lanes.every(box))) bad.push(at + 'learn needs two or more lanes [x0, x1, z0, z1]');
    if (a.kind === 'size' && !(num(a.at, 2) && a.r >= 0.4 && a.r <= 12)) bad.push(at + 'size needs at [x, z] and r from 0.4 to 12 mm');
    if (a.kind === 'size' && num(a.at, 2) && (Math.abs(a.at[0]) > BOX.w / 2 || Math.abs(a.at[1]) > BOX.h / 2)) bad.push(at + 'token outside the box');
  });
  return bad;
}
