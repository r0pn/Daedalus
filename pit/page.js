// The pit test page: tilt steers (the whole pit tilts, as the maze does), a held finger digs, the sun is yours to move.
import { makeRun, resetRun, advance, tick, makeTracks, TILT } from './ball.js';
import { GROUND, R1 } from './world.js';
import { makeView } from './view.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const T = makeTracks(), run = makeRun(T), view = makeView($('view'));
const BUILD = $('build').textContent;

// ---- input: phone angle (linear, full lean at 28 degrees, 1.5 dead), a held finger digs, keys on the Mac
const tilt = { x: 0, z: 0, zx: 0, zz: 0, src: 'none', raw: [0, 0] }, keys = {}; let fingers = 0;
const FULL = 28, DEAD = 1.5;
const curve = (d) => { const a = Math.max(0, Math.abs(d) - DEAD); return Math.sign(d) * Math.min(1, a / (FULL - DEAD)); };
function onOri(e) { if (e.beta == null) return; tilt.src = 'phone'; tilt.raw = [e.gamma, e.beta]; tilt.x = curve(e.gamma - tilt.zx); tilt.z = curve(e.beta - tilt.zz); }
async function askTilt() {
  const DOE = window.DeviceOrientationEvent; if (!DOE) { $('status').textContent = 'no tilt here: arrow keys steer'; return; }
  try { if (typeof DOE.requestPermission === 'function') { const r = await DOE.requestPermission(); if (r !== 'granted') { $('status').textContent = 'iPhone refused tilt (' + r + '). Close Safari fully, reopen, tap Drop in, Allow.'; return; } } } catch (err) { $('status').textContent = 'tilt blocked: ' + (err && err.name); return; }
  removeEventListener('deviceorientation', onOri); addEventListener('deviceorientation', onOri);
}
addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('button,input,#sunp')) return; fingers++; });
const up = (e) => { if (e.target.closest && e.target.closest('button,input,#sunp')) return; fingers = Math.max(0, fingers - 1); };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('touchstart', (e) => { if (e.target && e.target.tagName === 'CANVAS') e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { keys[e.key] = 1; if (e.key === 'r') again(); }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
function input() {
  let x = tilt.x, z = tilt.z;
  if (keys.ArrowLeft) x = -1; if (keys.ArrowRight) x = 1; if (keys.ArrowUp) z = -1; if (keys.ArrowDown) z = 1;
  return [[x, z], fingers > 0 || !!keys[' ']];
}
// level = flat by default (as the maze); the TILT button takes the way you hold the phone now as level
$('tilt').onclick = async () => { await askTilt(); tilt.zx = tilt.raw[0]; tilt.zz = tilt.raw[1]; $('tilt').textContent = tilt.src === 'phone' ? 'LEVEL: AS HELD' : 'TILT'; };

// ---- bots (for checks and the Mac rig): ?bot=untouched|dive|orbit|dig
const BOTS = {
  untouched: () => [[0, 0], false],
  dive: (r) => { const { x, z } = r.p, d = Math.hypot(x, z) || 1; return [[-x / d, -z / d], false]; },
  orbit: (r) => { const { x, z } = r.p, d = Math.hypot(x, z) || 1; if (r.t > 6) return [[-x / d, -z / d], false]; return [[(-z / d) * 0.8 - (x / d) * 0.2, (x / d) * 0.8 - (z / d) * 0.2], false]; },
  dig: (r) => [[0, 0], r.speed > 0.8],
};
let bot = BOTS[Q.get('bot')] || null;

// ---- sun panel
const elI = $('el'), azI = $('az');
const showSun = () => { $('elv').textContent = view.SUN.el + '\u00b0'; const b = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(view.SUN.az / 45) % 8]; $('azv').textContent = b + ' ' + view.SUN.az + '\u00b0'; elI.value = view.SUN.el; azI.value = view.SUN.az; };
const SK = 'pit-sun-v1';
try { const s = JSON.parse(localStorage.getItem(SK)); if (s) view.setSun(s.el, s.az); } catch (e) {}
if (Q.get('sun')) { const [e, a] = Q.get('sun').split(',').map(Number); view.setSun(e, Number.isFinite(a) ? a : view.SUN.az); }
const saveSun = () => { try { localStorage.setItem(SK, JSON.stringify(view.SUN)); } catch (e) {} };
elI.oninput = () => { view.setSun(+elI.value, view.SUN.az); showSun(); saveSun(); };
azI.oninput = () => { view.setSun(view.SUN.el, +azI.value); showSun(); saveSun(); };
document.querySelectorAll('#presets button').forEach((b) => { b.onclick = () => { view.setSun(+b.dataset.el, view.SUN.az); showSun(); saveSun(); }; });
$('sunb').onclick = () => { $('sunp').classList.toggle('show'); showSun(); };
$('cleart').onclick = () => { T.clear(); view.clearTracks(); };
showSun();

// ---- eye
const EYES = ['auto', 'close', 'far'];
const setEye = (m) => { view.eye.mode = m; $('eyeb').textContent = 'EYE: ' + m.toUpperCase(); try { localStorage.setItem('pit-eye', m); } catch (e) {} };
setEye(Q.get('eye') || (() => { try { return localStorage.getItem('pit-eye'); } catch (e) { return null; } })() || 'auto');
$('eyeb').onclick = () => setEye(EYES[(EYES.indexOf(view.eye.mode) + 1) % 3]);

// ---- run
let best = null, started = false;
function again() { if (run.state !== 'ready') T.keep(); view.resetLast(); resetRun(run); $('card').classList.remove('show'); view.eye.wide = 1; view.eye.wideT = 1.4; }
$('retry').onclick = again; $('again').onclick = again;
$('go').onclick = async () => { await askTilt(); started = true; $('start').style.display = 'none'; again(); };
if (bot || Q.has('auto')) { $('start').style.display = 'none'; started = true; again(); }

let lastT = performance.now(), frames = 0, slow = 0;
const ft = []; // frame times for the Mac rig
function loop(now) {
  const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; /* the first rAF stamp can be older than the clock read at load */ ft.push(dt * 1000); if (ft.length > 600) ft.shift();
  if (started) {
    const [lean, dig] = bot ? bot(run) : input(); run.lean = lean; run.dig = dig;
    const evs = advance(run, dt);
    for (const e of evs) if (e.kind === 'finish') {
      if (best == null || e.t < best) best = e.t;
      $('ctime').textContent = e.t.toFixed(2); $('cinfo').textContent = 'best ' + best.toFixed(2) + ' s \u00b7 ' + run.airs + ' jump' + (run.airs === 1 ? '' : 's') + (run.airs ? ', longest ' + run.maxAir.toFixed(2) + ' s air' : '') + ' \u00b7 dug ' + run.digT.toFixed(1) + ' s';
      setTimeout(() => { if (run.state === 'done') $('card').classList.add('show'); }, 900);
    }
    $('time').textContent = run.t.toFixed(2);
    $('ground').textContent = run.onGround ? GROUND[run.mat].name : 'air';
    $('dig').classList.toggle('on', run.dig); $('dig').textContent = run.dig ? (GROUND[run.mat].dig > 0.1 ? 'DIGGING' : 'NOTHING TO DIG IN') : 'HOLD TO DIG';
  }
  view.frame(run, dt);
  frames++; if (dt > 1 / 45) slow++;
  requestAnimationFrame(loop);
}
view.warm(run);
requestAnimationFrame(loop);

// for checks and the Mac rig
window.P = { run, view, T, BOTS, BUILD, again, setBot: (n) => { bot = BOTS[n] || null; }, setSun: (e, a) => { view.setSun(e, a); showSun(); }, setEye,
  stats: () => { const s = ft.slice().sort((a, b) => a - b); return { frames, slow, p50: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], verts: view.verts, tris: view.tris }; },
  steps: (n) => { for (let i = 0; i < n; i++) { if (bot) { const [l, d] = bot(run); run.lean = l; run.dig = d; } tick(run); } },
  draw: (dt = 1 / 60) => view.frame(run, dt), R1, TILT };
