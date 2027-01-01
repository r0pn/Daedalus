// Leg 1 of the pit sequence. The board is the game engine itself: its level 1, its run, ball, tilt, birch, light and its abyss shot
// (read from the engine's branch at build time, nothing copied). The finish hole does not end the level: the ball goes down it, and when the
// abyss shot ends the pit takes the ball over in the dark, falls onto the night mountain and skis off its floating edge.
import { PIT_LEVEL } from './level.js';
import { makeRun as engineRun, reset as engineReset, start as engineStart, advance as engineAdvance, tick as engineTick, TILT_MAX } from '@engine/rules/run.js';
import { makeLife } from '@engine/rules/life.js';
import { makeBot } from '@engine/rules/bot.js';
import { makeStage } from '@engine/view/stage.js';
import { makeBoardView } from '@engine/view/boardView.js';
import { makeTilt } from '@engine/input/tilt.js';
import { makeRun, resetRun, advance, tick, makeTracks, enterFall, STEP, PIT_TILT } from './roll.js';
import { placeFunnel, FN } from './funnel.js';
import { BALL_R, GROUND, MT, placeMountain, roadAhead, buildWorld, startTileWorkers, prefetchTiles, warmTiles, exitPoint, EXIT, sampleAt } from './world.js';
startTileWorkers(typeof window !== 'undefined' && window.TILEW, Math.max(2, Math.min(4, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) - 2)));
import { ROUTES } from './route.js';
import { follow, escapeDir } from './routes.js';
import { HANDOFF } from './handoff.js';
import { makeView } from './view.js';
import { GHOST } from './ghost.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const BUILD = $('build').textContent;
const L = PIT_LEVEL; /* the engine's level 1, flat birch, with the ball and the finish hole three times as big (robert Jan 1) */

// ---- the engine: stage, board, run, tilt
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; });
const er = engineRun(L, stage.resize(false)); er.life = makeLife();
await stage.setWeather(L.weather, L.sun);
const bview = await makeBoardView(stage.scene, er.board);
const hole = er.board.holes.find((h) => h.end), holeM = { x: hole.x / 1000, z: hole.z / 1000 };
placeMountain(holeM.x, holeM.z); placeFunnel(); warmTiles(MT.x, MT.z, 1.2); /* the summit's tiles are asked of the workers while the board is played: the fall's first step reads the ground under the ball, and made two tiles there on the main thread (Mac on 1444: 333 ms) */ // the funnel hangs under the mountain's lip
for (let i = 0; i < 2; i++) { bview.sync(er); stage.frame(er.up); } // as the engine's page: the ball's mirror is made by the first frame, read from the second

// ---- under the board
const T = makeTracks(), run = makeRun(T), view = makeView($('view'), stage.renderer);
let phase = 'board', expoBoard = stage.renderer.toneMappingExposure; // board | abyss | lost | pit
let fingers = 0, abyssT = 0, atLip = Q.get('at') === 'lip'; const keys = {}; const ABYSS_CUT = 0.75;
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
  road: (() => { let f = null, key = null; return (r) => { if (r.t < key || !f) f = follow(ROUTES[0], { i: 0 }, tick);
    key = r.t; /* a new ride's clock starts again (each ride's board time is the same, so it can't tell rides apart) */
    return f(r); }; })(), // the fastest route the search found, ridden exactly as the search rode it (its own stall escape included: a second one here made the replay drift off and miss the lip, Mac Jan 1)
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
// the ghost (Kojima: the funnel is the picture, two balls circling one bowl and one drops): your best ride, or the route search's best
// until you have one, replayed from the landing. Faint on the mountain; in the funnel it turns solid and you can knock into each other.
const GK = 'pit-ghost-v3'; let ghost = GHOST, mine = false; try { const g = JSON.parse(localStorage.getItem(GK)); if (g && g.s && g.s.length) { ghost = g; mine = true; } } catch (e) {}
let rec = null, recT = 0, land0 = null; const gp = { x: 0, y: 0, z: 0, vx: 0, vz: 0, st: 0 };
function ghostAt(t) { const S = ghost.s, n = S.length / 5, i = Math.floor(t * ghost.hz); if (!n || t < 0 || i >= n - 1) return null; const u = t * ghost.hz - i, a = i * 5, b = a + 5;
  gp.x = S[a + 1] + (S[b + 1] - S[a + 1]) * u; gp.y = S[a + 2] + (S[b + 2] - S[a + 2]) * u; gp.z = S[a + 3] + (S[b + 3] - S[a + 3]) * u; gp.vx = (S[b + 1] - S[a + 1]) * ghost.hz; gp.vz = (S[b + 3] - S[a + 3]) * ghost.hz; gp.st = S[a + 4]; return gp; }
const MEDALS = [['gold', 1.0], ['silver', 1.12], ['bronze', 1.3]]; // of the route search's best (GHOST.t)
function boardAgain() { engineReset(er); ebot.reset(); if (started) engineStart(er); }
let introSeen = false;
function again() { if (run.stage !== 'wait') T.keep(); if (run.landed) introSeen = true; if (Q.get('bot') === 'road') T.clear(); /* the road bot replays the route found on a fresh mountain: old tracks would change its line */ view.resetLast(); resetRun(run); $('card').classList.remove('show'); boardAgain(); phase = 'board'; eye = null; stage.resize(false); stage.renderer.toneMappingExposure = expoBoard;
  if (introSeen && !bot && !Q.has('intro')) { /* racing studio: the intro plays once; a retry starts just above the summit (a second and a half of fall, still yours to steer) */
    phase = 'pit'; view.enter(holeM, true); enterFall(run, { x: holeM.x, y: MT.top + 8, z: holeM.z }, { x: 0, y: -5.2, z: 0 }, 0); } }
$('retry').onclick = again; $('again').onclick = again;
$('go').onclick = async () => { await tilt.ask(); started = true; $('start').style.display = 'none'; again(); };
if (bot || Q.has('auto')) { $('start').style.display = 'none'; started = true; engineStart(er); }

// one step of everything that moves (no drawing): the board leg is the engine's, the abyss shot is the engine's, then the pit
function update(dt) {
  if (!started) return;
  if (phase === 'board') {
    const [tx, tz] = bot ? ebot.tilt(er.ball) : tilt.read();
    engineAdvance(er, dt, tx, tz);
    if (er.state === 'won') { phase = 'abyss'; abyssT = 0; bview.cut.start(hole, er.ball, 3); } // the finish hole: down into the dark with the engine's abyss shot
    else if (er.state === 'lost') { phase = 'lost'; bview.cut.start(er.ball.hole, er.ball); } // any other hole: the engine's fall, then the board again
    eye = null;
  } else if (phase === 'abyss' || phase === 'lost') {
    let r = bview.cut.step(dt); eye = r ? r.eye : null; abyssT += dt;
    if (phase === 'abyss' && abyssT > ABYSS_CUT) r = null; // robert Jan 1: the shot let the dark take the ball before the pit picked it up; cut while it is still lit (the pit's fall starts where the shot would have left it: in the dark nothing shows the metre between)
    if (!r) { if (phase === 'lost') { boardAgain(); phase = 'board'; } else { // the shot is over: the pit takes the ball where it leaves it
      phase = 'pit'; view.enter(holeM); enterFall(run, { x: holeM.x, y: HANDOFF.y, z: holeM.z }, { x: 0, y: HANDOFF.vy, z: 0 }, er.t); } }
  } else if (phase === 'pit') {
    let lean, dig;
    let each = null;
    if (bot) { each = (r) => { const [l, d] = bot(r); r.want = [l[0] * PIT_TILT, l[1] * PIT_TILT]; r.dig = d; }; lean = run.want; dig = run.dig; } /* the bot is asked once per step, inside advance: one extra call a frame moved its counters on and the road replay drifted off the lip (Mac Jan 1) */
    else { const t = tilt.read().map((v) => v * PIT_TILT / TILT_MAX); dig = fingers > 0 || !!keys[' ']; // the hand's tilt, scaled to the mountain's
      /* Jan 1, second pass (robert: 'the controls are not clear'; racing studio: tilt read against the screen). The eye is behind the ball, so
         the screen is the ground seen from behind: tip the phone left and the ball leans left on the screen, tip it away and it goes on down
         the screen's way, toward you and it holds back. Nothing turns but the ball; the eye follows it round. */
      const f = view.eye.f; lean = [t[0] * -f.z + t[1] * -f.x, t[0] * f.x + t[1] * -f.z]; }
    run.want = lean; run.dig = dig;
    if (atLip && run.stage === 'mountain' && run.landed) { atLip = false; const [x, z] = exitPoint(0.2); run.p.x = x; run.p.z = z; run.p.y = MT.top - MT.H - 0.7; run.v.x = Math.sin(EXIT.a) * 1.2; run.v.y = 0; run.v.z = -Math.cos(EXIT.a) * 1.2; run.stage = 'sky'; run.exitOK = true; run.edgeT = run.t; run.onGround = false; } // ?at=lip: straight off the lip into the funnel (to judge the funnel alone)
    if (run.stage === 'mountain') prefetchTiles(run.p.x, run.p.z, run.v.x, run.v.z); /* (a wider ring was tried for the 24 mm level: it queued far tiles ahead of the near ones, and the ball's own tiles were then made on the main thread, 450 to 750 ms each: Mac on 1444) */
    const evs = advance(run, dt, each);
    if (run.stage === 'fall' || (run.stage === 'mountain' && !run.landed)) { land0 = null; rec = null; }
    else if (land0 == null && run.landed) { land0 = run.t; rec = []; recT = 0; }
    if (rec && run.t - land0 >= recT && rec.length < 5 * 30 * 240) { const sc = run.stage === 'mountain' ? 0 : run.stage === 'funnel' ? 2 : run.stage === 'hole' ? 3 : 1; rec.push(+recT.toFixed(3), +run.p.x.toFixed(4), +run.p.y.toFixed(4), +run.p.z.toFixed(4), sc); recT += 1 / 30; }
    const G = land0 != null ? ghostAt(run.t - land0) : null;
    if (G && !bot && run.stage === 'funnel' && G.st === 2) { const dx = run.p.x - G.x, dz = run.p.z - G.z, d = Math.hypot(dx, dz), R2 = 2 * BALL_R; // solid in the bowl: it shoulders you aside
      if (d < R2 && d > 1e-6 && Math.abs(run.p.y - G.y) < R2) { const nx = dx / d, nz = dz / d; run.p.x += nx * (R2 - d); run.p.z += nz * (R2 - d); const rel = (run.v.x - G.vx) * nx + (run.v.z - G.vz) * nz; if (rel < 0) { run.v.x -= 1.7 * rel * nx; run.v.z -= 1.7 * rel * nz; } } }
    for (const e of evs) if (e.kind === 'finish') { const mt = run.mtT + run.fnT, won = !!e.hole; if (won && (best == null || mt < best)) best = mt; const rt = run.t - (land0 ?? run.t);
      if (won && rec && (!mine || rt < ghost.t)) { ghost = { hz: 30, t: rt, s: rec }; mine = true; try { localStorage.setItem(GK, JSON.stringify(ghost)); } catch (er) {} } $('clabel').textContent = won ? 'LEG 1 DONE' : e.out ? 'OVER THE RIM' : 'MISSED THE LIP'; $('ctime').textContent = won ? run.t.toFixed(2) : e.out ? 'out of the funnel' : 'off the edge'; $('cinfo').textContent = 'board ' + run.fallT.toFixed(2) + ' s \u00b7 mountain ' + run.mtT.toFixed(2) + ' s' + (run.fnT ? ' \u00b7 funnel ' + run.fnT.toFixed(2) + ' s' : '') + (best != null ? ' \u00b7 best ' + best.toFixed(2) + ' s' : '') + (run.airs ? ' \u00b7 ' + run.airs + ' jump' + (run.airs > 1 ? 's' : '') : '') + ' \u00b7 dug ' + run.digT.toFixed(1) + ' s' + (won ? medalLine(rt) : ''); $('card').classList.add('show'); }
  }
}
function medalLine(rt) { const g = GHOST.t, got = MEDALS.find(([, k]) => rt <= g * k + 0.05), nx = got ? MEDALS[MEDALS.indexOf(got) - 1] : MEDALS[MEDALS.length - 1];
  return '\n' + (got ? got[0].toUpperCase() + ' \u00b7 ' : '') + 'ghost ' + ghost.t.toFixed(2) + ' s' + (nx ? ' \u00b7 next: ' + nx[0] + ' at ' + (g * nx[1]).toFixed(2) + ' s' : ''); }
function hud() {
  const inPit = phase === 'pit';
  $('time').textContent = (inPit ? run.t : er.t).toFixed(2);
  $('ground').textContent = !inPit ? (phase === 'board' ? 'birch' : 'falling') : run.stage === 'fall' ? 'falling' : run.stage === 'sky' ? 'open air' : run.stage === 'hole' ? 'down the hole' : run.stage === 'funnel' && run.onGround ? 'birch' : run.onGround ? (GROUND[run.mat].name === 'snow' ? (run.snow > 0.05 ? 'deep snow' : 'snow') : 'rock') : 'air';
  $('dig').classList.toggle('on', inPit && run.dig); $('dig').textContent = !inPit ? (phase === 'board' ? 'ROLL INTO THE FINISH HOLE' : '') : run.dig ? (GROUND[run.mat].dig > 0.1 ? 'BRAKING' : 'NOTHING TO DIG IN') : run.stage === 'fall' ? '' : run.stage === 'mountain' && run.t - run.landT < 6 ? 'TILT TO LEAN \u00b7 RIDE DOWN TO THE LIGHT' : run.speed < 0.02 && run.onGround ? 'TILT AWAY FROM YOU TO GO' : 'HOLD A FINGER DOWN TO BRAKE';
  drawMap(inPit);
}
function draw(dt) { if (phase === 'pit') { view.setGhost(land0 != null && (run.stage === 'mountain' || run.stage === 'funnel' || run.stage === 'sky' || run.stage === 'hole') ? ghostAt(run.t - land0) : null); view.frame(run, dt); } else { bview.sync(er); stage.frame(er.up, eye); } }

// the map (robert Jan 1: 'I lost a lot of time there trying to know where I was. A map would be useful'): the mountain from above, the
// way you face at the top, the hut where you started, the light at the lip, and you
const mapC = $('map'), mapX = mapC.getContext('2d'), MAPN = 120, MAPH = 44, mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = MAPN;
{ const x = mapBase.getContext('2d'), im = x.createImageData(MAPN, MAPN), o = {}, st = 2 * MAPH / MAPN, Yh = new Float32Array(MAPN * MAPN), Mt = new Uint8Array(MAPN * MAPN);
  for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) { sampleAt(-MAPH + (i + 0.5) * st, -MAPH + (j + 0.5) * st, 1, o); Yh[j * MAPN + i] = o.edge ? NaN : o.y; Mt[j * MAPN + i] = o.mat; }
  for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) { const k = j * MAPN + i, q = k * 4, y = Yh[k]; if (Number.isNaN(y)) { im.data[q + 3] = 0; continue; }
    const yl = Yh[k - 1], yu = Yh[k - MAPN], gx = Number.isNaN(yl) || i === 0 ? 0 : (y - yl) / st, gz = Number.isNaN(yu) || j === 0 ? 0 : (y - yu) / st, sh = Math.max(0.25, Math.min(1.25, 0.8 + (gx + gz) * 0.55)), rock = Mt[k] === 1;
    im.data[q] = (rock ? 96 : 205) * sh; im.data[q + 1] = (rock ? 92 : 216) * sh; im.data[q + 2] = (rock ? 100 : 240) * sh; im.data[q + 3] = 235; }
  x.putImageData(im, 0, 0); }
const [lipX, lipZ] = exitPoint(0);
function drawMap(on) { const show = on && (run.stage === 'mountain') && run.landed; mapC.style.opacity = show ? 1 : 0; $('lipd').style.opacity = show ? 1 : 0; if (!show) return;
  const W = mapC.width, c = W / 2, sc = (W / 2 - 3) / MAPH, hd = view.eye.head, x = mapX; x.clearRect(0, 0, W, W); x.save(); x.beginPath(); x.arc(c, c, c - 1, 0, 7); x.clip(); x.fillStyle = 'rgba(8,12,24,0.72)'; x.fillRect(0, 0, W, W);
  x.translate(c, c); x.rotate(-hd); x.imageSmoothingEnabled = true; x.drawImage(mapBase, -MAPH * sc, -MAPH * sc, 2 * MAPH * sc, 2 * MAPH * sc);
  const px = (run.p.x - MT.x) * sc, pz = (run.p.z - MT.z) * sc, lx = (lipX - MT.x) * sc, lz = (lipZ - MT.z) * sc;
  x.strokeStyle = 'rgba(255,190,90,0.55)'; x.lineWidth = 2; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(px, pz); x.lineTo(lx, lz); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#ffb347'; x.beginPath(); x.arc(lx, lz, 5, 0, 7); x.fill(); x.strokeStyle = '#fff3'; x.stroke();
  x.fillStyle = '#c98a4a'; x.fillRect(view.ex.HUTPOS.x * sc - MT.x * sc - 3, view.ex.HUTPOS.z * sc - MT.z * sc - 3, 6, 6);
  x.translate(px, pz); x.rotate(hd); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -8); x.lineTo(5.5, 6); x.lineTo(0, 3); x.lineTo(-5.5, 6); x.closePath(); x.fill(); x.restore();
  x.strokeStyle = 'rgba(241,234,217,0.5)'; x.lineWidth = 2; x.beginPath(); x.arc(c, c, c - 1.5, 0, 7); x.stroke();
  $('lipd').textContent = 'LIGHT ' + Math.hypot(run.p.x - lipX, run.p.z - lipZ).toFixed(0) + ' m'; }

let lastT = performance.now(), frames = 0, slow = 0; const ft = [];
view.warm(run); stage.renderer.toneMappingExposure = expoBoard;
function loop(now) {
  const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; ft.push(dt * 1000); if (ft.length > 600) ft.shift();
  update(dt); hud(); draw(dt); frames++; if (dt > 1 / 45) slow++;
  if (!Q.has('manual')) requestAnimationFrame(loop);
}
if (!Q.has('manual')) requestAnimationFrame(loop); // ?manual: tests step and draw by hand

window.P = { get rec() { return rec; }, get ghost() { return ghost; }, MT, FN, exitPoint, EXIT, run, er, view, stage, T, BOTS, BUILD, again, get phase() { return phase; }, setBot: (n) => { bot = BOTS[n] || null; }, setMoon: (e, a) => { view.setMoon(e, a); showMoon(); }, setEye,
  stats: () => { const s = ft.slice().sort((a, b) => a - b); return { phase, frames, slow, p50: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], tris: view.tris }; },
  steps: (n) => { for (let i = 0; i < n; i++) update(STEP); hud(); }, draw: (dt = 1 / 60) => draw(dt) };
