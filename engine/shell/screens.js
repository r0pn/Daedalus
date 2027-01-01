// The game's screens as plain page elements over the board: title, runs (shown as 'Load level'), levels, records, settings, loading,
// and over play: the pause button, the pause menu, the result card and the end-of-run card. Only drawing and taps here:
// what a tap does is the page's callback (pages/game.js). Every screen is built from the save and the run lists it is given.
import { MEDALS } from './save.js';

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, on) => { const b = h('button', cls, text); b.addEventListener('click', (e) => { e.stopPropagation(); on(); }); return b; };
const t2 = (t) => t ? t.toFixed(2) : '–';
// 'Rate this level' 1 to R.max (5 per row), then an optional note and Send. Returns the function that sends a picked rating not yet sent.
const rateRow = (c, R) => { if (!R) return () => {}; const M = R.max || 5; let n = 0, sent = false; const w = h('div', 'rate'), lb = h('small', '', 'Rate this level · optional'); w.appendChild(lb); const g = h('div', 'seg'); w.appendChild(g);
  const nt = h('input', 'rnote'); nt.type = 'text'; nt.maxLength = 300; nt.placeholder = 'Recommend it? A word…'; nt.addEventListener('click', (e) => e.stopPropagation()); nt.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); });
  const sb = btn('mid', 'Send', () => commit()); const f = h('div', 'rform'); f.appendChild(nt); f.appendChild(sb); f.style.display = 'none'; w.appendChild(f);
  const commit = () => { if (!n || sent) return; sent = true; R.send(n, nt.value.trim()); w.innerHTML = ''; w.appendChild(h('p', 'sub', `Thanks · ${n} of ${M}`)); };
  /* picking a number folds the buttons into the note row (Mac 0101-1715: the opened card grew over the finish ring at 402x655); tap the line to change it */
  lb.addEventListener('click', (e) => { e.stopPropagation(); if (n) { g.style.display = ''; f.style.display = 'none'; lb.textContent = 'Rate this level · optional'; } });
  for (let k = 1; k <= M; k++) g.appendChild(btn('', String(k), () => { n = k; g.style.display = 'none'; f.style.display = ''; sb.textContent = `Send ${k}/${M}`; lb.textContent = `Rate this level · ${k} of ${M} · change`; }));
  c.appendChild(w); return commit; };
export const medalDot = (m) => { const d = h('i', 'md m' + (m || 0)); d.title = MEDALS[m || 0]; return d; };

export function makeScreens(cb) {
  const ui = $('ui'); let cur = null;
  const scr = {}; for (const n of ['title', 'runs', 'levels', 'records', 'settings', 'loading', 'card1', 'pause', 'result', 'runend']) { const e = h('section', 'scr ' + n); e.id = 's-' + n; ui.appendChild(e); scr[n] = e; }
  const show = (n) => { for (const k in scr) scr[k].classList.toggle('on', k === n); cur = n; document.body.dataset.screen = n || 'play'; };
  const back = (to) => btn('back', 'Back', () => cb.go(to));
  const head = (e, title, to) => { const r = h('header'); r.appendChild(h('h2', '', title)); e.appendChild(r); e.appendChild(back(to)); }; /* Back sits bottom right on every page (robert Dec 30) */

  const S = { get cur() { return cur; }, show };

  // ---- title: the wordmark over the maze fly-over, the next board to play, and the other screens
  S.title = (next) => { const e = scr.title; e.innerHTML = ''; const w = h('div', 'tilt');
    const top = h('div', 'mark'); top.appendChild(h('h1', '', 'DAEDALUS')); w.appendChild(top);
    const m = h('nav', 'menu'); const play = btn('mi cur', next.label, () => cb.play()); play.appendChild(h('small', '', next.sub)); m.appendChild(play);
    for (const [t, n] of [['Load level', 'runs'], ['Records', 'records'], ['Settings', 'settings']]) m.appendChild(btn('mi', t, () => cb.go(n)));
    w.appendChild(m); e.appendChild(w); e.appendChild(h('p', 'tip', next.tip || '')); e.appendChild(h('p', 'by', 'game by pittl')); show('title'); };

  // ---- runs: one card per run, with what it is, how far you are and its medals
  S.runs = (cards) => { const e = scr.runs; e.innerHTML = ''; head(e, 'Load level', 'title'); const list = h('div', 'list');
    for (const c of cards) { const k = h('div', 'run' + (c.open ? '' : ' shut')); const n = h('div', 'rn', c.n); k.appendChild(n);
      const b = h('div', 'rb'); b.appendChild(h('b', '', c.name)); b.appendChild(h('span', '', c.about));
      const p = h('div', 'bar'); const f = h('i'); f.style.width = Math.round(100 * c.done / (c.count || 1)) + '%'; p.appendChild(f); b.appendChild(p);
      b.appendChild(h('small', '', c.open ? `${c.done} / ${c.count} boards · ${c.gold} gold` : c.why)); k.appendChild(b);
      if (c.open) k.addEventListener('click', () => cb.pickRun(c.n)); list.appendChild(k); }
    e.appendChild(list); show('runs'); };

  // ---- levels: the 23 boards of a run as burnt numbers with their medal; shut ones are dim
  S.levels = (rn, name, boards) => { const e = scr.levels; e.innerHTML = ''; head(e, `Run ${rn} · ${name}`, 'runs'); const g = h('div', 'grid');
    boards.forEach((b, i) => { const c = h('div', 'cell' + (b.open ? '' : ' shut') + (b.here ? ' here' : '')); c.appendChild(h('b', '', i + 1)); c.appendChild(medalDot(b.medal)); c.appendChild(h('small', '', b.best ? t2(b.best) : b.open ? '' : '·'));
      if (b.open) c.addEventListener('click', () => cb.pickLevel(rn, i)); g.appendChild(c); });
    e.appendChild(g); e.appendChild(h('p', 'hint', 'Finish a board to open the next.')); show('levels'); };

  // ---- records: your best on every board of a run, the medal, and where it sits among players
  S.records = (tabs, rn, rows, tally, scope) => { const e = scr.records; e.innerHTML = ''; head(e, 'Records', 'title');
    const tb = h('div', 'tabs'); for (const t of tabs) { const s = btn(t.n === rn ? 'tab on' : 'tab', 'Run ' + t.n, () => t.open && cb.records(t.n, scope)); if (!t.open) s.disabled = true; tb.appendChild(s); } e.appendChild(tb);
    const sc = h('div', 'tabs small'); for (const s of ['Mine', 'City', 'Country', 'World']) sc.appendChild(btn(s === scope ? 'tab on' : 'tab', s, () => cb.records(rn, s))); e.appendChild(sc);
    if (scope !== 'Mine') { const p = h('div', 'empty'); p.appendChild(h('b', '', `${scope} boards are not online yet`)); p.appendChild(h('span', '', 'Only your own best times are kept, on this phone. Ranking against other players needs the online boards, which come later.')); e.appendChild(p); show('records'); return; }
    const sum = h('div', 'sum'); sum.appendChild(h('b', '', tally.total ? t2(tally.total) + ' s' : `${tally.done} / ${rows.length}`)); sum.appendChild(h('span', '', tally.total ? 'run time, sum of your bests' : 'boards finished'));
    const md = h('div', 'mds'); for (const m of [5, 4, 3, 2]) { const x = h('span'); x.appendChild(medalDot(m)); x.appendChild(document.createTextNode(' ' + tally.medals[m])); md.appendChild(x); } sum.appendChild(md); e.appendChild(sum);
    const tbl = h('div', 'tbl'); rows.forEach((r, i) => { const w = h('div', 'tr' + (r.best ? '' : ' none')); w.appendChild(h('span', 'n', i + 1)); w.appendChild(medalDot(r.medal)); w.appendChild(h('span', 'nm', r.name)); w.appendChild(h('span', 't', t2(r.best))); w.appendChild(h('span', 'p', r.top || ''));
      w.addEventListener('click', () => r.open && cb.pickLevel(rn, i)); tbl.appendChild(w); }); e.appendChild(tbl);
    show('records'); };

  // ---- settings: every row reads and writes one setting through cb.set
  S.settings = (set, from, info) => { const e = scr.settings; e.innerHTML = ''; head(e, 'Settings', from); const box = h('div', 'list');
    const group = (t) => box.appendChild(h('h3', '', t));
    const pick = (label, k, opts) => { const r = h('div', 'opt'); r.appendChild(h('span', '', label)); const g = h('div', 'seg'); for (const [v, t] of opts) g.appendChild(btn(set[k] === v ? 'on' : '', t, () => { cb.set(k, v); S.settings(set, from, info); })); r.appendChild(g); box.appendChild(r); };
    const slide = (label, k, a, b, st, fmt) => { const r = h('div', 'opt'); r.appendChild(h('span', '', label)); const w = h('div', 'sl'); const i = h('input'); i.type = 'range'; i.min = a; i.max = b; i.step = st; i.value = set[k]; const o = h('em', '', fmt(set[k]));
      i.addEventListener('input', () => { o.textContent = fmt(+i.value); cb.set(k, +i.value); }); w.appendChild(i); w.appendChild(o); r.appendChild(w); box.appendChild(r); };
    const yes = (label, k) => pick(label, k, [[true, 'On'], [false, 'Off']]);
    group('Controls'); pick('Steer with', 'control', [['tilt', 'Tilt'], ['drag', 'Finger']]);
    slide('Tilt for full lean', 'sens', 20, 50, 1, (v) => v + '°');
    group('Sound and feel'); slide('Volume', 'sound', 0, 1, 0.05, (v) => Math.round(v * 100) + '%'); yes('Vibration (iPhone app)', 'haptics');
    group('Play'); yes('Speed (mm/s)', 'clock'); pick('Ghost', 'ghost', [['off', 'Off'], ['mine', 'Your best'], ['bot', 'Author bot']]);
    pick('Frame rate', 'saver', [[false, 'Smooth'], [true, 'Battery saver']]);
    if (set.openAll || /[?&]dev\b/.test(location.search)) { group('Testing'); yes('Open every board', 'openAll'); } /* a tester's switch: shown with ?dev, or while it is on so it can be turned off */
    /* no reset button (robert Dec 31: 'don't offer to reset at all'): records, wear and the ball are for good */
    box.appendChild(h('p', 'hint', info)); e.appendChild(box); show('settings'); };

  // ---- loading: the next board's name and targets while it is built
  S.loading = (a) => { const e = scr.loading; e.innerHTML = ''; e.appendChild(h('h2', '', a.name)); const l = h('div', 'lline'); l.appendChild(h('i')); e.appendChild(l); show('loading'); };

  // ---- a run's title card: 1.6 s, a tap skips it
  S.card1 = (run, word, done) => { const e = scr.card1; e.innerHTML = ''; e.appendChild(h('small', '', run)); e.appendChild(h('h1', '', word)); let t = 0; const end = () => { if (!t) return; clearTimeout(t); t = 0; done(); }; t = setTimeout(end, 1600); e.onclick = end; show('card1'); };

  // ---- pause: over the stopped board
  S.pause = (label) => { const e = scr.pause; e.innerHTML = ''; const w = h('div', 'tilt'); const m = h('nav', 'menu'); m.appendChild(h('small', 'lbl', label));
    m.appendChild(btn('mi', 'Resume', () => cb.resume())); m.appendChild(btn('mi', 'Restart', () => cb.restart())); m.appendChild(btn('mi', 'Boards', () => cb.quit('levels')));
    m.appendChild(btn('mi', 'Settings', () => cb.go('settings', 'pause'))); m.appendChild(btn('mi', 'Main menu', () => cb.quit('title'))); w.appendChild(m); e.appendChild(w); e.onclick = (ev) => { if (ev.target.closest('button')) return; if (ev.clientX > innerWidth / 2) cb.resume(); }; /* a touch anywhere on the right half resumes (robert Dec 31) */ show('pause'); };

  // ---- result: the time, the medal, how it compares, and the one-tap retry
  S.result = (a) => { const e = scr.result; e.innerHTML = ''; const c = h('div', 'card');
    c.appendChild(h('small', '', a.label)); const t = h('div', 'time', t2(a.t)); t.appendChild(h('span', '', ' s')); c.appendChild(t);
    const m = h('div', 'medal'); m.appendChild(medalDot(a.got)); m.appendChild(h('b', '', a.got >= 2 ? MEDALS[a.got] : a.got === 5 ? 'author' : 'finished')); c.appendChild(m);
    if (a.isBest && a.was) c.appendChild(h('p', 'nb', `new best · ${(a.t - a.was).toFixed(2).replace('-', '−')} s`)); else if (a.isBest) c.appendChild(h('p', 'nb', 'first finish')); else c.appendChild(h('p', 'sub', `best ${t2(a.best)} · +${(a.t - a.best).toFixed(2)} s`));
    if (a.nextMedal) c.appendChild(h('p', 'sub', a.nextMedal));
    if (a.runSum) c.appendChild(h('p', 'sub', `run ${t2(a.runSum)} s, sum of your bests` + (a.runWas && a.runWas - a.runSum > 0.0005 ? ` · −${(a.runWas - a.runSum).toFixed(2)} s` : '')));
    const go = rateRow(c, a.rate); /* friends' play-test rating (shell/feedback.js): sent on Send, or on leaving the card */
    const r = h('div', 'row2'); r.appendChild(btn('mid', 'Roll again', () => { go(); cb.again(); })); r.appendChild(btn('big', a.nextLabel === 'Next' ? 'Next level' : a.nextLabel, () => { go(); cb.next(); })); /* robert Dec 30 8:58 PM: 'i don't like the bronze buttons': back to the 5 PM look (shell/bronze.js kept, unused) */ c.appendChild(r);
    if (a.nextLabel !== 'Boards') c.appendChild(btn('link', 'Boards', () => { go(); cb.quit('levels'); })); e.appendChild(c); show('result'); };

  // ---- end of run: the run's total and medals; what it opens
  S.runend = (a) => { const e = scr.runend; e.innerHTML = ''; const c = h('div', 'card'); c.appendChild(h('small', '', `Run ${a.rn} · ${a.name}`)); c.appendChild(h('h2', '', 'Run complete'));
    c.appendChild(h('div', 'time', t2(a.total))); c.appendChild(h('p', 'sub', 'sum of your best times' + (a.gain > 0.0005 ? ` · −${a.gain.toFixed(2)} s` : '')));
    const md = h('div', 'mds'); for (const m of [5, 4, 3, 2]) { const x = h('span'); x.appendChild(medalDot(m)); x.appendChild(document.createTextNode(' ' + a.medals[m])); md.appendChild(x); } c.appendChild(md);
    if (a.opens) c.appendChild(h('p', 'nb', a.opens)); c.appendChild(btn('big', a.opensRun ? 'Run ' + (a.rn + 1) : 'Continue', () => (a.opensRun ? cb.nextRun() : cb.go('title')))); e.appendChild(c); show('runend'); };

  return S;
}
