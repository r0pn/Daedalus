// Leg 1 of the pit sequence. The board is the game engine itself: its level 1, its run, ball, tilt, birch, light and its abyss shot
// (read from the engine's branch at build time, nothing copied). The finish hole does not end the level: the ball goes down it, and when the
// abyss shot ends the pit takes the ball over in the dark, falls onto the night mountain and skis off its floating edge.
import { BOARDS } from '@engine/levels/boards.js';
import { makeRun as engineRun, reset as engineReset, start as engineStart, advance as engineAdvance, tick as engineTick, TILT_MAX } from '@engine/rules/run.js';
import { makeLife } from '@engine/rules/life.js';
import { makeBot } from '@engine/rules/bot.js';
import { makeStage } from '@engine/view/stage.js';
import { makeBoardView } from '@engine/view/boardView.js';
import { makeTilt } from '@engine/input/tilt.js';
import { makeRun, resetRun, advance, tick, makeTracks, enterFall, STEP, PIT_TILT } from './roll.js';
import { placeFunnel, FN } from './funnel.js';
import { GROUND, MT, placeMountain, roadAhead, buildWorld, startTileWorkers, prefetchTiles, exitPoint, EXIT } from './world.js';
startTileWorkers(typeof window !== 'undefined' && window.TILEW, Math.max(2, Math.min(4, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) - 2)));
import { ROUTES } from './route.js';
import { follow, escapeDir } from './routes.js';
import { HANDOFF } from './handoff.js';
import { makeView } from './view.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const BUILD = $('build').textContent;
const L = BOARDS[0]; // the engine's level 1: flat birch, the finish hole is the way down

// ---- the engine: stage, board, run, tilt
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; });
const er = engineRun(L, stage.resize(false)); er.life = makeLife();
await stage.setWeather(L.weather, L.sun);
const bview = await makeBoardView(stage.scene, er.board);
const hole = er.board.holes.find((h) => h.end), holeM = { x: hole.x / 1000, z: hole.z / 1000 };
placeMountain(holeM.x, holeM.z); placeFunnel(); // the funnel hangs under the mountain's lip
for (let i = 0; i < 2; i++) { bview.sync(er); stage.frame(er.up); } // as the engine's page: the ball's mirror is made by the first frame, read from the second

// ---- under the board
const YAW = 1.5, LEAN = 0.35; // full tilt turns 1.5 rad a second; the lean that goes with a turn, as a share of the tilt
const T = makeTracks(), run = makeRun(T), view = makeView($('view'), stage.renderer);
let phase = 'board', expoBoard = stage.renderer.toneMappingExposure; // board | abyss | lost | pit
let fingers = 0; const keys = {};
const onUI = (e) => e.target.closest && e.target.closest('button,input,#sunp');
addEventListener('pointerdown', (e) => { if (!onUI(e)) fingers++; }); const up = (e) => { if (!onUI(e)) fingers = Math.max(0, fingers - 1); };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { keys[e.key] = 1; if (e.key === 'r') again(); }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
$('tilt').onclick = async () => { await tilt.ask(); $('tilt').textContent = tilt.src === 'phone' ? 'TILT: PHONE' : 'TILT'; };

// bots for checks and the Mac: ?bot=untouched|straight|road|dig. On the board every bot is the engine's own; under it, lean as a share of full tilt.
const out = (r) => { const dx = r.p.x - MT.x, dz = r.p.z - MT.z, d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; };
const BOTS = {
  untouched: () => [[0, 0], false],
  straight: (r) => [out(r), false],
  road: (() => { let esc = [0, 0], f = null, st = null, key = null, slow = 0, out = 0, px = 0, pz = 0; return (r) => { if (r.t < key || !f) { st = { i: 0 }; f = follow(ROUTES[0], st, tick); slow = 0; out = 0; }
    key = r.t; /* a new ride's clock starts again (each ride's board time is the same, so it can't tell rides apart) */
    const w = f(r); // the fastest route the search found (on a fresh mountain: on later tries the packed tracks change the line, so a stalled bot
    if (r.stage === 'mountain') { slow += STEP; if (slow >= 0.5) { if (Math.hypot(r.p.x - px, r.p.z - pz) < 0.03 && out <= 0) { out = 0.8; st.i++; esc = escapeDir(r, tick); } slow = 0; px = r.p.x; pz = r.p.z; } } // under 3 cm in half a second: stalled
    // a stalled bot tries tilts on a copy of the ride, as a hand would, holds the best one a while, then goes on
    if (out > 0) { out -= STEP; return [esc, false]; }
    return w; }; })(),
  around: (r) => [roadAhead(r.p.x, r.p.z), r.speed > 0.45],
  dig: (r) => [[0, 0], r.speed > 0.6],
};
let bot = BOTS[Q.get('bot')] || null; const ebot = makeBot(er.board);

// moon panel
const elI = $('el'), azI = $('az'); const SK = 'pit-moon-v1';
const showMoon = () => { $('elv').textContent = view.MOON.el + '\u00b0'; $('azv').textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(view.MOON.az / 45) % 8] + ' ' + view.MOON.az + '\u00b0'; elI.value = view.MOON.el; azI.value = view.MOON.az; };
try { const s = JSON.parse(localStorage.getItem(SK)); if (s) view.setMoon(s.el, s.az); } catch (e) {}
if (Q.get('moon')) { const [e, a] = Q.get('moon').split(',').map(Number); view.setMoon(e, Number.isFinite(a) ? a : view.MOON.az); }
const save = () => { try { localStorage.setItem(SK, JSON.stringify(view.MOON)); } catch (e) {} };
elI.oninput = () => { view.setMoon(+elI.value, view.MOON.az); showMoon(); save(); }; azI.oninput = () => { view.setMoon(view.MOON.el, +azI.value); showMoon(); save(); };
document.querySelectorAll('#presets button').forEach((b) => { b.onclick = () => { view.setMoon(+b.dataset.el, view.MOON.az); showMoon(); save(); }; });
$('sunb').onclick = () => { $('sunp').classList.toggle('show'); showMoon(); }; $('cleart').onclick = () => { T.clear(); view.clearTracks(); }; showMoon();
const setEye = (m) => { view.eye.mode = m; $('eyeb').textContent = 'EYE: ' + m.toUpperCase(); };
setEye(Q.get('eye') === 'far' ? 'far' : 'close'); $('eyeb').onclick = () => setEye(view.eye.mode === 'far' ? 'close' : 'far');

let best = null, started = false, eye = null;
function boardAgain() { engineReset(er); ebot.reset(); if (started) engineStart(er); }
function again() { if (run.stage !== 'wait') T.keep(); if (Q.get('bot') === 'road') T.clear(); /* the road bot replays the route found on a fresh mountain: old tracks would change its line */ view.resetLast(); resetRun(run); $('card').classList.remove('show'); boardAgain(); phase = 'board'; eye = null; stage.resize(false); stage.renderer.toneMappingExposure = expoBoard; }
$('retry').onclick = again; $('again').onclick = again;
$('go').onclick = async () => { await tilt.ask(); started = true; $('start').style.display = 'none'; again(); };
if (bot || Q.has('auto')) { $('start').style.display = 'none'; started = true; engineStart(er); }

// one step of everything that moves (no drawing): the board leg is the engine's, the abyss shot is the engine's, then the pit
function update(dt) {
  if (!started) return;
  if (phase === 'board') {
    const [tx, tz] = bot ? ebot.tilt(er.ball) : tilt.read();
    engineAdvance(er, dt, tx, tz);
    if (er.state === 'won') { phase = 'abyss'; bview.cut.start(hole, er.ball, 3); } // the finish hole: down into the dark with the engine's abyss shot
    else if (er.state === 'lost') { phase = 'lost'; bview.cut.start(er.ball.hole, er.ball); } // any other hole: the engine's fall, then the board again
    eye = null;
  } else if (phase === 'abyss' || phase === 'lost') {
    const r = bview.cut.step(dt); eye = r ? r.eye : null;
    if (!r) { if (phase === 'lost') { boardAgain(); phase = 'board'; } else { // the shot is over: the pit takes the ball where it leaves it
      phase = 'pit'; view.enter(holeM); enterFall(run, { x: holeM.x, y: HANDOFF.y, z: holeM.z }, { x: 0, y: HANDOFF.vy, z: 0 }, er.t); } }
  } else if (phase === 'pit') {
    let lean, dig;
    let each = null;
    if (bot) { each = (r) => { const [l, d] = bot(r); r.want = [l[0] * PIT_TILT, l[1] * PIT_TILT]; r.dig = d; }; each(run); lean = run.want; dig = run.dig; }
    else { const t = tilt.read().map((v) => v * PIT_TILT / TILT_MAX); dig = fingers > 0 || !!keys[' ']; // the hand's tilt, scaled to the mountain's
      if ((run.stage === 'mountain' && run.landed) || run.stage === 'funnel') { // robert Jan 1: tilting turns and pitches the mountain. Left/right turns it under the ball (the eye turns with
        // you) and leans it a little, so the turn carves; forward tips it down the way you face, back holds you
        const e = view.eye; e.head += (t[0] / PIT_TILT) * YAW * dt; const fx = Math.sin(e.head), fz = -Math.cos(e.head), fwd = -t[1], side = t[0] * LEAN;
        lean = [fx * fwd - fz * side, fz * fwd + fx * side]; }
      else { const f = view.eye.f; lean = [t[0] * -f.z + t[1] * -f.x, t[0] * f.x + t[1] * -f.z]; } } // falling: screen tilt to world, as over the maze // screen tilt to world: right = (-f.z, f.x), toward you = -f
    run.want = lean; run.dig = dig;
    if (run.stage === 'mountain') prefetchTiles(run.p.x, run.p.z, run.v.x, run.v.z);
    const evs = advance(run, dt, each);
    if (bot && ((run.stage === 'mountain' && run.landed) || run.stage === 'funnel') && run.speed > 0.05) { const e = view.eye, want = Math.atan2(run.v.x, -run.v.z); let d = want - e.head; d = Math.atan2(Math.sin(d), Math.cos(d)); e.head += d * (1 - Math.exp(-dt * 2)); } // a bot's eye turns to where it goes
    for (const e of evs) if (e.kind === 'finish') { const mt = run.mtT + run.fnT, won = !!e.hole; if (won && (best == null || mt < best)) best = mt; $('clabel').textContent = won ? 'LEG 1 DONE' : e.out ? 'OVER THE RIM' : 'MISSED THE LIP'; $('ctime').textContent = won ? run.t.toFixed(2) : e.out ? 'out of the funnel' : 'off the edge'; $('cinfo').textContent = 'board ' + run.fallT.toFixed(2) + ' s \u00b7 mountain ' + run.mtT.toFixed(2) + ' s' + (run.fnT ? ' \u00b7 funnel ' + run.fnT.toFixed(2) + ' s' : '') + (best != null ? ' \u00b7 best ' + best.toFixed(2) + ' s' : '') + (run.airs ? ' \u00b7 ' + run.airs + ' jump' + (run.airs > 1 ? 's' : '') : '') + ' \u00b7 dug ' + run.digT.toFixed(1) + ' s'; $('card').classList.add('show'); }
  }
}
function hud() {
  const inPit = phase === 'pit';
  $('time').textContent = (inPit ? run.t : er.t).toFixed(2);
  $('ground').textContent = !inPit ? (phase === 'board' ? 'birch' : 'falling') : run.stage === 'fall' ? 'falling' : run.stage === 'sky' ? 'open air' : run.stage === 'hole' ? 'down the hole' : run.stage === 'funnel' && run.onGround ? 'birch' : run.onGround ? (GROUND[run.mat].name === 'snow' ? (run.snow > 0.05 ? 'deep snow' : 'snow') : 'rock') : 'air';
  $('dig').classList.toggle('on', inPit && run.dig); $('dig').textContent = !inPit ? (phase === 'board' ? 'ROLL INTO THE FINISH HOLE' : '') : run.dig ? (GROUND[run.mat].dig > 0.1 ? 'DIGGING' : 'NOTHING TO DIG IN') : run.stage === 'fall' ? 'TILT TO CHOOSE YOUR SIDE' : run.speed < 0.02 && run.onGround ? 'TILT: LEFT, RIGHT TURN \u00b7 FORWARD GO' : 'HOLD TO DIG';
}
function draw(dt) { if (phase === 'pit') view.frame(run, dt); else { bview.sync(er); stage.frame(er.up, eye); } }

let lastT = performance.now(), frames = 0, slow = 0; const ft = [];
view.warm(run); stage.renderer.toneMappingExposure = expoBoard;
function loop(now) {
  const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; ft.push(dt * 1000); if (ft.length > 600) ft.shift();
  update(dt); hud(); draw(dt); frames++; if (dt > 1 / 45) slow++;
  if (!Q.has('manual')) requestAnimationFrame(loop);
}
if (!Q.has('manual')) requestAnimationFrame(loop); // ?manual: tests step and draw by hand

window.P = { MT, FN, exitPoint, EXIT, run, er, view, stage, T, BOTS, BUILD, again, get phase() { return phase; }, setBot: (n) => { bot = BOTS[n] || null; }, setMoon: (e, a) => { view.setMoon(e, a); showMoon(); }, setEye,
  stats: () => { const s = ft.slice().sort((a, b) => a - b); return { phase, frames, slow, p50: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], tris: view.tris }; },
  steps: (n) => { for (let i = 0; i < n; i++) update(STEP); hud(); }, draw: (dt = 1 / 60) => draw(dt) };
