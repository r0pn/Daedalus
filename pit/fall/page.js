// Leg 1 of the pit sequence: the maze board, the fall through the dark, the night mountain. Tilt steers (the world tilts, as the maze);
// a held finger digs; the moon is yours to move.
import { makeRun, resetRun, advance, tick, makeTracks } from './roll.js';
import { GROUND, HOLE, MT } from './world.js';
import { makeView } from './view.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const T = makeTracks(), run = makeRun(T), view = makeView($('view'));
const BUILD = $('build').textContent;

// input: phone angle (linear, full at 28 degrees, 1.5 dead), a held finger digs, keys on the Mac
const tilt = { x: 0, z: 0, zx: 0, zz: 0, src: 'none', raw: [0, 0] }, keys = {}; let fingers = 0;
const curve = (d) => { const a = Math.max(0, Math.abs(d) - 1.5); return Math.sign(d) * Math.min(1, a / 26.5); };
function onOri(e) { if (e.beta == null) return; tilt.src = 'phone'; tilt.raw = [e.gamma, e.beta]; tilt.x = curve(e.gamma - tilt.zx); tilt.z = curve(e.beta - tilt.zz); }
async function askTilt() { const DOE = window.DeviceOrientationEvent; if (!DOE) { $('status').textContent = 'no tilt here: arrow keys steer'; return; }
  try { if (typeof DOE.requestPermission === 'function') { const r = await DOE.requestPermission(); if (r !== 'granted') { $('status').textContent = 'iPhone refused tilt (' + r + '). Close Safari fully, reopen, tap Drop in, Allow.'; return; } } } catch (err) { $('status').textContent = 'tilt blocked: ' + (err && err.name); return; }
  removeEventListener('deviceorientation', onOri); addEventListener('deviceorientation', onOri); }
const onUI = (e) => e.target.closest && e.target.closest('button,input,#sunp');
addEventListener('pointerdown', (e) => { if (!onUI(e)) fingers++; }); const up = (e) => { if (!onUI(e)) fingers = Math.max(0, fingers - 1); };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('touchstart', (e) => { if (e.target && e.target.tagName === 'CANVAS') e.preventDefault(); }, { passive: false }); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { keys[e.key] = 1; if (e.key === 'r') again(); }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
function input() { let x = tilt.x, z = tilt.z; if (keys.ArrowLeft) x = -1; if (keys.ArrowRight) x = 1; if (keys.ArrowUp) z = -1; if (keys.ArrowDown) z = 1; return [[x, z], fingers > 0 || !!keys[' ']]; }
$('tilt').onclick = async () => { await askTilt(); tilt.zx = tilt.raw[0]; tilt.zz = tilt.raw[1]; $('tilt').textContent = tilt.src === 'phone' ? 'LEVEL: AS HELD' : 'TILT'; };

// bots for checks and the Mac: ?bot=untouched|straight|around|dig
const toHole = (r) => { const dx = HOLE.x - r.p.x, dz = HOLE.z - r.p.z, d = Math.hypot(dx, dz) || 1; return [dx / d * 0.6, dz / d * 0.6]; };
const out = (r) => { const dx = r.p.x - MT.x, dz = r.p.z - MT.z, d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; };
const BOTS = {
  untouched: () => [[0, 0], false],
  straight: (r) => r.stage === 'board' ? [toHole(r), false] : [out(r), false],
  around: (r) => { if (r.stage === 'board') return [toHole(r), false]; const [ox, oz] = out(r); return [[-oz * 0.9 + ox * 0.2, ox * 0.9 + oz * 0.2], false]; },
  dig: (r) => r.stage === 'board' ? [toHole(r), false] : [[0, 0], r.speed > 0.6],
};
let bot = BOTS[Q.get('bot')] || null;

// moon panel
const elI = $('el'), azI = $('az'); const SK = 'pit-moon-v1';
const showMoon = () => { $('elv').textContent = view.MOON.el + '\u00b0'; $('azv').textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(view.MOON.az / 45) % 8] + ' ' + view.MOON.az + '\u00b0'; elI.value = view.MOON.el; azI.value = view.MOON.az; };
try { const s = JSON.parse(localStorage.getItem(SK)); if (s) view.setMoon(s.el, s.az); } catch (e) {}
if (Q.get('moon')) { const [e, a] = Q.get('moon').split(',').map(Number); view.setMoon(e, Number.isFinite(a) ? a : view.MOON.az); }
const save = () => { try { localStorage.setItem(SK, JSON.stringify(view.MOON)); } catch (e) {} };
elI.oninput = () => { view.setMoon(+elI.value, view.MOON.az); showMoon(); save(); }; azI.oninput = () => { view.setMoon(view.MOON.el, +azI.value); showMoon(); save(); };
document.querySelectorAll('#presets button').forEach((b) => { b.onclick = () => { view.setMoon(+b.dataset.el, view.MOON.az); showMoon(); save(); }; });
$('sunb').onclick = () => { $('sunp').classList.toggle('show'); showMoon(); }; $('cleart').onclick = () => { T.clear(); view.clearTracks(); }; showMoon();
// eye on the mountain: close (default) or far
const setEye = (m) => { view.eye.mode = m; $('eyeb').textContent = 'EYE: ' + m.toUpperCase(); };
setEye(Q.get('eye') === 'far' ? 'far' : 'close'); $('eyeb').onclick = () => setEye(view.eye.mode === 'far' ? 'close' : 'far');

let best = null, started = false;
function again() { if (run.t > 0) T.keep(); view.resetLast(); resetRun(run); $('card').classList.remove('show'); view.frame(run, 0, true); }
$('retry').onclick = again; $('again').onclick = again;
$('go').onclick = async () => { await askTilt(); started = true; $('start').style.display = 'none'; again(); };
if (bot || Q.has('auto')) { $('start').style.display = 'none'; started = true; }

let lastT = performance.now(), frames = 0, slow = 0; const ft = [];
function loop(now) {
  const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; ft.push(dt * 1000); if (ft.length > 600) ft.shift();
  if (started) {
    let [lean, dig] = bot ? bot(run) : input();
    if (!bot) { const f = view.eye.f; lean = [lean[0] * -f.z + lean[1] * -f.x, lean[0] * f.x + lean[1] * -f.z]; } // screen tilt to world: right = (-f.z, f.x), toward you = -f
    run.lean = lean; run.dig = dig;
    const evs = advance(run, dt);
    for (const e of evs) if (e.kind === 'finish') { const mt = run.mtT; if (best == null || mt < best) best = mt; $('ctime').textContent = run.t.toFixed(2); $('cinfo').textContent = 'mountain ' + mt.toFixed(2) + ' s \u00b7 best ' + best.toFixed(2) + ' s' + (run.airs ? ' \u00b7 ' + run.airs + ' jump' + (run.airs > 1 ? 's' : '') : '') + ' \u00b7 dug ' + run.digT.toFixed(1) + ' s'; $('card').classList.add('show'); }
    $('time').textContent = run.t.toFixed(2);
    $('ground').textContent = run.stage === 'fall' ? 'falling' : run.stage === 'sky' ? 'open air' : run.onGround ? (run.stage === 'mountain' ? (GROUND[run.mat].name === 'snow' ? (run.snow > 0.05 ? 'deep snow' : 'snow') : 'rock') : 'birch') : 'air';
    $('dig').classList.toggle('on', run.dig); $('dig').textContent = run.dig ? (GROUND[run.mat].dig > 0.1 ? 'DIGGING' : 'NOTHING TO DIG IN') : run.stage === 'fall' ? 'TILT TO CHOOSE YOUR SIDE' : 'HOLD TO DIG';
  }
  view.frame(run, dt); frames++; if (dt > 1 / 45) slow++;
  requestAnimationFrame(loop);
}
view.warm(run); requestAnimationFrame(loop);

window.P = { run, view, T, BOTS, BUILD, again, setBot: (n) => { bot = BOTS[n] || null; }, setMoon: (e, a) => { view.setMoon(e, a); showMoon(); }, setEye,
  stats: () => { const s = ft.slice().sort((a, b) => a - b); return { frames, slow, p50: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], tris: view.tris }; },
  steps: (n) => { for (let i = 0; i < n; i++) { if (bot) { const [l, d] = bot(run); run.lean = l; run.dig = d; } run.events.length = 0; tick(run); if (run.events.length) view.frame(run, 0); } },
  draw: (dt = 1 / 60) => view.frame(run, dt) };
