// The branching descent, a test page: one route of ten boards played top to bottom. The ball falls through an exit onto the next board and
// lands on it a size smaller. A wrong hole cracks it and starts the board again, a hard knock is a quarter of a crack, the third crack splits it (rules/crack.js). Boards: levelgen/descent.mjs.
// Address: ?level=N (1 to 10), ?pull=0.5 (the halfway rule), ?auto (no start card), ?manual (tests step it by hand).
import { DESCENT } from '../levelgen/out/descent.js';
import { checkLevel } from '../levels/check.js';
import { makeRun, reset, start, advance, tick, STEP } from '../rules/run.js';
import { makeLife, dentAdd } from '../rules/life.js'; import { makeCracks, newTry, crackStep, split, mend } from '../rules/crack.js';
import { makeClock, clockStep, late, under, rolled } from '../rules/par.js'; import { NIGHT } from '../matter/day.js'; import { warmWax } from '../view/waxView.js'; import { makeDaySky } from '../view/daySky.js'; import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeGovernor } from '../view/governor.js';
import { makeAges } from '../shell/ages.js'; import { AGE_LOOK } from '../view/ageView.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), LAST = DESCENT.length - 1, MENDS = [5, 8], /* boards after which one crack closes */ MANUAL = Q.has('manual');
AGE_LOOK.size = 1.39; /* as the game (pages/game.js) */
const stage = makeStage($('view')), sound = makeSound(), wear = makeAges(), tilt = makeTilt((s) => { $('status').textContent = s; clearTimeout(tilt.tm); if (!/refused|blocked/.test(s)) tilt.tm = setTimeout(() => { $('status').textContent = ''; }, 3500); });
const PK = 'daedalus-descent-pull'; let pull = +(Q.get('pull') || (() => { try { return localStorage.getItem(PK); } catch (e) { return 0; } })() || 0.5);
let at = Math.max(0, Math.min(LAST, (+Q.get('level') || 1) - 1)), run = null, view = null, life = makeLife(), mode = 'card', busy = false, cracks = makeCracks(), clock = makeClock(), won = 0, broke = 0, spent = 0, way = [], tries = 0, fallT = 0, drop = null;
stage.useDay(await makeDaySky(stage.scene, stage.renderer)); warmWax(stage.renderer); const BASE = new Set(stage.scene.children); // what belongs to the stage, not to a board
const wait = (ms) => new Promise((ok) => setTimeout(ok, MANUAL ? 0 : ms)), painted = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));

// ---- the pull switch: takes effect on the ball in play, at once
const setPull = (p) => { pull = p; try { localStorage.setItem(PK, p); } catch (e) { /* private mode */ } if (run) run.board.pull = Math.pow(run.board.ball.r / 5.6, p); for (const b of document.querySelectorAll('.pull button')) b.classList.toggle('on', +b.dataset.p === p);
  $('pt').textContent = p === 1 ? 'Today: a small ball answers the tilt more slowly.' : 'Halfway: a small ball answers the tilt more freely.'; };
for (const b of document.querySelectorAll('.pull button')) b.onclick = () => setPull(+b.dataset.p);
const hud = () => { $('lvl').textContent = `${at + 1} of ${DESCENT.length}`; };
const show = () => { life.crack = sound.crack = cracks.q / 4; }; // the picture and the bell follow the cracks
const veil = (k, white) => { $('veil').style.background = white ? '#fff3da' : '#050302'; $('veil').style.opacity = k; };

// ---- the hour (matter/day.js): each board starts a little later in the day than the last. While the ball rolls the sun moves on a touch; past par it
// goes down for good, and at twice par it is night. A new try brings the board's own hour back, quickly but not at a jump
const HOUR = [0, 0.3, 0.7, 1, 1.35, 1.7, 2, 2.35, 2.6, 2.8]; let hour = 0;
function daylight(dt) { const P = DESCENT[at].par, h0 = HOUR[at], on = run.state !== 'ready', goal = on ? h0 + 0.3 * Math.min(1, rolled(clock, run) / P) + (NIGHT - h0 - 0.3) * late(clock, run, P) : h0; hour = dt ? hour + (goal - hour) * Math.min(1, dt * 5) : goal; stage.setDay(hour); }

// ---- a board
async function load(i) {
  busy = true; at = i; tries = 0; hud(); const L = { ...DESCENT[i], pull }, bad = checkLevel(L); if (bad.length) throw new Error(L.id + ': ' + bad.join('; '));
  const old = view, was = old ? stage.scene.children.filter((o) => !BASE.has(o)) : []; stage.top = Math.ceil($('hud').getBoundingClientRect().bottom); stage.resize(false); run = makeRun(L); life.coat.fill(0); life.stamps.length = life.sheds.length = 0; run.life = life; show(); newTry(cracks); clock = makeClock(); wear.load(L.id, run.board);
  stage.lens.mode = 'a'; stage.lens.k = Math.max(0, Math.min(1, (5.6 - run.ball.r) / 3.77)); await stage.setWeather(L.weather, L.sun); daylight(0); run.board.age = wear.of(L.id, run.board); view = await makeBoardView(stage.scene, run.board); for (const o of was) o.visible = false; stage.scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) if (m[k] && m[k].image) stage.renderer.initTexture(m[k]); }); /* every picture goes to the graphics side behind the veil: the last five came over in the middle of the drop */
  for (let k = 0; k < 2; k++) { view.sync(run); stage.frame(run.up); } if (old) old.clear(); /* only once the new board has been drawn: the shaders both use are then kept, not built again */ if (gov) { gov.reset(); stage.setPx(stage.pxFull()); } busy = false; }
function again() { tries++; newTry(cracks); clock = makeClock(); const rub = run.board.polish && run.board.polish.data, marks = run.board.marks.list, rims = run.board.rims.get(); reset(run); run.board.rims.set(rims); if (rub && run.board.polish) run.board.polish.set(rub); run.board.marks.set(marks); start(run); }
// the ball comes down through the hole it just left: still the old size at the top, squeezed to the new one as it lands
function fallIn(from) { const r = run.board.ball.r; drop = { t: 0, r, r0: from || r, h: 46 }; place(0); mode = 'play'; }
function place(u) { const k = Math.min(1, u / 0.75), r = drop.r0 + (drop.r - drop.r0) * k * k * (3 - 2 * k); run.ball.r = r; run.ball.p.y = r + drop.h * (1 - u * u); }

async function next(hole) { const from = run.board.ball.r, out = at === LAST; way.push(hole.exit ? 'right' : 'left'); const fast = under(clock, run, DESCENT[at].par), past = DESCENT[at].name; if (fast) won++; mode = 'move'; spent += run.t; wear.keep(DESCENT[at].id, run.board); veil(1, out); await wait(240);
  if (out) { view.cut.stop(); const n = way.length; at = 0; card('Out', `Daylight. ${n} ${n === 1 ? 'board' : 'boards'}, ${Math.round(spent)} seconds of rolling, ${tally()}. ${won} won for time attack.`, 'Descend again'); await load(0); veil(0); return; }
  const closed = MENDS.includes(at + 1) && mend(cracks); show(); $('name').textContent = DESCENT[at + 1].name; for (const say of [fast ? `${past} is yours in time attack` : `${past}: too late for time attack`, closed ? (closed < 4 ? 'The crack closes' : 'One crack closes') : '']) if (say) { const s = document.createElement('small'); s.textContent = say; $('name').appendChild(s); } $('name').style.opacity = 1; await painted(); const t0 = performance.now(); await load(at + 1); await wait(Math.max(0, (closed ? 1900 : 1400) - (performance.now() - t0))); $('name').style.opacity = 0; veil(0); last = performance.now(); fallIn(from); }

// ---- the start card, and the end of a descent
const tally = () => `${cracks.falls} ${cracks.falls === 1 ? 'fall' : 'falls'}, ${cracks.knocks} hard ${cracks.knocks === 1 ? 'knock' : 'knocks'}`;
function card(t, s, go) { mode = 'card'; $('t').textContent = t; $('s').textContent = s; $('go').textContent = go; $('card').style.display = 'flex'; picks(); }
function picks() { $('lv').innerHTML = ''; DESCENT.forEach((_, i) => { const b = document.createElement('button'); b.textContent = i + 1; if (i === at) b.className = 'on'; b.onclick = async () => { if (busy) return; cracks = makeCracks(); show(); $('go').textContent = 'Descend'; await load(i); picks(); }; $('lv').appendChild(b); }); }
const askTilt = async () => { const ok = await tilt.ask(); $('allow').style.display = ok ? 'none' : 'block'; }; $('allow').onclick = askTilt; $('status').onclick = () => { if (tilt.src !== 'phone') askTilt(); };
function begin() { if (busy) return; sound.unlock(); askTilt(); way = []; won = 0; spent = 0; broke = 0; life = makeLife(); run.life = life; cracks = makeCracks(); show(); hud(); $('card').style.display = 'none'; reset(run); last = performance.now(); fallIn(); }
$('go').onclick = async () => { if (busy) return; if (split(cracks)) { sound.unlock(); askTilt(); await load(0); } begin(); }; /* a split ball starts again at the top */

// ---- the loop
let last = performance.now(); const gov = MANUAL || Q.has('nogov') ? null : makeGovernor(stage, { say: (g) => { $('gov').textContent = g.pace === 2 ? '30' : '60'; } });
function step(dt) { let eye = null; const cut = view.cut;
  if (mode === 'play' && drop) { drop.t += dt; const u = Math.min(1, drop.t / 0.42); place(u); if (u >= 1) { run.ball.r = drop.r; run.ball.p.y = drop.r; drop = null; sound.cut('tray', 0.5); start(run); } }
  else if (broke) { broke += dt; if (broke > 1.1) { broke = 0; ended(); } } /* split on the board by a knock: everything stops, and you look at it */
  else if (cut.active) { const c = cut.step(dt); if (c) { eye = c.eye; for (const [n, k] of c.sounds) sound.cut(n, k); } fallT += dt;
    if (run.state === 'won' && mode === 'play' && (fallT > (at === LAST ? 0.45 : 0.8))) next(run.ball.hole || run.board.holes.find((h) => h.end));
    else if (run.state === 'lost' && (!c || fallT > (tries ? 1.1 : 1.8))) { cut.stop(); eye = null; if (split(cracks)) ended(); else again(); } }
  else if (mode === 'play') { const [tx, tz] = tilt.read(), ev = advance(run, dt, tx, tz); sound.frame(run, ev, dt); clockStep(clock, run);  const more = crackStep(cracks, run, ev); if (more) { show(); sound.cracked(split(cracks) ? 3 : more / 4); if (split(cracks) && run.state === 'play') { spent += run.t; broke = 0.001; } } { const A = run.board.age, b = run.ball; if (A) { A.fromRims(run.board); if (run.state === 'play' && b.contact && !b.hole) A.roll(b.p.x, b.p.z); else A.lift(); } }
    if (run.state === 'won' || run.state === 'lost') { fallT = 0; if (run.state === 'lost') { spent += run.t; dentAdd(life, run.ball.q, (Math.random() - 0.5) * 1.4, -0.6, (Math.random() - 0.5) * 1.4, 0.03 + 0.02 * Math.random(), 0); wear.keep(DESCENT[at].id, run.board); } cut.start(run.ball.hole, run.ball, 3); } }
  { const B = run.ball, lead = run.state === 'play' ? run.acc || 0 : 0, p = { ...B.p }; B.p.x += B.v.x * lead; B.p.y += B.v.y * lead; B.p.z += B.v.z * lead; daylight(dt); view.sync(run); stage.frame(run.up, eye); B.p.x = p.x; B.p.y = p.y; B.p.z = p.z; } } /* drawn where it is now, between whole rule steps (as the game) */
function ended() { const n = at + 1; wear.keep(DESCENT[at].id, run.board); card('The ball split', `On board ${n}, after ${tally()}.`, 'From the top'); again(); run.state = 'ready'; }
function frame(now) { requestAnimationFrame(frame); if (!run || busy || mode === 'move') { last = now; return; } if (gov && gov.skip(now)) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); if (gov) gov.drawn(now); }
addEventListener('resize', () => { if (!busy && run && mode !== 'move') { stage.top = Math.ceil($('hud').getBoundingClientRect().bottom); stage.resize(false); } });

await load(at); setPull(pull); card('The descent', 'Ten boards down. A wrong hole cracks the ball, and the third crack splits it. Leave a board before the light goes and it is yours in time attack. In this test both exits lead to the same next board.', 'Descend');
if (Q.has('auto')) { $('card').style.display = 'none'; reset(run); fallIn(); }
window.D = { get run() { return run; }, get view() { return view; }, get at() { return at; }, get mode() { return mode; }, get cracks() { return cracks; }, get life() { return life; }, show, get way() { return way; }, stage, DESCENT, load, step, setPull, STEP, tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) tick(run, tx, tz); }, put: (x, z) => { run.ball.p.x = x; run.ball.p.z = z; run.ball.v.x = run.ball.v.z = 0; } };
if (!MANUAL) requestAnimationFrame(frame);
