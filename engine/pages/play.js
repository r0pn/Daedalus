// The play page: a thin entry file. It picks a board and a weather, and wires rules, picture and input together.
// Address: ?level=N (1-based), ?weather=dawn|noon|dusk|rain|snow|sand, ?cover=bare|sand|snow|mud|water (any ground on any board), ?manual (no loop: tests step it by hand).
import { BOARDS } from '../levels/boards.js';
import { GEN as SET_A } from '../levelgen/out/set-a.js';
import { TRIAL } from '../levels/trial.js';
import { BACKROOMS } from '../levels/backrooms.js'; import { ROOMS } from '../levels/rooms.js';
import { GEN as SET_B } from '../levelgen/out/set-b.js'; // boards made by the level generator (its thread owns levelgen/)
import { checkLevel } from '../levels/check.js';
import { WEATHER } from '../matter/weather.js';
import { makeRun, reset, start, advance, tick, STEP, fairWeather } from '../rules/run.js';
import { makeLife } from '../rules/life.js';
import { makeBot } from '../rules/bot.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeGovernor } from '../view/governor.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const SETS = { a: SET_A, b: SET_B, t: TRIAL, br: ROOMS }, SET = Q.get('set') || globalThis.DSET, LIST = SETS[SET] || BOARDS, setKey = SETS[SET] ? 'daedalus-level-set-' + SET : 'daedalus-level'; /* ?set=a plays the generator's boards; any weather and any ground go on them like on the built-in ones */
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound();
let at = Math.max(0, Math.min(LIST.length - 1, (+Q.get('level') || +localStorage.getItem(setKey) || 1) - 1));
const life = makeLife(); const wood = new Map(); let woodKey = '';
if (+Q.get('bounce')) MAT.birchWall.bounce = +Q.get('bounce') / 0.9; /* ?bounce=0.38 (the frozen game) ... 0.56 (now) ... 0.75: how much speed a square hit on a wall keeps, to try */
let weather = Q.get('weather'), picked = false, cover = Q.get('cover'), run = null, view = null, bot = null, started = false, endT = 0, busy = false;
const say = (s) => { $('msg').textContent = s || ''; $('msg').classList.toggle('on', !!s); };

async function load(i) {
  if (i !== at && picked) { weather = Q.get('weather'); picked = false; } /* a weather tapped in the menu is for the board in front of you only: it used to stay on for every level after it, which put rain on the snow board (robert on live 1508) */
  busy = true; at = i; localStorage.setItem(setKey, i + 1);
  let L = LIST[i]; if (cover) { L = { ...L }; delete L.cover; delete L.water; if (cover === 'water') L.water = { depth: 1.2 }; else if (cover === 'ice') { L.floor = 'ice'; if (!weather) L.weather = 'snow'; /* an iced board stands in winter light */ } else if (cover !== 'bare') L.cover = { mat: cover }; } if (weather && weather !== L.weather) L = { ...L, weather }; if (+Q.get('rim')) L = { ...L, rim: +Q.get('rim') }; /* ?rim=18: a taller box rim, to try (robert Dec 28) */ /* the weather is part of the board: rain wets it */
  if (Q.get('puddle') && !L.cover) L = { ...L, puddles: Q.get('puddle').split(';').map((b) => b.split(',').map(Number)) }; /* for trying: ?puddle=x,z,r;x,z,r */
  if (Q.get('bag')) L = { ...L, bags: Q.get('bag').split(';').map((b) => b.split(',').map(Number)) }; if (Q.get('damage')) L = { ...L, damage: Q.get('damage') }; /* for trying: ?bag=x0,x1,z0,z1 pads a wall with an impact bag, ?damage=none|light|full */
  L = fairWeather(L); /* no rain on snow */
  if (Q.get('guide')) L = { ...L, guide: Q.get('guide') }; else if (L.guide === undefined && i < 3) L = { ...L, guide: 'line' }; /* the painted line teaches on the first three boards of a list; every bare board has its numbers. A level may say its own (guide: line | numbers | none); ?guide= tries one */
  const bad = checkLevel(L); if (bad.length) console.warn('level check: ' + L.id + ': ' + bad.join('; ')); /* this is the engine's own test page: a board the check refuses is still shown (its old boards and trial sets were drawn before the hole gap rule); the game's own gate is what refuses boards for players */
  if (run) wood.set(woodKey, { rub: run.board.polish && run.board.polish.data, marks: run.board.marks.list, rims: run.board.rims.get(), ground: run.board.loose && run.board.loose.get() }); /* the wood remembers where you rolled, try after try, for this session */
  if (view) view.clear();
  run = makeRun(L, stage.resize(!!(L.cover || L.water || (WEATHER[L.weather] && WEATHER[L.weather].rain)))); if (new URLSearchParams(location.search).get('slow') === '0') run.noSlow = true; /* ?slow=0: no slow motion at a hole's lip */ woodKey = L.id + '/' + (cover || ''); if (wood.has(woodKey)) { const m = wood.get(woodKey); if (run.board.polish && m.rub) run.board.polish.set(m.rub); run.board.marks.set(m.marks); run.board.rims.set(m.rims); if (run.board.loose && m.ground) run.board.loose.set(m.ground); } life.coat.fill(0); life.frost = 0; life.ice = 0; life.stamps.length = life.sheds.length = 0; run.life = life; /* one ball for the whole session: every launch starts polished, scratches and dents build up as you play; a new board starts with nothing stuck to it, as in the frozen game */ await stage.setWeather(weather || L.weather, L.sun); view = await makeBoardView(stage.scene, run.board);
  stage.lens.mode = Q.has('cam') ? (Q.get('cam') === '0' ? '' : Q.get('cam')) : 'a'; /* robert Dec 29: 'just stick to A': the closer, more leaning eye with the sliding sheen is the camera for small balls (it does nothing at the big ball's size; ?cam=0 turns it off, ?cam=b is the fisheye trial) */ stage.lens.k = Q.has('camk') ? +Q.get('camk') : Math.max(0, Math.min(1, (5.6 - run.ball.r) / 3.77)); /* camera trial for small balls (robert Dec 29: 'the tilt is getting harder to see when all get small'): ?cam=a the eye comes closer and leans more as the ball shrinks, ?cam=b the same with a fisheye lens; nothing at the first ball size, all of it at 1.83 mm; ?camk=0..1 forces the amount */
  bot = Q.has('bot') ? makeBot(run.board, { speed: +Q.get('bot') || 70 }) : null;
  if (view) for (let i = 0; i < 2; i++) { view.sync(run); stage.frame(run.up); } /* the ball's mirror picture is made by the first frame and read from the second: drawn twice here, no black ball is ever shown at a level's start */
  chips(); say(L.title || ''); if (L.title) { const mine = run; setTimeout(() => { if (run === mine && !endT) say(''); }, 1900); } /* level field title: the board announces itself for a moment (the Backrooms' names lie) */ endT = 0; if (started) start(run); busy = false;
}
function chips() {
  $('lv').innerHTML = ''; LIST.forEach((L, i) => { const s = document.createElement('span'); s.textContent = i + 1; if (i === at) s.className = 'on'; s.onclick = () => load(i); $('lv').appendChild(s); });
  $('wx').innerHTML = ''; for (const k of Object.keys(WEATHER)) { const s = document.createElement('span'); s.textContent = k; if (k === (weather || LIST[at].weather)) s.className = 'on'; s.onclick = () => { if (busy) return; weather = k; picked = true; load(at); }; $('wx').appendChild(s); }
  const now = cover || (LIST[at].cover ? LIST[at].cover.mat : LIST[at].water ? 'water' : 'bare'); $('gr').innerHTML = ''; for (const k of ['bare', 'sand', 'snow', 'mud', 'water', 'ice']) { const s = document.createElement('span'); s.textContent = k; if (k === now) s.className = 'on'; s.onclick = () => { cover = k; load(at); }; $('gr').appendChild(s); }
}
const askTilt = async () => { const ok = await tilt.ask(); $('allow').style.display = ok ? 'none' : 'block'; return ok; }; /* the phone said no: a plain button stays on screen until it says yes */
$('status').onclick = () => { if (tilt.src !== 'phone') askTilt(); }; $('allow').onclick = askTilt; /* a tap on the status line asks the phone for tilt again */
$('go').onclick = async () => { sound.unlock(); await askTilt(); started = true; $('start').style.display = 'none'; start(run); };
addEventListener('resize', () => { if (!busy) load(at); });

let last = performance.now();
let govRun = null; const GOV = !Q.has('manual') && !Q.has('nogov'); /* ?nogov: the governor does nothing at all */
const gov = makeGovernor(stage, { say: (g) => { const e = $('gov'); if (e) e.textContent = (g.pace === 2 ? '30' : '60') + ' · ' + stage.px; } }); /* holds a steady frame rate; shows what it chose beside the build name */
function frame(now) {
  if (GOV && run !== govRun) { govRun = run; gov.reset(); stage.setPx(stage.pxFull()); const e = $('gov'); if (e) e.textContent = ''; } /* each board starts at the full rate and sharpness: a heavy board's 30 was carried onto the next, light one, and took longer and longer to let go (robert on 1635: '30' on bare level 2) */
  if (GOV && gov.skip(now)) { requestAnimationFrame(frame); return; }
  const dt = (now - last) / 1000; last = now;
  if (run && !busy) {
    const [tx, tz] = bot && run.state === 'play' ? bot.tilt(run.ball) : tilt.read();
    let eye = null; const cutV = view.cut;
    $('clock').style.visibility = cutV && cutV.active ? 'hidden' : 'visible'; /* no race clock over the fall scene */
    if (cutV && cutV.active) { const r = cutV.step(dt); if (r) { eye = r.eye; for (const [n, k] of r.sounds) sound.cut(n, k); } else if (run.state === 'won') { endT = 0; load(0); } /* the last board's dive has ended: the set begins again */ else { again(); if (bot) bot.reset(); start(run); say(''); endT = 0; } } /* the fall plays in place of the rules; when it ends the board starts again */
    else { const ev = advance(run, dt, tx, tz); sound.frame(run, ev, dt);
      if (run.state === 'won' && LIST[at].dive && cutV && !cutV.active && !endT) { endT = now; say(''); run.ball.won = true; cutV.start(run.ball.hole, run.ball, 3); } /* level field dive: the finish of the last Backrooms board is a fall, and the eye goes down with the ball */
      if (run.state === 'lost' && cutV && !cutV.active && !endT) { endT = now; cutV.start(run.ball.hole, run.ball, Q.has('cut') ? +Q.get('cut') : undefined); } }
    if (run.state === 'play') $('clock').textContent = run.t.toFixed(2);
    if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; say(run.state === 'won' ? run.t.toFixed(2) + ' s' : ''); }
    if (endT && !(view.cut && view.cut.active) && run.state !== 'lost' && now - endT > (run.state === 'won' ? 1600 : 900)) { if (run.state === 'won' && at + 1 < LIST.length) load(at + 1); else { again(); if (bot) bot.reset(); start(run); say(''); endT = 0; } }
    if (stage.thunder) { sound.cut('thunder', stage.thunder); stage.thunder = 0; }
    { const B = run.ball; stage.hush = !!(B.air || B.tube); const lead = run.state === 'play' && !(B.tube && B.tube.ph !== 'rise') ? run.acc || 0 : 0, px = B.p.x, py = B.p.y, pz = B.p.z; /* draw the ball where it is NOW, not where the last whole rule step left it. In slow motion (a throw plays at a third, a lip at a fifth) a 60 Hz screen gets 1.3 or 0.8 steps a frame and a 120 Hz phone 0.66 or 0.4: the ball moved one step, two, or none from frame to frame, which the eye reads as stutter although every frame is on time (robert Dec 31: 'backroom game stutters'; the Mac saw no long frame). The rules are untouched: the ball is put back after the picture is taken */
      if (lead) { B.p.x += B.v.x * lead; B.p.y += B.v.y * lead; B.p.z += B.v.z * lead; }
      view.sync(run); stage.frame(run.up, eye); B.p.x = px; B.p.y = py; B.p.z = pz; } if (GOV) gov.drawn(now);
  }
  if (!Q.has('manual')) requestAnimationFrame(frame);
}
if (Q.has('top')) stage.top = +Q.get('top'); /* trial: a header strip of this many points above the board */
await load(at);
// for tests and the Mac check: step and draw by hand
// A new try on the same board: the wood keeps its rub, marks and worn hole edges, the ground keeps the last try's ruts by its matter.
function again() { const rubbed = run.board.polish && run.board.polish.data, marks = run.board.marks.list, rims = run.board.rims.get(), ground = run.board.loose && run.board.loose.get(), wetness = run.board.water && run.board.water.get && run.board.water.get(); reset(run); if (wetness && run.board.water && run.board.water.set) run.board.water.set(wetness); if (!(run.board.level.portals && run.board.level.portals.length)) run.board.rims.set(rims); /* a puzzle board is the same board on every try: worn lips opened a way through a row of holes after a hundred falls (Mac check, Dec 31) */ if (ground && run.board.loose) run.board.loose.set(ground); if (rubbed && run.board.polish) run.board.polish.set(rubbed); run.board.marks.set(marks); }
window.D = { sound, gov, again, get run() { return run; }, get view() { return view; }, stage, BOARDS: LIST, load, STEP, tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) tick(run, tx, tz); }, advance: (dt, tx, tz) => advance(run, dt, tx, tz), /* real-time stepping with the slow motions (tools/film.cjs with ADV=1) */ start: () => { started = true; $('start').style.display = 'none'; start(run); }, draw: () => { view.sync(run); stage.frame(run.up); } };
if (Q.has('auto')) window.D.start();
requestAnimationFrame(frame);
