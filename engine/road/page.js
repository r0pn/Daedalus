// The road page: the first follow-camera prototype (doc "Daedalus: the runs", prototype 1). One grey road, one camera system.
// Address: ?bot (the bot drives), ?h=0..1 (hold a height), ?mode=ball|road, ?at=mm (start further along), ?manual&auto (tests step by hand).
import { buildRoad, ROADS } from './track.js';
import { makeRoadRun, restart, respawn, advance, tick, place, STEP } from './roadRun.js';
import { makeCam } from './cam.js';
import { makeRoadBot } from './bot.js';
import { makeView } from './view.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeMusic } from './music.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const RID = ROADS[Q.get('road')] ? Q.get('road') : '3', road = buildRoad(ROADS[RID]), run = makeRoadRun(road), view = makeView($('view'), road), cam = makeCam(run), tilt = makeTilt((s) => { $('status').textContent = s; });
const bot = Q.has('bot') ? makeRoadBot(road, { track: +Q.get('bot') || 1400 }) : null;
const KH = 'road-h-v3', KM = 'road-mode-v3', sound = makeSound(), music = makeMusic(); let shown = 0; /* robert on road 1: 'low camera, ball' = the defaults now */
const opt = { mode: Q.get('mode') || localStorage.getItem(KM) || 'ball', height: Q.has('h') ? +Q.get('h') : (localStorage.getItem(KH) || 'auto') === 'auto' ? null : +localStorage.getItem(KH) }; /* auto on the ride = low, rising a little with speed */
const say = (s) => { $('msg').textContent = s || ''; $('msg').classList.toggle('on', !!s); };
function chips() { document.querySelectorAll('[data-h]').forEach((e) => e.classList.toggle('on', e.dataset.h === (opt.height == null ? 'auto' : String(opt.height)))); document.querySelectorAll('[data-m]').forEach((e) => e.classList.toggle('on', e.dataset.m === opt.mode)); document.querySelectorAll('[data-r]').forEach((e) => e.classList.toggle('on', e.dataset.r === RID)); if (opt.height != null) $('hs').value = opt.height; }
$('hud').addEventListener('pointerdown', (e) => e.stopPropagation()); // a tap on a setting is not a tilt
document.querySelectorAll('[data-h]').forEach((e) => { e.onclick = () => { opt.height = e.dataset.h === 'auto' ? null : +e.dataset.h; localStorage.setItem(KH, e.dataset.h); chips(); }; });
document.querySelectorAll('[data-m]').forEach((e) => { e.onclick = () => { opt.mode = e.dataset.m; localStorage.setItem(KM, opt.mode); chips(); }; });
document.querySelectorAll('[data-r]').forEach((e) => { e.onclick = () => { if (e.dataset.r !== RID) { Q.set('road', e.dataset.r); location.search = Q.toString(); } }; });
$('hs').oninput = () => { opt.height = +$('hs').value; localStorage.setItem(KH, opt.height); chips(); };
let started = false, endT = 0, eye = null, best = +localStorage.getItem('road-best-' + RID) || 0;
const go = () => { restart(run); if (+Q.get('at')) { place(run, Math.min(road.length - 20, +Q.get('at'))); while (run.cp + 1 < road.cps.length && road.cps[run.cp + 1] <= run.prog) run.cp++; } cam.snap(run); say(''); endT = 0; };
$('again').onclick = () => { if (started) go(); };
$('go').onclick = async () => { sound.unlock(); if (!Q.has('quiet')) music.unlock(); await tilt.ask(); started = true; $('start').style.display = 'none'; go(); };
addEventListener('resize', () => view.resize());
chips();

let last = performance.now();
function step(dt) {
  let wx = 0, wz = 0; if (bot && run.state === 'play') [wx, wz] = bot.tilt(run); else if (run.state === 'play') { const [tx, tz] = tilt.read(); [wx, wz] = cam.turn(tx, tz); }
  const evs = advance(run, dt, wx, wz); eye = cam.update(run, dt, opt); sound.frame(run, evs, dt);
  for (const e of run.fx) { if (e.kind === 'bang') { music.bang(e.speed); tag('', 0); } else { music.clean(e.combo, e.kind === 'perfect'); tag((e.kind === 'perfect' ? 'PERFECT' : 'clean') + (e.combo > 1 ? '  x' + e.combo : ''), e.kind === 'perfect' ? 2 : 1); } } run.fx.length = 0;
  music.frame(run.flow.level, run.state === 'play');
}
const tag = (s, k) => { const e = $('tag'); e.textContent = s; e.className = k ? (k === 2 ? 'on gold' : 'on') : ''; shown = performance.now(); };
function hud(now) {
  const b = run.ball, sp = Math.hypot(b.v.x, b.v.z);
  if (run.state === 'play') $('clock').textContent = run.t.toFixed(2) + ' s   ' + Math.round(sp) + ' mm/s   h ' + eye.h.toFixed(2);
  $('flow').style.width = (run.flow.level * 100).toFixed(1) + '%'; if (shown && now - shown > 1300) { $('tag').className = ''; shown = 0; }
  if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; if (run.state === 'won') { if (!bot && (!best || run.t < best)) { best = run.t; localStorage.setItem('road-best-' + RID, best); } say(run.t.toFixed(2) + ' s\ncorridor ' + (run.split || 0).toFixed(2) + '  track ' + (run.t - (run.split || 0)).toFixed(2) + '\nbends clean ' + run.flow.clean + ' of ' + run.flow.bends.length + '  perfect ' + run.flow.perfect + '\ntop ' + Math.round(run.top) + ' mm/s  knocks ' + run.hits + (best ? '\nbest ' + best.toFixed(2) : '')); } }
  if (endT && run.state === 'lost' && now - endT > 900) { respawn(run); cam.snap(run); endT = 0; }
  if (endT && run.state === 'won' && now - endT > 5000) go();
}
function frame(now) { const dt = (now - last) / 1000; last = now; step(dt); hud(now); view.frame(run, eye); if (!Q.has('manual')) requestAnimationFrame(frame); }
eye = cam.update(run, 0, opt); view.frame(run, eye);
// for tests and the Mac check: step and draw by hand
window.D = { run, road, cam, view, opt, bot, STEP, music, sound, get eye() { return eye; }, start: () => { started = true; $('start').style.display = 'none'; go(); },
  steps: (n, tx = 0, tz = 0) => { for (let i = 0; i < n; i++) { let wx, wz; if (bot && run.state === 'play') [wx, wz] = bot.tilt(run); else [wx, wz] = cam.turn(tx, tz); run.events.length = 0; tick(run, wx, wz); if (run.state === 'lost') { respawn(run); cam.snap(run); } if (i % 4 === 3) eye = cam.update(run, 4 * STEP, opt); } run.fx.length = 0; },
  draw: () => { hud(performance.now()); view.frame(run, eye); }, map: () => view.map() };
if (Q.has('auto')) window.D.start();
if (!Q.has('manual')) requestAnimationFrame(frame);
