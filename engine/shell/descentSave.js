// What a phone keeps of the descent: how often each board was played, the best time of the boards that are the player's (left under par),
// that run's path for the ghost, the ways taken between boards, and the steering. One record, written after every board.
const KEY = 'daedalus-descent-1';
export function makeDescentSave(store = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  let d = {}; try { d = JSON.parse((store && store.getItem(KEY)) || '{}') || {}; } catch (e) { /* unreadable: a new player */ }
  for (const k of ['plays', 'best', 'ghost', 'legs']) if (!d[k] || typeof d[k] !== 'object') d[k] = {};
  const put = () => { try { store && store.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage full or private: this session only */ } };
  return { get fresh() { return !Object.keys(d.plays).length; }, get drag() { return !!d.drag; }, set drag(v) { d.drag = !!v; put(); }, get outs() { return d.outs || 0; },
    plays: (id) => d.plays[id] || 0, met(id) { d.plays[id] = (d.plays[id] || 0) + 1; put(); }, out() { d.outs = (d.outs || 0) + 1; put(); },
    best: (id) => d.best[id], // seconds; set only once the board is the player's
    ghost: (id) => d.ghost[id], leg(a, b) { d.legs[a + '>' + b] = 1; put(); }, went: (a, b) => !!d.legs[a + '>' + b], legs: () => Object.keys(d.legs).map((k) => k.split('>')),
    // a board left in t seconds. Returns { first: it just became the player's, better, was }
    time(id, t, par, path) { t = Math.round(t * 100) / 100; /* as it is shown: no 'new best, 0.00 s faster' (Mac on 0251) */ const was = d.best[id]; if (was === undefined && !(t <= par)) return { first: false, better: false, was }; const better = was === undefined || t < was; if (better) { d.best[id] = t; if (path) d.ghost[id] = path; put(); } return { first: was === undefined, better, was }; } };
}
