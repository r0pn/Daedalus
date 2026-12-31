// Run 4 inside the game (?from=game): the rally page dressed as the game's own screens, so the jump has no seam
// (studio item 3, Dec 30). Same font, bronze-on-dark bands, HUD top left with the pause button, the run's title card,
// the game's result card (time, medal, the next medal's time, Again / Next), a pause list whose Main menu goes home,
// and a 160 ms fade to black at every page change. Look and words only: the rules, camera and view are untouched.
// Tracks load in place (the page's load(n)): this file reads the current track through o.cur() and never caches it.
import { bronze } from '../../shell/bronze.js';
const word = (n) => n.replace(/\s*\d+$/, '') || 'Track';
const fadeTo = (url, next = '') => { try { sessionStorage.setItem('daedalus-next', next); } catch (e) {} const f = document.getElementById('gfade'); if (next) { f.innerHTML = ''; const h = document.createElement('h2'); h.textContent = next; f.appendChild(h); const l = document.createElement('div'); l.className = 'lline'; l.appendChild(document.createElement('i')); f.appendChild(l); } f.style.transition = 'opacity .16s'; f.style.opacity = 1; setTimeout(() => { location.href = url; }, 170); };

export function inGame(o) {
  const { GEN4, save, retry, setPaused, start, drop, load, sound } = o, $ = (id) => document.getElementById(id), body = document.body; body.classList.add('ingame');
  const nameOf = (k) => `Board ${k} · ${word((GEN4[k - 1] && GEN4[k - 1].name) || 'Rally')}`, name = () => nameOf(o.cur().gi);
  const el = (tag, cls, text, host = body) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; host.appendChild(e); return e; };
  const btn = (cls, text, on, host) => { const b = el('button', cls, text, host); b.addEventListener('click', (e) => { e.stopPropagation(); on(); }); return b; };
  // arrival: black, fading out
  const fade = el('div', '', null); fade.id = 'gfade'; { const pre = document.getElementById('pre'); if (pre) pre.remove(); } requestAnimationFrame(() => requestAnimationFrame(() => { fade.style.transition = 'opacity .16s'; fade.style.opacity = 0; }));
  // HUD: pause, board name, time (the page's own time element moves in)
  const hud = el('div', 'ghud'), pz = btn('gpz', '', () => pause(true), hud); pz.setAttribute('aria-label', 'Pause'); const ht = el('div', 'ght', null, hud), chip = el('div', 'gchip', '', ht); ht.appendChild($('time'));
  // before each track: the run's title card (track 1) or the board's name; a tap drops in (the first tap also lets iPhone ask for tilt)
  let card = null, first = true;
  function showCard() { const gi = o.cur().gi; chip.textContent = name(); if (card) card.remove(); const c = card = el('section', 'gcard1');
    if (gi === 1) { el('small', '', 'RUN 4', c); el('h1', '', 'RALLY', c); } else el('h2', '', name(), c); el('p', '', 'Tap to drop in', c);
    c.addEventListener('click', () => { c.style.opacity = 0; setTimeout(() => c.remove(), 170); card = null; if (first) { first = false; start(); } else drop(); }); }
  // pause list over the stopped track
  const pl = el('section', 'gpause'), nav = el('nav', '', null, pl), lbl = el('small', 'glbl', '', nav);
  btn('gmi', 'Resume', () => pause(false), nav); btn('gmi', 'Restart', () => { pause(false); retry(); }, nav); btn('gmi', 'Boards', () => fadeTo('game.html?screen=levels&run=4'), nav);
  btn('gmi', 'Settings', () => fadeTo('game.html?screen=settings&run=4'), nav); btn('gmi', 'Main menu', () => fadeTo('game.html'), nav);
  const res = el('section', 'gres'), rc = el('div', 'gcard', null, res);
  function pause(on) { if (on && (res.classList.contains('on') || card)) return; lbl.textContent = 'Run 4 · ' + name(); pl.classList.toggle('on', on); setPaused(on); if (sound && sound.pause) sound.pause(on); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  // result: the game's card (the page's own #card stays hidden in the game: one finish card)
  const won = (t) => { const { GEN, gi, MED } = o.cur(), was = save.tally({ 4: GEN4 }, 4).total, r = save.finish(GEN.id, t, MED), now = save.tally({ 4: GEN4 }, 4).total, ord = [[2, 'Bronze', MED && MED.bronze], [3, 'Silver', MED && MED.silver], [4, 'Gold', MED && MED.gold], [5, 'Author', MED && MED.author]], nm = ord.find((x) => x[0] > r.got && x[2]);
    const NAMES = ['', 'Finished', 'Bronze', 'Silver', 'Gold', 'Author']; rc.innerHTML = ''; el('small', '', 'Run 4 · ' + name(), rc); const tm = el('div', 'gtime', t.toFixed(2), rc); el('span', '', ' s', tm);
    const md = el('div', 'gmedal', null, rc); el('i', 'gmd m' + r.got, null, md); el('b', '', NAMES[r.got], md);
    el('p', 'gnb', r.isBest ? (r.was ? `new best · ${(t - r.was).toFixed(2).replace('-', '−')} s` : 'first finish') : `best ${r.best.toFixed(2)} · +${(t - r.best).toFixed(2)} s`, rc); if (nm) el('p', 'gsub', `${nm[1]} at ${nm[2].toFixed(2)} s`, rc); try { sessionStorage.setItem('daedalus-gain', JSON.stringify({ run: 4, v: was && now ? was - now : 0 })); } catch (e) {} /* the run-complete screen shows it */ if (now) el('p', 'gsub', `run ${now.toFixed(2)} s, sum of your bests` + (was && was - now > 0.0005 ? ` · −${(was - now).toFixed(2)} s` : ''), rc);
    const row = el('div', 'grow2', null, rc); bronze(btn('', 'Roll again', () => { res.classList.remove('on'); retry(); }, row)).classList.add('dim');
    const last = gi >= GEN4.length, done = save.runDone({ 4: GEN4 }, 4);
    bronze(btn('', !last ? 'Next level' : done ? 'Finish run' : 'Boards', () => { if (!last) { res.classList.remove('on'); load(gi + 1); showCard(); } else fadeTo(done ? 'game.html?screen=runend&run=4' : 'game.html?screen=levels&run=4'); }, row));
    if (!last || done) btn('glink', 'Boards', () => fadeTo('game.html?screen=levels&run=4'), rc); res.classList.add('on'); };
  showCard();
  return { won, showCard };
}
