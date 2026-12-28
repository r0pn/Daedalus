// Records: kept on this phone now, and shaped for the online tables later (world, country, region, city, each split by
// platform if wanted, Trackmania Turbo style). Nothing here goes online. Runs in node with any storage { getItem, setItem }.
//
// A table key is board id + board version + screen shape: the box follows the screen (core/board.js), so a taller phone
// plays a slightly longer board and only equal shapes race each other.
// An entry, as it would be sent:  { key, t, splits, medal, date, player: { name, country, region, city }, platform, rec }
// rec is the packed record (race/codec.js): the server replays it (race/verify.js) and the time it finds is the time.
import { pack, unpack } from './codec.js';

export const SCOPES = ['local', 'city', 'region', 'country', 'world'];
export const PLATFORMS = ['iphone', 'ipad', 'android', 'mac', 'pc', 'deck', 'switch'];
export const shapeOf = (aspect) => (Math.round(aspect * 20) / 20).toFixed(2);
export const tableKey = (level, aspect) => level.id + '@v' + (level.version || 1) + '#' + shapeOf(aspect);

export function detectPlatform(nav = typeof navigator !== 'undefined' ? navigator : { userAgent: '' }) {
  const u = nav.userAgent || '', touch = (nav.maxTouchPoints || 0) > 1;
  if (/iPhone|iPod/.test(u)) return 'iphone'; if (/iPad/.test(u) || (/Macintosh/.test(u) && touch)) return 'ipad'; if (/Android/.test(u)) return 'android';
  if (/SteamDeck|Valve Steam/.test(u)) return 'deck'; if (/Nintendo/.test(u)) return 'switch'; if (/Macintosh/.test(u)) return 'mac'; return 'pc';
}

const TOP = 10, NS = 'daedalus-race-v1:';
export function makeRecords(storage, profile) {
  const read = (k) => { try { return JSON.parse(storage.getItem(NS + k)) || null; } catch (e) { return null; } };
  const write = (k, v) => { try { storage.setItem(NS + k, JSON.stringify(v)); return true; } catch (e) { return false; } }; /* a full storage keeps the old best; the run still counts on screen */
  const R = {
    profile: { name: 'you', country: '', region: '', city: '', platform: detectPlatform(), ...(read('profile') || {}), ...(profile || {}) },
    setProfile(p) { Object.assign(R.profile, p); write('profile', R.profile); },
    get(key) { return read('t:' + key) || { best: null, top: [], tries: 0, finishes: 0, stale: [] }; },
    best(key) { const e = R.get(key).best; return e ? { ...e, rec: unpack(e.rec) } : null; },
    // a try that did not finish still counts as a try
    tried(key) { const e = R.get(key); e.tries++; write('t:' + key, e); return e.tries; },
    // a finished run: keep it if it is the best; the ten best times stay for the local table. Returns what changed.
    finish(key, rec, t, splits, medal, date = Date.now()) {
      const e = R.get(key), prev = e.best ? e.best.t : null; e.finishes++;
      e.top.push({ t, medal, date }); e.top.sort((a, b) => a.t - b.t); e.top.length = Math.min(e.top.length, TOP);
      const isBest = prev == null || t < prev - 1e-9;
      if (isBest) { e.best = { t, splits, medal, date, rec: pack(rec) }; R.outbox(key, e.best); }
      write('t:' + key, e); return { isBest, prev, rank: e.top.findIndex((x) => x.date === date) + 1 };
    },
    // a best that no longer replays to its time under today's rules is set aside with its time, never shown as a ghost
    setStale(key, why) { const e = R.get(key); if (!e.best) return; e.stale.push({ t: e.best.t, date: e.best.date, why }); e.best = null; write('t:' + key, e); },
    // bests wait here, ready to send, until there is somewhere to send them (nothing is sent today)
    outbox(key, best) { const o = read('outbox') || {}; if (best) { o[key] = { key, t: best.t, splits: best.splits, medal: best.medal, date: best.date, player: { name: R.profile.name, country: R.profile.country, region: R.profile.region, city: R.profile.city }, platform: R.profile.platform, rec: best.rec }; write('outbox', o); } return o; },
  };
  return R;
}

// The tables. Local is this phone's own top ten; the others answer from the online service once there is one
// (online = { top(key, scope, platform) -> Promise<rows>, send(entry) -> Promise }). Until then they say so honestly.
export function makeTables(records, online = null) {
  return {
    async top(key, scope, platform = 'all') {
      if (scope === 'local') return { rows: records.get(key).top.map((r, i) => ({ place: i + 1, name: records.profile.name, t: r.t, medal: r.medal, date: r.date })), live: true };
      if (!online) { const o = records.outbox()[key]; return { rows: [], live: false, waiting: !!o, place: scope === 'world' ? '' : records.profile[scope] || '' }; }
      return { rows: await online.top(key, scope, platform), live: true };
    },
  };
}
