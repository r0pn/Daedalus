// The player's save: settings, best times and medals, and what is open. One key in local storage (the iPhone app mirrors
// local storage to a file, so this is kept between launches there too). Nothing here draws or knows the screens.
const KEY = 'daedalus-save-1';
export const DEFAULTS = { sound: 0.8, haptics: true, control: 'tilt', sens: 35, ghost: 'mine', clock: false, saver: false, openAll: false };
// medal ranks, worst to best: 0 not finished, 1 finished, 2 bronze, 3 silver, 4 gold, 5 quicker than the author bot
export const MEDALS = ['', 'finished', 'bronze', 'silver', 'gold', 'author'];
export const medalOf = (t, M) => !M ? 1 : t <= M.author ? 5 : t <= M.gold ? 4 : t <= M.silver ? 3 : t <= M.bronze ? 2 : 1;

export function makeSave(store = globalThis.localStorage) {
  let d = {};
  try { d = JSON.parse(store.getItem(KEY) || '{}') || {}; } catch (e) { d = {}; }
  d.set = Object.assign({}, DEFAULTS, d.set || {}); d.lv = d.lv || {}; d.last = d.last || { run: 1, at: 0 };
  const write = () => { try { store.setItem(KEY, JSON.stringify({ set: d.set, lv: d.lv, last: d.last })); } catch (e) { /* private mode: play on, keep nothing */ } };
  const S = {
    get set() { return d.set; }, get last() { return d.last; },
    setting(k, v) { d.set[k] = v; write(); },
    level: (id) => d.lv[id] || null,
    best: (id) => (d.lv[id] && d.lv[id].best) || 0,
    // a finished run of a board: keeps the best time and medal, counts tries. Returns { best, medal, isBest, was }
    finish(id, t, M) { const r = d.lv[id] || (d.lv[id] = { best: 0, medal: 0, tries: 0, done: 0 }), was = r.best, m = medalOf(t, M);
      r.tries++; r.done++; if (d.last) d.last.done = true; /* Continue moves on only after a real finish (robert Dec 30: a refresh skipped an unfinished board) */ const isBest = !was || t < was; if (isBest) r.best = +t.toFixed(3); r.medal = Math.max(r.medal, m); write(); return { best: r.best, medal: r.medal, isBest, was, got: m }; },
    fell(id) { const r = d.lv[id] || (d.lv[id] = { best: 0, medal: 0, tries: 0, done: 0 }); r.tries++; write(); },
    played(run, at) { d.last = { run, at, done: false }; write(); },
    // a board is open when the board before it was finished; board 1 of a run is open when the run before it is done
    isOpen(runs, rn, at) { if (d.set.openAll) return true; const L = runs[rn]; if (!L) return false; if (at > 0) return !!S.best(L[at - 1].id); return rn === 1 || S.runDone(runs, rn - 1); },
    runDone: (runs, rn) => !!runs[rn] && runs[rn].every((L) => S.best(L.id) > 0),
    // the sum of best times over a run and the medal count, for the records screen; total only when every board is finished
    tally(runs, rn) { const L = runs[rn] || [], t = { done: 0, sum: 0, medals: [0, 0, 0, 0, 0, 0] }; for (const b of L) { const r = d.lv[b.id]; if (r && r.best) { t.done++; t.sum += r.best; t.medals[r.medal]++; } } t.total = t.done === L.length ? t.sum : 0; return t; },
    wipe() { d.lv = {}; d.last = { run: 1, at: 0 }; write(); },
  };
  return S;
}
