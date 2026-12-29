// The road page: the first follow-camera prototype (doc "Daedalus: the runs", prototype 1). One grey road, one camera system.
// Address: ?bot (the bot drives), ?h=0..1 (hold a height), ?mode=ball|road, ?at=mm (start further along), ?manual&auto (tests step by hand).
import { buildRoad, ROADS, CELLS } from './track.js';
import { makeRallyRun, restartRally, rallyAdvance, rallyTick, makeRallyBot, RALLY } from './rally.js';
import { TILT_MAX } from '../rules/run.js';
import { makeRoadRun, restart, respawn, advance, tick, place, STEP } from './roadRun.js';
import { makeCam } from './cam.js';
import { makeRoadBot } from './bot.js';
import { makeView } from './view.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeMusic } from './music.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const RID = ROADS[Q.get('road')] ? Q.get('road') : '4', road = buildRoad(ROADS[RID], CELLS[RID] || 2), RAL = road.S[1].sec === 'rally', run = RAL ? makeRallyRun(road) : makeRoadRun(road), view = makeView($('view'), road), cam = makeCam(run), tilt = makeTilt((s) => { $('status').textContent = s; });
const bot = !Q.has('bot') ? null : RAL ? makeRallyBot(road, {}) : makeRoadBot(road, { track: +Q.get('bot') || 1400 });
const KH = 'road-h-v3', KM = 'road-mode-v3', sound = makeSound(), music = makeMusic(RAL ? 140 : 120); let shown = 0; /* robert on road 1: 'low camera, ball' = the defaults now */
const opt = { mode: Q.get('mode') || localStorage.getItem(KM) || 'ball', height: Q.has('h') ? +Q.get('h') : (localStorage.getItem(KH) || 'auto') === 'auto' ? null : +localStorage.getItem(KH) }; /* auto on the ride = low, rising a little with speed */
const say = (s) => { $('msg').textContent = s || ''; $('msg').classList.toggle('on', !!s); };
function chips() { document.querySelectorAll('[data-h]').forEach((e) => e.classList.toggle('on', e.dataset.h === (opt.height == null ? 'auto' : String(opt.height)))); document.querySelectorAll('[data-m]').forEach((e) => e.classList.toggle('on', e.dataset.m === opt.mode)); document.querySelectorAll('[data-r]').forEach((e) => e.classList.toggle('on', e.dataset.r === RID)); if (opt.height != null) $('hs').value = opt.height; }
$('hud').addEventListener('pointerdown', (e) => e.stopPropagation()); // a tap on a setting is not a tilt
document.querySelectorAll('[data-h]').forEach((e) => { e.onclick = () => { opt.height = e.dataset.h === 'auto' ? null : +e.dataset.h; localStorage.setItem(KH, e.dataset.h); chips(); }; });
document.querySelectorAll('[data-m]').forEach((e) => { e.onclick = () => { opt.mode = e.dataset.m; localStorage.setItem(KM, opt.mode); chips(); }; });
document.querySelectorAll('[data-r]').forEach((e) => { e.onclick = () => { if (e.dataset.r !== RID) { Q.set('road', e.dataset.r); location.search = Q.toString(); } }; });
$('hs').oninput = () => { opt.height = +$('hs').value; localStorage.setItem(KH, opt.height); chips(); };
let started = false, endT = 0, eye = null, best = +localStorage.getItem('road-best-' + RID) || 0;
const go = () => { if (RAL) { restartRally(run); cam.snap(run); endT = 0; rec = []; lights(0); $('btn').textContent = 'HOLD'; $('card').classList.remove('on'); $('delta').className = ''; $('call').className = ''; return; } restart(run); if (+Q.get('at')) { place(run, Math.min(road.length - 20, +Q.get('at'))); while (run.cp + 1 < road.cps.length && road.cps[run.cp + 1] <= run.prog) run.cp++; } cam.snap(run); say(''); endT = 0; };
$('retry').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (started) go(); }); // one tap, same corner, always live
$('gear').addEventListener('pointerdown', (e) => { e.stopPropagation(); document.body.classList.toggle('set'); });
$('go').onclick = async () => { sound.unlock(); if (!Q.has('quiet')) music.unlock(); await tilt.ask(); started = true; $('start').style.display = 'none'; go(); };
addEventListener('resize', () => view.resize());
chips();

let last = performance.now();
// rally: one button and the left/right tilt
let held = false, steerS = 0, rec = [], ghost = null, bestSplits = null, recN = 0;
// The author is the bot that drifts every tight bend and never touches a wall, with single dashes only: a player who charges double dashes can beat it.
// medals come from the author bot's own run on this road under today's rules, so they move with every change of the rules. All four are open from the first run
const MEDALS = []; let authorT = 0;
const medalOf = (t) => MEDALS.find((m) => t <= m.t) || null, fmt = (t) => t.toFixed(2);
const medalRow = (el, t) => { el.innerHTML = ''; for (const m of MEDALS.slice().reverse()) { const sp = document.createElement('span'), i = document.createElement('i'); i.style.background = m.col; sp.append(i, m.name + ' ' + fmt(m.t)); if (t && t <= m.t) { sp.className = 'got'; sp.style.color = m.col; } el.append(sp); } };
const pulse = (el, cls) => { el.className = ''; void el.offsetWidth; el.className = 'on ' + (cls || ''); };
const call = (s, cls) => { $('call').textContent = s; pulse($('call'), cls); };
if (RAL) { document.body.classList.add('rally'); tilt.full = 28; $('how').textContent = 'Hold the button: the ball spins up, three red lamps. Let go on green. Tilt the phone left and right to steer. The button is then the brake: hold it with the phone tilted to drift, wiggle to charge a dash, let go to fire it. Walls cost time. Sound on (ring switch not on silent).';
  { const r = makeRallyRun(road), bt = makeRallyBot(road, {}); let n = 0; while (r.state !== 'won' && n++ < 240 * 120) { r.events.length = 0; const [st, b] = bt.input(r); rallyTick(r, st, b); r.fx.length = 0; } authorT = r.t;
    MEDALS.push({ name: 'AUTHOR', t: authorT, col: '#57c08a' }, { name: 'GOLD', t: authorT * 1.08, col: '#f0c14b' }, { name: 'SILVER', t: authorT * 1.2, col: '#d5dae0' }, { name: 'BRONZE', t: authorT * 1.4, col: '#d08a4e' }); }
  try { ghost = JSON.parse(localStorage.getItem('rally-ghost-' + RID) || 'null'); bestSplits = JSON.parse(localStorage.getItem('rally-splits-' + RID) || 'null'); } catch (e) { ghost = null; }
  medalRow($('medals0'), best); view.line(ghost);
  const B = $('btn'), again = () => { if (run.state === 'won' && performance.now() - endT > 350) go(); }, dn = (e) => { again(); held = true; B.classList.add('down'); e.preventDefault(); e.stopPropagation(); }, upp = () => { held = false; B.classList.remove('down'); };
  B.addEventListener('pointerdown', (e) => { try { B.setPointerCapture(e.pointerId); } catch (err) { /* older Safari */ } dn(e); }); B.addEventListener('pointerup', upp); B.addEventListener('pointercancel', upp); B.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  $('card').addEventListener('pointerdown', again); // the finish card: any tap = again
  addEventListener('keydown', (e) => { if (e.key === ' ') { if (!e.repeat) again(); held = true; B.classList.add('down'); e.preventDefault(); } if (e.key === 'r') go(); }); addEventListener('keyup', (e) => { if (e.key === ' ') upp(); }); }
const lights = (n) => { const L = $('lights'); L.classList.toggle('on', n > 0); [...L.children].forEach((e, i) => { e.className = n >= 3 ? 'g' : i < n ? 'r' : ''; }); };
const steerIn = () => { const tx = tilt.read()[0], u = Math.min(1, Math.abs(tx) / TILT_MAX); return Math.sign(tx) * Math.pow(u, 0.55); }; // the tilt curve of the maze undone: steering grows evenly with the phone's lean, full at 28 degrees
function rallyFx(now) { const b = run.ball;
  for (const e of run.fx) {
    if (e.kind === 'smoke') for (const sd of [-1, 1]) { const o = (7 + Math.random() * 3) * sd; view.puff(b.p.x - run.dz * o - run.dx * 3, 1.5, b.p.z + run.dx * o - run.dz * 3, 0xe9eaec, 3 + 2 * run.rev, 0.7, -run.dz * sd * 26 - run.dx * 24 * run.rev, 9, run.dx * sd * 26 - run.dz * 24 * run.rev, 1.5); } // smoke leaves at the ball's two sides and behind them, never over the ball
    else if (e.kind === 'light') { lights(e.n); music.beep(false); }
    else if (e.kind === 'green') { lights(3); music.beep(true); $('btn').textContent = 'GO!'; }
    else if (e.kind === 'stall') { lights(0); call('TOO SOON', 'bad'); }
    else if (e.kind === 'go') { $('btn').textContent = 'DRIFT'; if (e.perfect) { call('PERFECT LAUNCH', 'gold'); pulse($('edge')); music.dash(1); } else if (e.late) call('LATE START', 'bad'); for (let i = 0; i < 10; i++) view.puff(b.p.x + (Math.random() - 0.5) * 14, 3, b.p.z + (Math.random() - 0.5) * 14, 0xf2f2f2, 7, 0.9, (Math.random() - 0.5) * 60, 20, (Math.random() - 0.5) * 60, 2.5); }
    else if (e.kind === 'spark') view.puff(b.p.x - run.dx * 4, 1.5, b.p.z - run.dz * 4, e.stage === 2 ? 0xfff0b0 : e.stage === 1 ? 0xff8a2a : 0xe6ddd0, e.stage === 2 ? 9 : e.stage ? 7 : 6, e.stage ? 0.35 : 0.5, -run.dx * 80 + (Math.random() - 0.5) * 60, 14, -run.dz * 80 + (Math.random() - 0.5) * 60, 1.2); // a drift's charge reads from the sparks alone: pale, then orange, then white-gold
    else if (e.kind === 'stage') { music.clean(e.stage * 3, e.stage === 2); }
    else if (e.kind === 'dash') { music.dash(e.stage); call(e.stage === 2 ? 'DOUBLE DASH' : 'DASH', e.stage === 2 ? 'gold' : 'hot'); pulse($('edge')); for (let i = 0; i < 8; i++) view.puff(b.p.x, 3, b.p.z, e.stage === 2 ? 0xfff0b0 : 0xff8a2a, 8, 0.5, -run.dx * 200 + (Math.random() - 0.5) * 80, 10, -run.dz * 200 + (Math.random() - 0.5) * 80, 2); }
    else if (e.kind === 'split') { const D = $('delta'), bst = bestSplits && bestSplits[e.i]; if (bst != null) { const d = e.t - bst; D.textContent = (d <= 0 ? '-' : '+') + Math.abs(d).toFixed(2); pulse(D, d <= 0 ? 'up' : 'dn'); } else { D.textContent = e.t.toFixed(2); pulse(D); } music.clean(4 + e.i * 2, true); }
    else if (e.kind === 'knock') { pulse($('edge'), 'red'); for (let i = 0; i < 5; i++) view.puff(b.p.x, 3, b.p.z, 0xe6c79a, 5, 0.4, (Math.random() - 0.5) * 120, 30, (Math.random() - 0.5) * 120, 1.5); }
    else if (e.kind === 'bang') { music.bang(e.speed); } else if (e.kind === 'clean' || e.kind === 'perfect') { music.clean(e.combo, e.kind === 'perfect'); if (e.kind === 'perfect') call('PERFECT' + (e.combo > 1 ? ' x' + e.combo : ''), 'gold'); else if (e.combo > 1) call('CLEAN x' + e.combo, ''); } }
  run.fx.length = 0;
  if (run.state === 'play' && run.t > 0.7 && $('lights').classList.contains('on')) lights(0);
  const B = $('btn'); B.classList.toggle('s1', run.stage === 1); B.classList.toggle('s2', run.stage === 2);
  if (run.state === 'play') while (rec.length / 2 < run.t * 30) rec.push(Math.round(b.p.x), Math.round(b.p.z)); // the ball's place 30 times a second of race time, whatever the frame rate: the ghost
  if (ghost && run.state === 'play') { const i = Math.floor(run.t * 30) * 2; view.ghost(i + 1 < ghost.length ? ghost[i] : null, ghost[i + 1], b.r); } else view.ghost(null); }
let recT = 0;
function step(dt) {
  if (RAL) { let st, bt, evs; if (bot) { evs = run.events; evs.length = 0; run.acc += Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.05)); while (run.acc >= STEP) { run.acc -= STEP; [st, bt] = bot.input(run); rallyTick(run, st, bt); } } /* the bot decides at every step of the rules, so it drives the same at any frame rate */ else { steerS += (steerIn() - steerS) * Math.min(1, dt * 18); st = steerS; bt = held; evs = rallyAdvance(run, dt, st, bt); }
    const t0 = run.t; eye = cam.update(run, dt, opt); sound.frame(run, evs, dt); recT += run.t - t0; rallyFx(performance.now()); view.tick(dt); music.frame(run.state === 'grid' ? 0.2 * run.rev : run.flow.level, run.state !== 'won'); return; }
  let wx = 0, wz = 0; if (bot && run.state === 'play') [wx, wz] = bot.tilt(run); else if (run.state === 'play') { const [tx, tz] = tilt.read(); [wx, wz] = cam.turn(tx, tz); }
  const evs = advance(run, dt, wx, wz); eye = cam.update(run, dt, opt); sound.frame(run, evs, dt);
  for (const e of run.fx) { if (e.kind === 'bang') { music.bang(e.speed); tag('', 0); } else { music.clean(e.combo, e.kind === 'perfect'); tag((e.kind === 'perfect' ? 'PERFECT' : 'clean') + (e.combo > 1 ? '  x' + e.combo : ''), e.kind === 'perfect' ? 2 : 1); } } run.fx.length = 0;
  music.frame(run.flow.level, run.state === 'play');
}
const tag = (s, k) => { const e = $('tag'); e.textContent = s; e.className = k ? (k === 2 ? 'on gold' : 'on') : ''; shown = performance.now(); };
function finish(now) { const prev = best, m = medalOf(run.t); let fresh = false;
  if (!bot && (!best || run.t < best)) { fresh = true; best = run.t; localStorage.setItem('road-best-' + RID, best); ghost = rec.slice(); bestSplits = run.splits.slice(); view.line(ghost); try { localStorage.setItem('rally-ghost-' + RID, JSON.stringify(ghost)); localStorage.setItem('rally-splits-' + RID, JSON.stringify(bestSplits)); } catch (e) { /* no room: the ghost lives for this visit only */ } }
  $('ctime').textContent = fmt(run.t); const cd = $('cdelta'); if (prev) { const d = run.t - prev; cd.textContent = (d <= 0 ? '-' : '+') + Math.abs(d).toFixed(2); cd.className = 'dl ' + (d <= 0 ? 'up' : 'dn'); } else { cd.textContent = bot ? 'THE AUTHOR' : 'FIRST TIME'; cd.className = 'dl'; }
  const st = $('stamp'), nx = MEDALS.slice().reverse().find((q) => run.t > q.t && (!m || q.t < m.t)); st.className = m ? '' : 'none'; st.style.background = m ? m.col : ''; st.style.color = m ? '' : ''; st.innerHTML = ''; { const a = document.createElement('span'), c = document.createElement('b'); a.textContent = m ? m.name : 'NO MEDAL'; c.textContent = m ? 'MEDAL' : nx ? 'BRONZE ' + fmt(nx.t) : ''; st.append(a, c); }
  medalRow($('medals'), run.t); $('stats').textContent = `clean bends ${run.flow.clean} of ${run.flow.bends.length}  ·  dashes ${run.dashes}  ·  knocks ${run.hits}  ·  top ${(run.top / 1000).toFixed(2)} m/s` + (fresh && prev ? '  ·  new best' : '');
  $('btn').textContent = 'AGAIN'; void $('card').offsetWidth; $('card').classList.add('on'); medalRow($('medals0'), best); }
function hud(now) {
  const b = run.ball, sp = Math.hypot(b.v.x, b.v.z);
  if (RAL) { $('time').textContent = fmt(run.state === 'grid' ? 0 : run.t); const nx = MEDALS.slice().reverse().find((m) => !best || best > m.t), T = $('target'); const want = run.state === 'grid' && best ? 'BEST ' + fmt(best) : nx ? nx.name + ' ' + fmt(nx.t) : 'BEST ' + fmt(best); if (T.dataset.s !== want) { T.dataset.s = want; T.innerHTML = ''; if (nx && !want.startsWith('BEST')) { const i = document.createElement('i'); i.style.background = nx.col; T.append(i); } T.append(want); }
    $('rflow').style.width = (run.flow.level * 100).toFixed(1) + '%'; const S = $('speed'), sv = (sp / 1000).toFixed(2); if (S.dataset.s !== sv) { S.dataset.s = sv; S.innerHTML = ''; const u = document.createElement('small'); u.textContent = 'M/S'; S.append(sv, u); }
    if (run.state === 'won' && !endT) { endT = now; finish(now); } if (endT && bot && now - endT > 4000) go(); return; }
  if (run.state === 'play') $('clock').textContent = run.t.toFixed(2) + ' s   ' + Math.round(sp) + ' mm/s   h ' + eye.h.toFixed(2);
  $('flow').style.width = (run.flow.level * 100).toFixed(1) + '%'; if (shown && now - shown > 1300) { $('tag').className = ''; shown = 0; }
  if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; if (run.state === 'won') { if (!bot && (!best || run.t < best)) { best = run.t; localStorage.setItem('road-best-' + RID, best); } say(run.t.toFixed(2) + ' s\ncorridor ' + (run.split || 0).toFixed(2) + '  track ' + (run.t - (run.split || 0)).toFixed(2) + '\nbends clean ' + run.flow.clean + ' of ' + run.flow.bends.length + '  perfect ' + run.flow.perfect + '\ntop ' + Math.round(run.top) + ' mm/s  knocks ' + run.hits + (best ? '\nbest ' + best.toFixed(2) : '')); } }
  if (endT && run.state === 'lost' && now - endT > 900) { respawn(run); cam.snap(run); endT = 0; }
  if (endT && run.state === 'won' && now - endT > 5000) go();
}
function frame(now) { const dt = (now - last) / 1000; last = now; step(dt); hud(now); view.frame(run, eye); if (!Q.has('manual')) requestAnimationFrame(frame); }
eye = cam.update(run, 0, opt); view.frame(run, eye);
// for tests and the Mac check: step and draw by hand
window.D = { run, road, cam, view, opt, bot, STEP, music, sound, RALLY, MEDALS, get author() { return authorT; }, mkBot: () => makeRallyBot(road, {}), get eye() { return eye; }, start: () => { started = true; $('start').style.display = 'none'; go(); },
  steps: (n, tx = 0, tz = 0) => { if (RAL) { for (let i = 0; i < n; i++) { run.events.length = 0; const [st, bt] = bot ? bot.input(run) : [tx, !!tz]; rallyTick(run, st, bt); if (i % 4 === 3) { eye = cam.update(run, 4 * STEP, opt); rallyFx(performance.now()); view.tick(4 * STEP); } } return; } for (let i = 0; i < n; i++) { let wx, wz; if (bot && run.state === 'play') [wx, wz] = bot.tilt(run); else [wx, wz] = cam.turn(tx, tz); run.events.length = 0; tick(run, wx, wz); if (run.state === 'lost') { respawn(run); cam.snap(run); } if (i % 4 === 3) eye = cam.update(run, 4 * STEP, opt); } run.fx.length = 0; },
  draw: () => { hud(performance.now()); view.frame(run, eye); }, map: () => view.map() };
if (Q.has('auto')) window.D.start();
if (!Q.has('manual')) requestAnimationFrame(frame);
