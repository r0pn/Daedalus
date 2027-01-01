// The runs page: the generator's bare boards for runs 1 to 3 (wood only, no weather yet), to judge the fun. A thin entry file:
// it picks a run and a level, shows the medal times with the share of simulated players who beat them, and can roll the
// author bot's ghost beside you. Address: ?run=1..3 &level=N, ?manual (tests step it by hand), ?auto, ?ghost.
import * as THREE from 'three';
import { GEN as R1 } from '../levelgen/out/run-1.js';
import { GEN as R2 } from '../levelgen/out/run-2.js';
import { GEN as R3 } from '../levelgen/out/run-3.js';
import { GEN as R5 } from '../levelgen/out/run-5.js';
import { INFO } from '../levelgen/out/runs-info.js';
import { checkLevel } from '../levels/check.js';
import { makeRun, reset, start, advance, tick, STEP } from '../rules/run.js';
import { makeLife } from '../rules/life.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeGovernor } from '../view/governor.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), RUNS = { 1: R1, 2: R2, 3: R3, 5: R5 }, SHOWN = Object.keys(INFO).map(Number); /* the runs this build shows: the join step decides (runs.mjs join --runs 1) */
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound(), life = makeLife();
let rn = [+Q.get('run'), +localStorage.getItem('daedalus-runs-run')].find((r) => SHOWN.includes(r)) || SHOWN[0], at = 0, run = null, view = null, started = false, endT = 0, busy = false, shown = false, ghostOn = Q.has('ghost') || localStorage.getItem('daedalus-runs-ghost') === '1', top = 0;
const LIST = () => RUNS[rn], info = () => (INFO[rn] && INFO[rn].levels[at]) || {}, keyOf = (L) => 'daedalus-runs-best-' + L.id + '-' + L.name, /* the name is in the key: a redrawn board must not show the old board's best */ key = () => keyOf(LIST()[at]), best = () => +localStorage.getItem(key()) || 0;
const pc = (x) => Math.round(x * 100) + '%';
// the share of simulated players whose best time (ten tries) beats t, read off the crowd's curve
function shareUnder(t) { const c = info().crowd && info().crowd.curve; if (!c || !c.length) return null; /* a board without a stored curve shows no share */ let s = 0; for (const [p, v] of c) if (v !== null && v <= t) s = p; if (s === 0 && c[0][1] !== null && t < c[0][1]) return 0; return s / 100; }
// the author bot's run as a ghost: the stored line with its planned speed, played in the bot's own time
const ghost = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0.38, depthWrite: false })); ghost.visible = false; stage.scene.add(ghost); let gT = [];
function ghostLine() { const L = LIST()[at], ln = L.line || [], zs = run.board.zs; gT = []; let t = 0; for (let i = 0; i < ln.length; i++) { if (i) t += 2 * Math.hypot(ln[i][0] - ln[i - 1][0], (ln[i][1] - ln[i - 1][1]) * zs) / Math.max(8, ln[i][2] + ln[i - 1][2]); gT.push([t, ln[i][0], ln[i][1] * zs]); }
  const a = L.medals && L.medals.author; if (a && t > 0) for (const g of gT) g[0] *= a / t; ghost.scale.setScalar(run.ball.r); }
function ghostAt(t) { if (!ghostOn || !gT.length || run.state === 'ready') { ghost.visible = false; return; } let i = 1; while (i < gT.length - 1 && gT[i][0] < t) i++; const a = gT[i - 1], b = gT[i], f = Math.max(0, Math.min(1, (t - a[0]) / ((b[0] - a[0]) || 1))); ghost.visible = t <= gT[gT.length - 1][0] + 0.05; ghost.position.set(a[1] + (b[1] - a[1]) * f, run.ball.r, a[2] + (b[2] - a[2]) * f); }

function hud() { const L = LIST()[at], I = info(), M = L.medals, C = I.crowd, b = best(); let s = `<b>Run ${rn} · ${L.name}</b>${I.adds && I.adds !== 'nothing' ? ' · + ' + I.adds : ''}<br>`;
  if (M) s += `<span class="m">gold ${M.gold.toFixed(2)} · silver ${M.silver.toFixed(2)} · bronze ${M.bronze.toFixed(2)} · bot ${M.author.toFixed(2)}</span><br>`;
  if (C) s += `<span class="m">simulated players: first try ${pc(C.finish1)} · in ten ${pc(C.finishAll)} · difficulty ${C.difficulty}/10</span><br>`;
  if (b) s += `<span class="m">your best ${b.toFixed(2)}${shareUnder(b) !== null ? ' · beats ' + pc(1 - shareUnder(b)) + ' of players' : ''}</span>`; $('hud').innerHTML = s; }
function menu() { $('tabs').innerHTML = ''; for (const r of SHOWN.length > 1 ? SHOWN : []) { const s = document.createElement('span'); s.textContent = 'Run ' + r; if (r === rn) s.className = 'on'; s.onclick = () => { if (busy) return; rn = r; localStorage.setItem('daedalus-runs-run', r); load(Math.max(0, (+localStorage.getItem('daedalus-runs-at-' + r) || 1) - 1)); }; $('tabs').appendChild(s); }

  $('lv').innerHTML = ''; LIST().forEach((L, i) => { const s = document.createElement('span'); s.textContent = i + 1; if (i === at) s.className = 'on'; if (+localStorage.getItem(keyOf(L))) s.style.outline = '1.5px solid rgba(217,164,65,.9)'; s.onclick = () => { if (!busy) load(i); }; $('lv').appendChild(s); });
  $('blurb').textContent = `${INFO[rn] ? INFO[rn].name : ''}: boards from the level generator. Tilt to roll the ball into the brass-ringed hole. No tilt? Drag a finger.`; }
const card = (on) => { $('card').style.display = on ? 'flex' : 'none'; shown = on; };

async function load(i) { busy = true; at = Math.max(0, Math.min(LIST().length - 1, i)); localStorage.setItem('daedalus-runs-at-' + rn, at + 1); card(false);
  const L = LIST()[at], bad = checkLevel(L); if (bad.length) throw new Error(L.id + ': ' + bad.join('; '));
  if (view) view.clear(); run = makeRun(L, stage.resize(false)); life.coat.fill(0); life.frost = 0; life.ice = 0; life.stamps.length = life.sheds.length = 0; run.life = life;
  await stage.setWeather(L.weather, L.sun); view = await makeBoardView(stage.scene, run.board); ghostLine();
  for (let k = 0; k < 2; k++) { view.sync(run); stage.frame(run.up); } menu(); hud(); endT = 0; top = 0; if (started) start(run); busy = false; }
function again() { const rubbed = run.board.polish && run.board.polish.data, marks = run.board.marks.list, rims = run.board.rims.get(); reset(run); run.board.rims.set(rims); if (rubbed && run.board.polish) run.board.polish.set(rubbed); run.board.marks.set(marks); card(false); endT = 0; top = 0; start(run); }
function won() { const t = run.t, L = LIST()[at], M = L.medals, b = best(), sh = shareUnder(t); if (!b || t < b) localStorage.setItem(key(), t.toFixed(3));
  const medal = !M ? '' : t <= M.author ? 'faster than the bot' : t <= M.gold ? 'gold' : t <= M.silver ? 'silver' : t <= M.bronze ? 'bronze' : 'finished';
  $('ct').textContent = t.toFixed(2) + ' s'; $('cs').innerHTML = `${medal}${sh !== null ? ' · quicker than ' + pc(1 - sh) + ' of simulated players' : ''}<br>top speed ${Math.round(top)} mm/s${b && t >= b ? ' · best ' + b.toFixed(2) : b ? ' · new best' : ''}`; $('next').style.display = at + 1 < LIST().length ? '' : 'none'; card(true); hud(); }

const askTilt = async () => { const ok = await tilt.ask(); $('allow').style.display = ok ? 'none' : 'block'; return ok; };
$('status').onclick = () => { if (tilt.src !== 'phone') askTilt(); }; $('allow').onclick = askTilt;
$('go').onclick = async () => { sound.unlock(); await askTilt(); started = true; $('start').style.display = 'none'; start(run); };
$('again').onclick = () => again(); $('next').onclick = () => { if (!busy) load(at + 1); };
$('menu').onclick = () => { started = false; card(false); reset(run); menu(); $('start').style.display = 'flex'; };
const gb = () => { $('ghost').className = ghostOn ? 'on' : ''; }; gb(); $('ghost').onclick = () => { ghostOn = !ghostOn; localStorage.setItem('daedalus-runs-ghost', ghostOn ? '1' : '0'); gb(); };
addEventListener('resize', () => { if (!busy) load(at); });

let last = performance.now(), govRun = null; const GOV = !Q.has('manual') && !Q.has('nogov');
const gov = makeGovernor(stage, { say: (g) => { const e = $('gov'); if (e) e.textContent = (g.pace === 2 ? '30' : '60') + ' · ' + stage.px; } });
function frame(now) {
  if (GOV && run !== govRun) { govRun = run; gov.reset(); stage.setPx(stage.pxFull()); const e = $('gov'); if (e) e.textContent = ''; }
  if (GOV && gov.skip(now)) { requestAnimationFrame(frame); return; }
  const dt = (now - last) / 1000; last = now;
  if (run && !busy) { const [tx, tz] = tilt.read(); sound.frame(run, advance(run, dt, tx, tz), dt);
    if (run.state === 'play') { const sp = Math.hypot(run.ball.v.x, run.ball.v.z); top = Math.max(top, sp); $('clock').textContent = run.t.toFixed(2) + '  ·  ' + String(Math.round(sp)).padStart(3, ' ') + ' mm/s'; }
    if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; if (run.state === 'won') won(); }
    if (endT && run.state === 'lost' && now - endT > 900) again();
    ghostAt(run.t); view.sync(run); stage.frame(run.up); if (GOV) gov.drawn(now); }
  if (!Q.has('manual')) requestAnimationFrame(frame);
}
await load(Math.max(0, (+Q.get('level') || +localStorage.getItem('daedalus-runs-at-' + rn) || 1) - 1));
window.D = { gov, again, get run() { return run; }, get view() { return view; }, get rn() { return rn; }, stage, get BOARDS() { return LIST(); }, RUNS, INFO, load, STEP, tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) tick(run, tx, tz); }, start: () => { started = true; $('start').style.display = 'none'; start(run); }, draw: () => { ghostAt(run.t); view.sync(run); stage.frame(run.up); } };
if (Q.has('auto')) window.D.start();
requestAnimationFrame(frame);
