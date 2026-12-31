// The board's wear, as ONE record to keep on the phone (robert Dec 31, 'Feel it, and keep it': worn edges round and
// polished lanes run faster for good, and best times then depend partly on how worn your board is).
// The truth is the matter the ball feels and the pictures read: matter/rims.js (hole edges), matter/polish.js (lanes),
// matter/marks.js (wall bruises). Here they are only packed into plain text and put back: no storage, no keys (the shell
// decides where it is kept). One scale each: an edge 0..0.8 mm as a byte, the lane map's own bytes, a mark as its 4 numbers.
// A record that does not fit the board (another hole count, sector count or map size) is dropped part by part: that part starts new.
import { NSEC, ROUND_MAX } from './rims.js';
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
const u8of = (str) => { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const WEAR_V = 1;

// what this board has worn, as a small object that JSON keeps
export function packWear(board) { const H = board.holes, e = new Uint8Array(H.length * NSEC);
  H.forEach((h, i) => { for (let k = 0; k < NSEC; k++) e[i * NSEC + k] = Math.round(255 * h.edge[k] / ROUND_MAX); });
  const P = board.polish, out = { v: WEAR_V, as: NSEC, holes: H.length, rims: b64(e), marks: board.marks.list.map((m) => m.slice(0, 4)) };
  if (P) { out.pw = P.PW; out.ph = P.PH; out.polish = b64(P.data); } return out; }

// put a kept record back on a board (after makeRun, before the first step). Returns true when anything was put back.
export function loadWear(board, j) { if (!j || j.v !== WEAR_V) return false; let any = false;
  try { if (j.rims && j.as === NSEC && j.holes === board.holes.length) { const e = u8of(j.rims); if (e.length === board.holes.length * NSEC) { board.holes.forEach((h, i) => { for (let k = 0; k < NSEC; k++) h.edge[k] = e[i * NSEC + k] / 255 * ROUND_MAX; }); board.rims.rev++; any = true; } }
    const P = board.polish; if (P && j.polish && j.pw === P.PW && j.ph === P.PH) { const d = u8of(j.polish); if (d.length === P.data.length) { P.set(d); any = true; } }
    if (Array.isArray(j.marks) && j.marks.every((m) => Array.isArray(m) && m.length === 4 && m.every(Number.isFinite))) { board.marks.set(j.marks); any = any || j.marks.length > 0; } } catch (e) { /* unreadable: what was not put back starts new */ }
  return any; }

// a board made new again (the settings' reset)
export function clearWear(board) { board.rims.clear(); if (board.polish) board.polish.clear(); board.marks.clear(); }
