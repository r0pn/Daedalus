// Play-test feedback for friends (robert Dec 30: "can they rate each level after playing them and for us to gather this info").
// Sends rows to robert's Google Form (its responses sheet is the store; no server, no secret: the form link only accepts rows).
// Per board, at most: one 'first try' row (finished or fell, time), one 'first finish' row (time, tries it took) when the first
// try was a fall, and one 'rating' row (1-5 and an optional note). Each row carries a random player code, the build and the
// device kind. No name, account or location. Rows that could not be sent wait on the phone and go on the next launch.
// FORM = robert's form (Jan 1): an empty url would turn the card and every row off.
export const FORM = { url: 'https://docs.google.com/forms/d/e/1FAIpQLSdegznWa_34K-7akG-zd8nRQsX-nEcLlqvdElBoHs-jhvzZjA/formResponse', level: 'entry.627011755', rating: 'entry.1333836777', result: 'entry.743955720', note: 'entry.303870796', max: 10 }; /* robert's form: run and level, rating out of 10, best time, recommendation */ /* filled from his pre-filled link */
const KEY = 'daedalus-fb-1';

export function makeFeedback(build, off = false, store = globalThis.localStorage) {
  let d = {}; try { d = JSON.parse(store.getItem(KEY) || '{}') || {}; } catch (e) { d = {}; }
  d.who = d.who || Math.random().toString(36).slice(2, 8); d.lv = d.lv || {}; d.q = d.q || [];
  const write = () => { try { store.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode */ } };
  const on = !off && !!FORM.url, dev = /iPhone|iPad/.test(navigator.userAgent) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'desktop';
  const tag = () => `player ${d.who} · ${build} · ${dev}`;
  const post = (row) => { const b = new URLSearchParams(); b.set(FORM.level, row[0]); b.set(FORM.rating, row[1]); b.set(FORM.result, row[2]); b.set(FORM.note, row[3]);
    return fetch(FORM.url, { method: 'POST', mode: 'no-cors', body: b, keepalive: true }); }; /* no-cors: the reply is opaque, a network error is the only failure we see */
  const send = (row) => { if (!on) return; post(row).catch(() => { d.q.push(row); write(); }); };
  const flush = () => { if (!on || !d.q.length) return; const q = d.q; d.q = []; write(); q.forEach(send); };
  const rec = (id) => d.lv[id] || (d.lv[id] = { n: 0 });
  flush(); write();
  return {
    on, max: FORM.max || 5,
    // every try that ends (finish or fall); only the first try and the first finish are sent
    ended(id, name, won, t) { if (!on) return; const r = rec(id); r.n++; const L = `${name} · ${id}`, s = `${t.toFixed(2)} s`;
      if (r.n === 1) send([L, '', `first try · ${won ? 'finished' : 'fell'} · ${s} · ${tag()}`, '']);
      else if (won && !r.fin) send([L, '', `first finish · ${s} · try ${r.n} · ${tag()}`, '']);
      if (won) r.fin = 1; write(); },
    rated: (id) => (d.lv[id] && d.lv[id].stars) || 0,
    rate(id, name, stars, note, t) { if (!on) return; const r = rec(id); r.stars = stars; write();
      send([`${name} · ${id}`, String(stars), `rating · last time ${t ? t.toFixed(2) + ' s' : '–'} · tries ${r.n} · ${tag()}`, (note || '').slice(0, 300)]); },
    note: 'Play-test build: when you finish or fall on a board for the first time, and when you rate it, the game sends the board, your time, the tries, your stars and note, a random player code and the phone kind to the game\'s maker. No name or account.',
  };
}
