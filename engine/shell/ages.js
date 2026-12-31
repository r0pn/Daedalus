// Board wear kept on this phone, one record per board (robert Dec 30: "hole and line wear should go in game"). The numbers
// are matter/age.js (look only, the rules never read them): how long balls leaned on each hole's edge, how often runs crossed
// each floor cell, how much of the painted line is rubbed. Stored as bytes (0..255) after every try.
import { makeAge } from '../matter/age.js'; import { packWear, loadWear } from '../matter/wear.js';
const NS = 'daedalus-age-1:', WS = 'daedalus-wear-1:'; /* WS: the wear the ball feels (matter/wear.js: hole edges, polished lanes, wall bruises), kept for good (robert Dec 31: 'Feel it, and keep it') */
const toB = (f, k = 255) => { let s = ''; for (let i = 0; i < f.length; i++) s += String.fromCharCode(Math.max(0, Math.min(255, Math.round(f[i] * k)))); return btoa(s); };
const fromB = (str, f, k = 255) => { const s = atob(str); for (let i = 0; i < Math.min(s.length, f.length); i++) f[i] = s.charCodeAt(i) / k; };

export function makeAges(store = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  const live = new Map();
  const A = {
    // the wear of this board, read back from the phone the first time (a board redrawn under the same id starts fresh when its size differs)
    of(id, board) { const had = live.get(id); if (had && had.CW === Math.ceil(board.W / 2) && had.CH === Math.ceil(board.H / 2)) return had;
      const a = makeAge(board); try { const s = store && store.getItem(NS + id); if (s) { const j = JSON.parse(s); if (j.cw === a.CW && j.ch === a.CH) { fromB(j.paint, a.paint); fromB(j.runs, a.runs, 1); a.n = j.n || 0; a.rev++; } } } catch (e) { /* unreadable: a fresh board */ }
      live.set(id, a); return a; },
    // put this board's kept feel-wear back on a new run's board (after makeRun, before the first step)
    load(id, board) { try { const s = store && store.getItem(WS + id); if (s) loadWear(board, JSON.parse(s)); } catch (e) { /* unreadable: a new board */ } },
    // a try is over: count it and keep the numbers (board: the run's board, whose feel-wear is kept too)
    keep(id, board) { if (board) try { store && store.setItem(WS + id, JSON.stringify(packWear(board))); } catch (e) { /* storage full: the wear lives on this session */ }
      const a = live.get(id); if (!a) return; a.endRun(1); try { store && store.setItem(NS + id, JSON.stringify({ cw: a.CW, ch: a.CH, n: a.n, paint: toB(a.paint), runs: toB(a.runs, 1) })); } catch (e) { /* storage full: the wear lives on this session */ } },
    wipe() { live.clear(); try { if (store) for (let i = store.length - 1; i >= 0; i--) { const k = store.key(i); if (k && (k.startsWith(NS) || k.startsWith(WS))) store.removeItem(k); } } catch (e) { /* nothing kept */ } },
  };
  return A;
}
