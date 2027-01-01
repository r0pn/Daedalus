// The game with its screens: title over a board the author bot keeps rolling, runs, boards, loading, play with pause,
// result, end of run, records and settings. The boards are the generator's runs 1 to 3 (bare wood for now);
// run 4 (rally) shows shut until its gravity track exists. Screens live in shell/screens.js, the save in shell/save.js.
// Address: ?run=N&level=N (go straight to that board), ?all (every board open), ?manual (tests step it), ?screen=name.
import * as THREE from 'three';
import { SHIPPED } from '../levels/shipped.js'; import { GEN as R5 } from '../levelgen/out/run-5.js'; const { 1: R1, 2: R2, 3: R3, 4: R4 } = SHIPPED; /* the shipped boards: one list for the game, the tests and the gate */
import { INFO } from '../levelgen/out/runs-info.js';
import { checkLevel } from '../levels/check.js';
import { makeRun, reset, start, advance, tick, STEP, TILT_MAX, fairWeather } from '../rules/run.js';
import { makeBot } from '../rules/bot.js';
import { makeLife } from '../rules/life.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { WEATHER } from '../matter/weather.js';
import { makeGovernor } from '../view/governor.js';
import { makeSave, MEDALS } from '../shell/save.js'; import { makeFeedback } from '../shell/feedback.js';
import { makeScreens } from '../shell/screens.js';
import { makePilot } from '../shell/pilot.js';
import { LINES } from '../shell/lines.js';
import { makeMenuBoard } from '../shell/menuBoard.js'; import { makeGhosts } from '../shell/ghosts.js'; import { makeAges } from '../shell/ages.js'; import { AGE_LOOK } from '../view/ageView.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), RUNS = { 1: R1.map((b) => ({ ...b, id: 'w1-' + b.id.slice(3) })) /* run 1 redone Dec 30 (short-screen boards): fresh ids, so best times from the old run 1 (b18-*) or the menu test page (r1-*, same site storage) never attach to the new boards */, 2: R2.map((b) => ({ ...b, id: 's2-' + b.id.slice(3) })) /* run 2 redone Dec 30 as 'Smaller': fresh ids, old r2-* bests stay with the old boards */, 3: R3.map((b) => ({ ...b, id: 'n3-' + b.id.slice(3) })) /* the Rain run (robert Dec 31: 'Yes, Rain as run 3 now'): fresh ids, bests from the old ground set (r3, g3 ids) stay with those boards */, 4: R4, ...(new URLSearchParams(location.search).has('mud') ? { 5: R5.map((b) => ({ ...b, id: 'm5-' + b.id.slice(3) })) } : {}) /* the Mud run, test only (robert Jan 1 11:59 PM): reached with ?mud&run=5&level=N until it is checked */ }, TOP = 3 /* runs 1-3 play here; run 4 (the gravity run) plays on its own page, run4.html, and writes its times into the same save */;
const ABOUT = { 1: 'One ball on plain wood. Each board adds a turn or a hole.', 2: 'The ball shrinks at every act.', 3: 'Rain sets in: drizzle, then storm. Puddles cut the grip.', 4: 'A wooden marble track, speed from height.' };
{ const pr = document.createElement('div'); pr.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);width:1px;visibility:hidden'; document.body.appendChild(pr);
  if (!pr.offsetHeight && (Q.has('safe') || navigator.standalone || window.Capacitor || matchMedia('(display-mode: standalone)').matches)) { document.documentElement.style.setProperty('--top', '59px'); document.documentElement.style.setProperty('--bot', '34px'); } pr.remove(); } /* Mac 1430: pause under the Dynamic Island when no inset is reported */
const save = makeSave(), set = save.set, mine = makeGhosts(), wear = makeAges(); AGE_LOOK.size = 1.39; /* robert's accepted damage-sandbox setting (Size 139%, Dec 29) */ if (set.openV !== 1) { save.setting('openAll', true); save.setting('openV', 1); } /* robert Dec 31: 'open all levels so i dont have to finish one to test it all' (Settings > Testing turns it off) */ if (set.ghostV !== 2) { save.setting('ghostV', 2); save.setting('ghost', 'mine'); } /* robert Dec 30: 'yes to race your own ghost': on for everyone once */ { const open = save.isOpen.bind(save), old1 = Array.from({ length: 23 }, (_, k) => 'b18-' + (k + 1)); save.isOpen = (runs, rn, at) => open(runs, rn, at) || (rn === 2 && at === 0 && old1.every((id) => save.best(id))) || (rn === 3 && at === 0 && Array.from({ length: 23 }, (_, k) => 'r2-' + String(k + 1).padStart(2, '0')).every((id) => save.best(id))); } /* whoever finished the old run 1 keeps run 2 open after the Dec 30 run 1 swap */ if (Q.has('all')) set.openAll = true;
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; clearTimeout(tilt.tm); tilt.tm = setTimeout(() => { $('status').textContent = ''; }, 4000); }), sound = makeSound(), life = makeLife(), menuLife = makeLife();
const runName = (r) => ({ 1: 'WOOD', 2: 'SMALLER', 3: 'RAIN', 4: 'RALLY', 5: 'MUD' })[r] || 'Run ' + r; /* Kenji's words (ui-spec-kojima-1230) */
const word = (r) => runName(r).charAt(0) + runName(r).slice(1).toLowerCase(), boardName = (r, i) => { const n = ((RUNS[r] && RUNS[r][i] && RUNS[r][i].name) || '').replace(/^R\d+\s+/, ''); return `Board ${i + 1} · ${n.replace(/\s*\d+$/, '') || word(r)}`; }; /* a board's own name ("Board 2 · Rail"); numbered placeholder names fall back to the run's word */
// the ball is one ball for the whole game: its dents, scratches and ageing are kept on this phone between sessions (robert: marks on the ball are permanent)
const BALL_KEY = 'daedalus-ball-1'; function keepBall() { try { localStorage.setItem(BALL_KEY, JSON.stringify({ dents: life.dents, sc: life.sc, age: life.age, seed: life.seed })); } catch (e) { /* private mode */ } }
{ try { const k = JSON.parse(localStorage.getItem(BALL_KEY) || 'null'); if (k && Array.isArray(k.dents) && Array.isArray(k.sc)) { life.dents = k.dents; life.sc = k.sc; if (Array.isArray(k.age)) life.age = k.age; if (k.seed) life.seed = k.seed; life.redo = true; life.rev++; } } catch (e) { /* a broken save starts a new ball */ } }
const apply = () => { tilt.full = set.sens; tilt.mode = set.control; sound.setVolume(set.sound); window.__dHaptics = !!set.haptics; /* the iPhone app's haptics read this */ }; apply();

let rn = 1, at = 0, run = null, view = null, bot = null, mode = 'menu', paused = false, busy = false, endT = 0, top = 0, asked = false, loaded = '';
const L = () => RUNS[rn][at], info = (r = rn, i = at) => (INFO[r] && INFO[r].levels[i]) || {}, label = (r = rn, i = at) => `Run ${r} · Board ${i + 1}`;
const shareUnder = (t, r = rn, i = at) => { const c = info(r, i).crowd && info(r, i).crowd.curve; if (!c || !t) return null; let s = 0; for (const [p, v] of c) if (v !== null && v <= t) s = p; return s / 100; };
const topOf = (t, r, i) => { const s = shareUnder(t, r, i); return s === null ? '' : 'est. top ' + Math.max(1, Math.round(s * 100)) + '%'; }; /* estimated from simulated players (levelgen/crowd.mjs), not real ones: said so on screen (one-system audit Dec 31) */

// ---- the board under the screens
async function load(r, i) { rn = r; at = i; return build(RUNS[r][i], false); }
const loadMenu = () => build(MENU, true); /* the title's own board (shell/menuBoard.js), never a played one */
async function build(B, look) { const key = look ? 'menu' : B.id; if (loaded === key && run) { fresh(); return; }
  busy = true; const B2 = fairWeather(B); const bad = checkLevel(B2); if (bad.length) throw new Error(B.id + ': ' + bad.join('; '));
  if (view) view.clear(); { const hb = $('hud') && $('hud').getBoundingClientRect(); stage.top = look ? 0 : Math.ceil(hb && hb.height ? hb.bottom : 0); } /* the board fits below the header (engine stage.top, Mac on 1700: the header covered its top rim) */ stage.resize(!look && !!(B2.cover || B2.water || B2.floor === 'ice' || !!(WEATHER[B2.weather] && WEATHER[B2.weather].rain))); run = makeRun(B2) /* one board shape on every screen (core/board.js SHAPE, robert Dec 30) */; const lf = look ? menuLife : life; lf.coat.fill(0); lf.frost = 0; lf.ice = 0; lf.stamps.length = lf.sheds.length = 0; run.life = lf; /* the title's ball is not the player's ball: nothing it meets marks the saved ball */ run.noWear = !!look; if (!look) wear.load(B.id, run.board); /* the wear the ball feels, put back as it was left (robert Dec 31: 'Feel it, and keep it'); the title's board never wears */
  stage.lens.mode = 'a'; stage.lens.k = look ? 0 : Math.max(0, Math.min(1, (5.6 - run.ball.r) / 3.77)); /* robert Dec 29: 'just stick to A' (as the play page) */ await stage.setWeather(B2.weather, B2.sun); if (!look && !B2.cover && B2.floor !== 'ice') run.board.age = wear.of(B.id, run.board); /* the board's own wear, kept between sessions (shell/ages.js) */ view = await makeBoardView(stage.scene, run.board); view.showBall(!look); if (!look) ghostLine(); bot = makeBot(run.board);
  for (let k = 0; k < 2; k++) { view.sync(run); stage.frame(run.up); } loaded = key; endT = 0; top = 0; busy = false; }
function fresh() { mine.begin(); if (view && view.cut && view.cut.active) view.cut.stop(); /* a retry or a new board ends a fall scene */ const rubbed = run.board.polish && run.board.polish.data, marks = run.board.marks.list, rims = run.board.rims.get(); reset(run); run.board.rims.set(rims); if (rubbed && run.board.polish) run.board.polish.set(rubbed); run.board.marks.set(marks); if (bot) bot.reset(); endT = 0; top = 0; }

// ---- the author bot's line as a ghost, played in the bot's own time (as on the runs page)
const ghost = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec3 vN, vV; void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); float a = .06 + .62 * pow(f, 2.2); float hi = pow(max(0., dot(normalize(vN), normalize(vec3(-.4, .5, .77)))), 24.); gl_FragColor = vec4(mix(vec3(.93, .74, .45), vec3(1.), hi), min(.85, a + .5 * hi)); }' }) /* a glass ball: clear in the middle, a warm bronze rim and one glint (Mac on 0030: the flat pale disc read as a hole cover) */); ghost.visible = false; stage.scene.add(ghost); let gT = [];
function ghostLine() { const ln = L().line || [], zs = run.board.zs; gT = []; let t = 0; for (let i = 0; i < ln.length; i++) { if (i) t += 2 * Math.hypot(ln[i][0] - ln[i - 1][0], (ln[i][1] - ln[i - 1][1]) * zs) / Math.max(8, ln[i][2] + ln[i - 1][2]); gT.push([t, ln[i][0], ln[i][1] * zs]); }
  const a = L().medals && L().medals.author; if (a && t > 0) for (const g of gT) g[0] *= a / t; ghost.scale.setScalar(run.ball.r); }
const gq = [0, 0, 0];
function ghostAt(t) { if (mode === 'play' && set.ghost === 'mine' && run.state !== 'ready') { const q = run.state === 'play' ? mine.at(L().id, t, gq) : null; ghost.visible = !!q && q[1] > 0 && Math.hypot(q[0] - run.ball.p.x, q[2] - run.ball.p.z) > run.ball.r * 1.6; if (q) ghost.position.set(q[0], q[1], q[2]); return; } /* hidden while it overlaps your ball: at the start both sit on the same spot and it read as a pale flat disc on the ball (Mac on 0015, board 7) */ /* only while you play, and never once it has dropped below the floor: after a win the new best's ghost sat parked down the finish hole, a grey disc under the result card (engine thread, Dec 30) */ /* your own best run, played back by the clock (shell/ghosts.js) */ if (mode !== 'play' || set.ghost !== 'bot' || !gT.length || run.state === 'ready') { ghost.visible = false; return; } let i = 1; while (i < gT.length - 1 && gT[i][0] < t) i++; const a = gT[i - 1], b = gT[i], f = Math.max(0, Math.min(1, (t - a[0]) / ((b[0] - a[0]) || 1))); ghost.visible = t <= gT[gT.length - 1][0] + 0.05; ghost.position.set(a[1] + (b[1] - a[1]) * f, run.ball.r, a[2] + (b[2] - a[2]) * f); }

// ---- what the title offers: the board after the last one finished, or the last one played
function nextBoard() { let { run: r, at: i } = save.last; if (!RUNS[r]) { r = 1; i = 0; } if (!RUNS[r][i] || !save.isOpen(RUNS, r, i)) { i = RUNS[r].findIndex((b, k) => save.isOpen(RUNS, r, k) && !save.best(b.id)); if (i < 0) i = 0; } /* a save from before a run was redone points at a board that is now shut (Mac on 1455: 'Board 23' with an old run 1 save): go to the first open board not yet finished */ const fin = save.last.done === undefined ? !!save.best(RUNS[r][i].id) : save.last.done && !!save.best(RUNS[r][i].id); /* finished when last played, not just finished once */ if (fin && i + 1 < RUNS[r].length && save.isOpen(RUNS, r, i + 1)) i++; else if (fin && i + 1 === RUNS[r].length && RUNS[r + 1] && save.isOpen(RUNS, r + 1, 0)) { r++; i = 0; } return [r, i]; }
function titleInfo() { const [r, i] = nextBoard(), any = Object.keys(RUNS).some((k) => RUNS[k].some((b) => save.level(b.id))); return { label: any ? 'Continue' : 'New game', sub: `Run ${r} · ${boardName(r, i)}`, tip: tilt.src === 'phone' ? '' : 'Tilt the phone. Tap once if the board stays still.' }; }


// ---- screens and what their taps do
const CB = {
  go(n, from) { if (n === 'title') { menuMode(); scr.title(titleInfo()); }
    else if (n === 'runs') scr.runs(runCards());
    else if (n === 'levels') scr.levels(rn, runName(rn), RUNS[rn].map((b, i) => ({ open: save.isOpen(RUNS, rn, i), medal: (save.level(b.id) || {}).medal, best: save.best(b.id), here: i === at })));
    else if (n === 'records') this.records(rn, 'Mine');
    else if (n === 'settings') scr.settings(set, from || 'title', 'Build ' + document.getElementById('build').firstChild.textContent.trim() + '. Times and medals are kept on this phone.' + (FB() && FB().on ? ' ' + FB().note : ''));
    else if (n === 'pause') scr.pause(`Run ${rn} · ${boardName(rn, at)}`);
    else if (n === 'runend') runEnd(); },
  nextRun() { if (RUNS[rn + 1] && save.isOpen(RUNS, rn + 1, 0)) play(rn + 1, 0); else this.go('title'); }, /* a finished run leads into the next run's title card, not back to the menu (studio item 3) */
  records(r, scope) { scr.records([1, 2, 3, 4].map((n) => ({ n, open: !!RUNS[n] })), r, RUNS[r].map((b, i) => ({ name: b.name, best: save.best(b.id), medal: (save.level(b.id) || {}).medal, top: topOf(save.best(b.id), r, i), open: save.isOpen(RUNS, r, i) })), save.tally(RUNS, r), scope); },
  pickRun(r) { if (!RUNS[r]) return; rn = r; const i = RUNS[r].findIndex((b, k) => save.isOpen(RUNS, r, k) && !save.best(b.id)); at = i < 0 ? 0 : i; this.go('levels'); },
  pickLevel(r, i) { play(r, i); }, play() { const [r, i] = nextBoard(); play(r, i); },
  set(k, v) { save.setting(k, v); apply(); if (k === 'saver') gov.reset(); if (k === 'control' && v === 'tilt') askTilt(); }, wipe() { save.wipe(); mine.wipe(); wear.wipe(); },
  resume() { paused = false; sound.pause(false); scr.show(null); last = performance.now(); },
  restart() { this.resume(); armed = false; fresh(); start(run); },
  quit(to) { paused = false; sound.pause(false); mode = 'menu'; fresh(); this.go(to); },
  again() { scr.show(null); armed = false; fresh(); start(run); },
  next() { if (at + 1 < RUNS[rn].length) play(rn, at + 1); else if (save.runDone(RUNS, rn)) runEnd(); else this.quit('levels'); },
};
const scr = makeScreens(CB);
function runCards() { const c = [1, 2, 3, 4].map((n) => { const t = save.tally(RUNS, n), open = save.isOpen(RUNS, n, 0); return { n, name: runName(n), about: ABOUT[n], done: t.done, count: RUNS[n].length, gold: t.medals[4] + t.medals[5], open, why: `Finish run ${n - 1} to open` }; });
  return c; }
let gain = null; try { gain = JSON.parse(sessionStorage.getItem('daedalus-gain')); sessionStorage.removeItem('daedalus-gain'); } catch (e) {} /* the rally's last finish, carried over the page hop */
function runEnd() { const t = save.tally(RUNS, rn), nx = RUNS[rn + 1], g = gain && gain.run === rn ? gain.v : 0; mode = 'menu'; scr.runend({ rn, name: runName(rn), total: t.total || t.sum, gain: g, medals: t.medals, opens: nx ? `Run ${rn + 1} · ${runName(rn + 1)} is open` : '', opensRun: !!nx }); }

// ---- the board as a menu background: the author bot rolls it, again and again
const MENU = makeMenuBoard(); /* robert Dec 30: no ball behind the menu; a close, very slow oval fly-over of a dense maze at dusk */
async function menuMode() { mode = 'menu'; paused = false; if (busy) return; if (loaded !== 'menu') await loadMenu(); fresh(); }
async function play(r, i) { if (!save.isOpen(RUNS, r, i) || busy) return; if (r === 4) { save.played(r, i); keepBall(); scr.loading({ name: boardName(r, i) }); try { sessionStorage.setItem('daedalus-next', boardName(r, i)); } catch (e) {} setTimeout(() => { location.href = 'run4.html?track=' + (i + 1) + '&from=game'; }, 170); return; } /* the same fade to black as between boards */ if (!asked) { asked = true; sound.unlock(); askTilt(); }
  const B = RUNS[r][i], M = B.medals, same = loaded === B.id;
  if (!same) scr.loading({ name: boardName(r, i) });
  if (!same) await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); /* paint the loading card before the board build holds the page (Mac 1430: never seen) */
  const t0 = performance.now(); await load(r, i); if (!same) await new Promise((ok) => setTimeout(ok, Math.max(0, 900 - (performance.now() - t0)))); /* the card stays long enough to read its name */
  if (i === 0) { await new Promise((ok) => scr.card1('RUN ' + r, runName(r), ok)); scr.show(null); await new Promise((ok) => setTimeout(ok, 170)); } /* the clock starts once the card has faded (Mac 0032) */ /* a run opens like a chapter (Hana, accepted by Kenji) */
  fresh(); save.played(r, i); mode = 'play'; swoop = 1; armed = true; paused = false; $('chip').textContent = boardName(r, i); scr.show(null); last = performance.now(); } /* the clock starts when the swoop lands (Mac menu-1130: it ran 0.7 s during the swoop) */
const askTilt = async () => { if (set.control === 'drag') return; const ok = await tilt.ask(); $('allow').style.display = ok ? 'none' : 'block'; };
$('allow').onclick = askTilt; $('s-title').addEventListener('click', () => { if (!asked) { asked = true; sound.unlock(); askTilt(); } }); addEventListener('click', () => sound.unlock(), { capture: true }); /* sound may only start from a tap: any tap on any screen */ $('pz').onclick = () => { if (mode !== 'play' || paused || run.state !== 'play') return; paused = true; sound.pause(true); CB.go('pause'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) keepBall(); if (document.hidden && mode === 'play' && !paused && run && run.state === 'play') $('pz').onclick(); });

function won() { if (!BN.pilot) mine.finish(L().id, run.t, run.ball.p); const B = L(), M = B.medals, was = save.tally(RUNS, rn).total, r = save.finish(B.id, run.t, M), now = save.tally(RUNS, rn).total, ord = [[2, 'bronze', M && M.bronze], [3, 'silver', M && M.silver], [4, 'gold', M && M.gold], [5, 'author', M && M.author]];
  const nm = ord.find((o) => o[0] > r.got && o[2]);
  scr.result({ label: `Run ${rn} · ${boardName(rn, at)}`, t: run.t, got: r.got, best: r.best, was: r.was, isBest: r.isBest, nextLabel: at + 1 < RUNS[rn].length ? 'Next' : save.runDone(RUNS, rn) ? 'Finish run' : 'Boards', nextMedal: nm ? `${nm[1][0].toUpperCase() + nm[1].slice(1)} at ${nm[2].toFixed(2)} s` : '', runSum: now, runWas: was, rate: !BN.pilot && FB() && FB().on && !FB().rated(B.id) ? { max: FB().max, send: (n, note) => FB().rate(B.id, `R${rn}L${at + 1}`, n, note, run.t) } : null }); gain = { run: rn, v: was && now ? was - now : 0 }; } /* once a run is complete every finish shows its sum of bests (robert Dec 30: it vanished after a replay) */

// ---- the loop
let last = performance.now(); const GOV = !Q.has('manual') && !Q.has('nogov');
const gov = makeGovernor(stage, { say: (g) => { const e = $('gov'); if (e) e.textContent = (g.pace === 2 ? '30' : '60') + ' · ' + stage.px; } });
const OPAQUE = { loading: 1 }; /* the other screens are see-through: the board keeps living behind them */
function frame(now) {
  if (!Q.has('manual')) requestAnimationFrame(frame);
  if (!run || busy || paused || OPAQUE[scr.cur]) { last = now; return; } /* nothing moves behind a full screen or a pause: the phone rests */
  if (set.saver && now - last < 29) return; if (GOV && gov.skip(now)) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); if (GOV) gov.drawn(now);
}
function step(dt) {
  const [tx, tz] = tilt.read(), ui = document.documentElement.style; lean[0] += (tx / TILT_MAX - lean[0]) * Math.min(1, dt * 6); lean[1] += (tz / TILT_MAX - lean[1]) * Math.min(1, dt * 6); ui.setProperty('--tx', (-lean[0]).toFixed(3)); ui.setProperty('--tz', (-lean[1]).toFixed(3)); /* parallax: the menu layers and the eye move against the tilt, each by its depth (robert Dec 30: more) */
  let cutEye = null; const cutV = view && view.cut;
  if (mode !== 'menu' && cutV && cutV.active) { const c = cutV.step(dt); if (c) { cutEye = c.eye; for (const [n, k] of c.sounds) sound.cut(n, k); } else { fresh(); start(run); } } /* the fall scene plays in place of the rules (engine view/cutView.js, robert's lost animation); when it ends the board starts again */
  else if (mode !== 'menu') { const ev = BN.pilot ? (BN.ms.push(dt * 1000), BN.pilot.advance(dt)) : advance(run, dt, tx, tz); sound.frame(run, ev, dt);
    { const A = run.board.age; if (A && !BN.pilot) { A.fromRims(run.board); /* the hole edges are worn by the rules (matter/rims.js); the look reads them */ const b = run.ball; if (run.state === 'play' && b.contact && !b.hole) A.roll(b.p.x, b.p.z); else A.lift(); } } /* the ball wears the hole edges it leans on and rubs the painted line (matter/age.js, look only) */
    if (run.state === 'play' && !BN.pilot) mine.note(run.t, run.ball.p);
    if (run.state === 'play') { const sp = Math.hypot(run.ball.v.x, run.ball.v.z); top = Math.max(top, sp); $('clock').innerHTML = run.t.toFixed(2) + (set.clock ? ' <em>· ' + Math.round(sp) + ' mm/s</em>' : ''); }
    if (BN.pilot && (run.state !== 'play' || run.t > 60)) { benchDone(); return; }
    if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = performance.now(); if (run.board.age && !BN.pilot) wear.keep(L().id, run.board); if (!BN.pilot && FB()) FB().ended(L().id, `R${rn}L${at + 1}`, run.state === 'won', run.t); if (run.state === 'won') won(); else { save.fell(L().id); if (cutV && !BN.pilot && run.ball.hole) cutV.start(run.ball.hole, run.ball); } keepBall(); }
    if (endT && run.state === 'lost' && !(cutV && cutV.active) && performance.now() - endT > 900) { fresh(); start(run); } }
  ghostAt(run.t); { const B = run.ball, lead = run.state === 'play' && !(B.tube && B.tube.ph !== 'rise') ? run.acc || 0 : 0, px = B.p.x, py = B.p.y, pz = B.p.z; /* draw the ball where it is NOW, between whole rule steps (engine 8a78533, as pages/play.js): slowed motion no longer stutters */ if (lead) { B.p.x += B.v.x * lead; B.p.y += B.v.y * lead; B.p.z += B.v.z * lead; } view.sync(run); const e = eyeFor(dt); stage.frame(run.up, cutEye || e); B.p.x = px; B.p.y = py; B.p.z = pz; }
}
// the menu's eye: low over the near end of the board, drifting slowly; a board that starts swoops down to the playing view
let swoop = 0, drift = 0; const lean = [0, 0], EK = { a: 0.32, b: 0.34, y: 45, ahead: 0.55, inward: 0.35, period: 150, fov: 52, sway: 6 }, EYE = { k: 1, pos: [0, 0, 0], look: [0, 0, 0], fov: 46 };
// the menu's eye: close over the maze, going round an oval once every EK.period seconds, looking ahead and a little inward
// (robert Dec 30: 'camera close turning over the maze in a oval shape infinite loop, very slow fly over'); the tilt sways it for depth
let armed = false;
function eyeFor(dt) { drift += dt; if (mode === 'play') { swoop = Math.max(0, swoop - dt / 0.9); if (!swoop) { if (armed) { armed = false; start(run); } return null; } } const W = stage.W, H = stage.H, k = mode === 'play' ? swoop * swoop * (3 - 2 * swoop) : 1;
  const th = drift * 2 * Math.PI / EK.period, ta = th + EK.ahead, ox = (t) => Math.cos(t) * W * EK.a, oz = (t) => Math.sin(t) * H * EK.b;
  EYE.k = k; EYE.pos[0] = ox(th) + lean[0] * EK.sway; EYE.pos[1] = EK.y + Math.sin(drift * 0.21) * 1.5; EYE.pos[2] = oz(th) + lean[1] * EK.sway;
  EYE.look[0] = ox(ta) * (1 - EK.inward); EYE.look[1] = 0; EYE.look[2] = oz(ta) * (1 - EK.inward); EYE.fov = EK.fov; return EYE; }
addEventListener('resize', () => { if (!busy && run) { const m = loaded === 'menu'; loaded = ''; (m ? loadMenu() : load(rn, at)).then(() => fresh()); } });

// ---- start: the last board played rolls under the title (or the address's board starts at once)
{ const [r, i] = nextBoard(), qr = RUNS[+Q.get('run')] ? +Q.get('run') : 0, ql = Math.max(0, (+Q.get('level') || 1) - 1);
  if (qr === 4) { await loadMenu(); rn = qr; at = ql; CB.go(Q.get('screen') || 'levels', 'levels'); } /* back from run 4's page */
  else if (qr || Q.has('level')) { await load(qr || r, ql); play(qr || r, ql); } else { await loadMenu(); CB.go(Q.get('screen') || 'title'); } }
{ const pre = $('pre'); if (pre) { pre.style.transition = 'opacity .16s'; pre.style.opacity = 0; setTimeout(() => pre.remove(), 170); } } /* the black cover painted before the bundle ran (back from the rally) */
// ---- ?bench: the author bot plays every board of runs 1-3 in the real game page, frame times measured (the release gate's playthrough).
// ?bench=2,3 picks runs; ?bench&from=r-i starts there. Nothing goes into the save. Ends with a table on screen and BENCH {json} in the console.
const BN = { list: [], k: 0, rows: [], pilot: null, ms: [] };
let fb = null; function FB() { if (!fb && !Q.has('bench')) { const b = document.getElementById('build'); fb = makeFeedback(b ? b.firstChild.textContent.trim() : '?', Q.has('nofb')); } return fb; } /* friends' play-test rows (shell/feedback.js): off for ?bench and ?nofb */
async function benchNext() { if (BN.k >= BN.list.length) return benchEnd(); const [r, i] = BN.list[BN.k], B = RUNS[r][i]; $('chip').textContent = `bench ${BN.k + 1}/${BN.list.length} · ${r} · ${i + 1}`;
  BN.pilot = null; await load(r, i); fresh(); mode = 'play'; swoop = 0; scr.show(null); start(run); for (let q = 0; q < 30; q++) { view.sync(run); } BN.ms = []; BN.t0 = performance.now(); BN.pilot = LINES[B.id] ? makePilot(run, LINES[B.id]) : null; run.noWear = true; /* the bench pilot leaves the player's board as found */ if (!BN.pilot) { BN.rows.push({ id: B.id, r, i: i + 1, out: 'no line' }); BN.k++; benchNext(); } last = performance.now(); }
function benchDone() { const B = L(), m = BN.ms.slice(3).sort((a, b) => a - b), n = m.length || 1, avg = m.reduce((a, b) => a + b, 0) / n, q = (f) => m[Math.min(m.length - 1, Math.floor(f * m.length))] || 0;
  BN.rows.push({ id: B.id, r: rn, i: at + 1, name: B.name, ground: (B.cover && B.cover.mat) || B.floor, weather: B.weather, out: run.state === 'play' ? 'stall' : run.state, t: +run.t.toFixed(2), bot: LINES[B.id].t, bronze: B.medals && B.medals.bronze, frames: m.length, avg: +avg.toFixed(1), p95: +q(0.95).toFixed(1), worst: +q(1).toFixed(1), over20: +(100 * m.filter((x) => x > 20).length / n).toFixed(1), over33: +(100 * m.filter((x) => x > 33).length / n).toFixed(1), px: stage.px, load: Math.round(BN.t0 - BN.tl) });
  BN.pilot = null; BN.k++; BN.tl = performance.now(); setTimeout(benchNext, 300); }
function benchEnd() { mode = 'menu'; const T = BN.rows, el = document.createElement('pre'); el.id = 'bench'; el.style.cssText = 'position:fixed;inset:0;overflow:auto;margin:0;padding:12px;background:#000d;color:#eee;font:10px/1.35 ui-monospace,Menlo,monospace;z-index:99';
  const won = T.filter((o) => o.out === 'won').length, bad = T.filter((o) => o.out !== 'won'); el.textContent = `BENCH ${document.getElementById('build').firstChild.textContent.trim()}  ${won}/${T.length} won  ${navigator.userAgent.slice(0, 60)}\nid      ground weather   out   t     bot   avg  p95  worst >20% >33% px\n` + T.map((o) => `${String(o.id).padEnd(7)} ${String(o.ground || '').padEnd(6)} ${String(o.weather || '').padEnd(9)} ${String(o.out).padEnd(5)} ${String(o.t).padEnd(5)} ${String(o.bot).padEnd(5)} ${String(o.avg).padEnd(4)} ${String(o.p95).padEnd(4)} ${String(o.worst).padEnd(5)} ${String(o.over20).padEnd(4)} ${String(o.over33).padEnd(4)} ${o.px}`).join('\n') + (bad.length ? '\nNOT WON: ' + bad.map((o) => o.id + ' ' + o.out).join(', ') : '');
  document.body.appendChild(el); console.log('BENCH ' + JSON.stringify(T)); window.BENCH = T; }
if (Q.has('bench')) { const want = (Q.get('bench') || '1,2,3').split(',').map(Number).filter((r) => RUNS[r] && r <= TOP), [fr, fi] = (Q.get('from') || '1-1').split('-').map(Number); for (const r of want) RUNS[r].forEach((b, i) => { if (r > fr || (r === fr && i + 1 >= fi)) BN.list.push([r, i]); }); BN.tl = performance.now(); setTimeout(benchNext, 500); }
window.D = { BN, EK, mine, wear, get ghost() { return ghost; },  get run() { return run; }, get mode() { return mode; }, get screen() { return scr.cur; }, save, set, stage, RUNS, INFO, STEP, play, step, scr, win: () => { const e = L().end; run.ball.p.x = e[0]; run.ball.p.z = e[1] * run.board.zs; run.ball.v.x = run.ball.v.z = 0; for (let i = 0; i < 2400 && run.state === 'play'; i++) tick(run, 0, 0); return run.state; }, bot: (n) => { for (let i = 0; i < n && run.state === 'play'; i++) { const [tx, tz] = bot.tilt(run.ball); tick(run, tx, tz); } }, tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) tick(run, tx, tz); }, draw: () => { view.sync(run); stage.frame(run.up); } };
requestAnimationFrame(frame);
