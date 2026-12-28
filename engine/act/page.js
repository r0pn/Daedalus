// The act lab page: the act slot and live ball size on their test boards (act/boards.js), and live size on any board.
// Address: ?board=N (1-based, the act boards), ?level=N plays a built-in board instead (no acts, size chips only),
// ?weather=..., ?bot (the bot drives the line through every act's worst case), ?naive (the bot drives as if the maze never acts),
// ?fixed (zone acts fire at fixed times instead, taken from a clean bot run: Hana's "fixed per level" against Kenji's "it reacts"),
// ?manual (no loop: tests step it by hand), ?auto (start at once).
import { ACT_BOARDS } from './boards.js';
import { BOARDS } from '../levels/boards.js';
import { checkLevel } from '../levels/check.js';
import { checkActs } from './check.js';
import { boardLevel, makeActs } from './acts.js';
import { setSize } from './size.js';
import { advanceActs, tickActs } from './step.js';
import { makeActView } from './actView.js';
import { fixedTimes } from './fixed.js';
import { makeRun, reset, start, STEP } from '../rules/run.js';
import { makeLife } from '../rules/life.js';
import { makeBot } from '../rules/bot.js';
import { makeStage } from './stage.js'; // lab copy with the eye hook (view/stage.js + st.frame(up, eye))
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { BOX } from '../core/board.js';
import { eyeFor } from './eye.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const PLAIN = Q.has('level'), LIST = PLAIN ? BOARDS : ACT_BOARDS, key = PLAIN ? 'daedalus-act-plain' : 'daedalus-act-board';
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound(), life = makeLife();
let at = Math.max(0, Math.min(LIST.length - 1, (+(Q.get('board') || Q.get('level')) || +localStorage.getItem(key) || 1) - 1));
let run = null, view = null, actView = null, acts = null, bot = null, started = false, endT = 0, busy = false, mem = {}, sized = false, eyeK = 0;
const actEv = [], say = (s, ms) => { $('msg').textContent = s || ''; $('msg').classList.toggle('on', !!s); if (ms) setTimeout(() => { if ($('msg').textContent === s) say(''); }, ms); };
const SIZES = [[11.2, 5.6], [8, 4], [5.6, 2.8], [2.2, 1.1], [1.1, 0.56]]; // diameter shown, radius set

const plan = () => (Q.has('naive') ? acts.naive() : acts.worst());
const newBot = (from) => { if (!Q.has('bot')) return null; const p = plan(); return makeBot(from ? { ...p, start: from } : p, { speed: (+Q.get('bot') || 70) * run.ball.r / acts.R0 }); };

async function load(i) {
  busy = true; at = i; localStorage.setItem(key, i + 1); mem = {};
  let L = LIST[i]; if (Q.get('weather')) L = { ...L, weather: Q.get('weather') };
  if (Q.has('fixed') && L.acts) L = { ...L, acts: fixedTimes(L) };
  const bad = [...checkLevel(boardLevel(L)), ...checkActs(L)]; if (bad.length) throw new Error(L.id + ': ' + bad.join('; '));
  if (actView) actView.clear(); if (view) view.clear();
  run = makeRun(boardLevel(L), stage.resize()); life.coat.fill(0); life.frost = 0; life.stamps.length = life.sheds.length = 0; run.life = life;
  await stage.setWeather(L.weather, L.sun); view = await makeBoardView(stage.scene, run.board); // the view cuts every act hole in the floor; the acts then plug the ones that start shut
  acts = makeActs(run, L.acts || [], mem); actView = makeActView(view, run, acts); relight();
  bot = newBot(); chips(); say(L.acts && L.acts.length ? L.name : '', 1500); endT = 0; if (started) start(run); busy = false;
}
function relight() { const light = stage.scene.userData.light; if (light && light.on && !run.board.level.cover) light.level(run.board, BOX.wallH, BOX.wallT); acts.wallsChanged = false; } // a gate up or down: the floor's light is worked out again from the walls standing now
function retry() { acts.endTry(); acts.reset(); reset(run); relight(); bot = newBot(); sized = false; eyeK = 0; start(run); say(''); endT = 0; }

function chips() {
  $('lv').innerHTML = ''; LIST.forEach((L, i) => { const s = document.createElement('span'); s.textContent = PLAIN ? i + 1 : L.name; if (i === at) s.className = 'on'; s.onclick = () => { if (!busy) load(i); }; $('lv').appendChild(s); });
  $('sz').innerHTML = ''; for (const [d, r] of SIZES) { const s = document.createElement('span'); s.textContent = d + ' mm'; if (Math.abs(run.ball.r - r) < 0.01) s.className = 'on'; s.onpointerdown = (e) => { e.stopPropagation(); if (run) { setSize(run, r); sized = true; } for (const c of $('sz').children) c.classList.toggle('on', c === s); }; $('sz').appendChild(s); }
}
$('status').onclick = () => { if (tilt.src !== 'phone') tilt.ask(); };
$('go').onclick = async () => { sound.unlock(); await tilt.ask(); started = true; $('start').style.display = 'none'; start(run); };
$('menu').onpointerdown = (e) => { e.stopPropagation(); $('start').style.display = ''; started = false; };
addEventListener('resize', () => { if (!busy) load(at); });

let last = performance.now(), shownR = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (run && !busy) {
    let [tx, tz] = bot && run.state === 'play' ? bot.tilt(run.ball) : tilt.read();
    const eye = eyeFor(run, eyeK); eyeK = eye.raw; if (eye.k > 0 && !bot) [tx, tz] = eye.turn(tx, tz); // shrunk: forward is where the camera behind the ball looks
    const evs = advanceActs(run, acts, dt, tx, tz, actEv);
    if (bot && sized !== !!run.size && !run.size) bot = newBot({ x: run.ball.p.x, z: run.ball.p.z }) || bot; sized = !!run.size;
    const knocks = actEv.filter((e) => e.kind === 'knock' || e.kind === 'act' || e.kind === 'size').map((e) => ({ kind: 'hit', speed: e.kind === 'knock' ? 220 : 160 })); /* the knock from under the board, until the sound has its own voice for it */
    sound.frame(run, knocks.length ? [...evs, ...knocks] : evs, dt);
    if (acts.wallsChanged) relight();
    if (run.ball.r !== shownR) { shownR = run.ball.r; for (const [j, c] of [...$('sz').children].entries()) c.classList.toggle('on', Math.abs(SIZES[j][1] - shownR) < 0.01); } // the chips follow the ball's size, tokens included
    if (run.state === 'play') $('clock').textContent = run.t.toFixed(2) + (run.ball.r !== acts.R0 ? '   ' + (2 * run.ball.r).toFixed(1) + ' mm' : '');
    if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; say(run.state === 'won' ? run.t.toFixed(2) + ' s' : ''); }
    if (endT && now - endT > (run.state === 'won' ? 1600 : 900)) { if (run.state === 'won' && at + 1 < LIST.length && !Q.has('stay')) load(at + 1); else retry(); }
    view.sync(run); actView.sync(dt, actEv); stage.frame(run.up, eye.k > 0 ? eye : undefined);
  }
  if (!Q.has('manual')) requestAnimationFrame(frame);
}
await load(at);
// for tests and the Mac check: step and draw by hand
window.D = { get run() { return run; }, get acts() { return acts; }, get bot() { return bot; }, get view() { return view; }, stage, BOARDS: LIST, load, retry, STEP, setSize: (r) => { setSize(run, r); },
  tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) { run.events.length = 0; tickActs(run, acts, tx, tz, actEv); if (acts.wallsChanged) relight(); } },
  start: () => { started = true; $('start').style.display = 'none'; start(run); }, draw: (dt = 1 / 60) => { view.sync(run); actView.sync(dt, actEv); actEv.length = 0; const eye = eyeFor(run, eyeK); eyeK = eye.raw; stage.frame(run.up, eye.k > 0 ? eye : undefined); } };
if (Q.has('auto')) window.D.start();
requestAnimationFrame(frame);
