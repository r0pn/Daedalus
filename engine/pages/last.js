// The last level's page: a thin entry file. Rules in last/game.js, picture in last/view.js, everything else is the engine's.
// Address: ?manual (no loop: tests step it by hand), ?auto (start at once), ?seed=N (other mazes).
import { makeGame, begin, step } from '../last/game.js';
import { makeLastView } from '../last/view.js';
import { FLOORS } from '../last/maze.js';
import { STEP } from '../rules/run.js';
import { makeStage } from '../view/stage.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makePilot, best, toKind } from '../last/bot.mjs';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound();
const say = (s) => { $('msg').textContent = s || ''; $('msg').classList.toggle('on', !!s); };
const pilot = Q.has('bot') ? makePilot(Q.get('via') ? toKind(Q.get('via')) : best, +Q.get('bot') || 1) : null; /* ?bot=0.85 drives itself, ?via=long|short|trap picks its holes */
let G = null, view = null, busy = true, started = false, acc = 0, tries = 0, clock = 0, deaths = 0;
await stage.setWeather('dusk'); view = await makeLastView(stage);

async function fresh() { busy = true; G = makeGame(stage.resize(), Q.has('seed') ? { seed: +Q.get('seed') } : {}); await view.show(G); $('fade').classList.remove('on'); say(''); if (started) begin(G); busy = false; }
async function swap() { busy = true; $('fade').classList.add('on'); await new Promise((r) => setTimeout(r, Q.has('manual') ? 0 : 150)); await view.show(G); $('fade').classList.remove('on'); busy = false; }
$('status').onclick = () => { if (tilt.src !== 'phone') tilt.ask(); };
$('go').onclick = async () => { sound.unlock(); audio(); await tilt.ask(); started = true; $('start').style.display = 'none'; begin(G); };

// the level's own sounds, made here from noise (the engine's sound file does the ball): sand hissing down, wood giving way
let ac = null, hissG = null, shake = 0;
function audio() { if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200; hissG = ac.createGain(); hissG.gain.value = 0; src.connect(f).connect(hissG).connect(ac.destination); src.start(); } catch (e) { ac = null; } }
function crack(vol, hz, len) { if (!ac) return; const n = Math.round(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = ac.createBufferSource(); s.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; const g = ac.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(); }
function events(ev) { for (const e of ev) { if (e.kind === 'wallfall' && e.f === G.f) { shake = 1; crack(0.5, 700, 0.35); } if (e.kind === 'floor') crack(0.35, 300, 0.25); if (e.kind === 'buried' || e.kind === 'lost') { deaths++; say('buried'); } else if (e.kind === 'out') say('out · ' + clock.toFixed(1) + ' s · buried ' + deaths + '×'); } }
function advance(dt, tx, tz) { acc += Math.min(0.05, dt); const all = []; while (acc >= STEP) { acc -= STEP; for (const e of step(G, tx, tz)) all.push(e); if (G.state === 'play' || G.state === 'fall') clock += STEP; } return all; }
let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000; last = now;
  if (G && !busy) {
    const [tx, tz] = pilot && (G.state === 'play' || G.state === 'fall') ? pilot(G) : tilt.read(), run = G.floors[G.f].run, ev = advance(dt, tx, tz); events(ev); sound.frame(run, ev, dt);
    $('clock').textContent = started ? `floor ${G.f + 1} of ${FLOORS} · ${clock.toFixed(1)}` : '';
    if (view.floor !== G.f) swap(); else { view.sync(G, dt); const up = G.floors[G.f].run.up; shake = Math.max(0, shake - dt * 4); const k = shake * shake * 0.012; stage.frame(k ? { x: up.x + Math.sin(now * 0.09) * k, y: up.y, z: up.z + Math.cos(now * 0.11) * k } : up);   // a wall going over jolts the box
      if (hissG) { const b = G.ball(); let near = 0; for (const p of G.floors[G.f].sand.pours) if (p.t < p.dur) near += Math.max(0, 1 - Math.hypot(p.x - b.p.x, p.z - b.p.z) / 45); hissG.gain.setTargetAtTime(G.state === 'play' ? Math.min(0.22, 0.02 + near * 0.035) : 0, ac.currentTime, 0.12); } }
    if (G.state === 'dead' && G.endT > 1.6) fresh();                    // buried: back to the top, every time
    if (G.state === 'out' && G.endT > 4) { clock = 0; deaths = 0; fresh(); }
  }
  if (!Q.has('manual')) requestAnimationFrame(frame);
}
await fresh();
// for tests and the Mac check: step and draw by hand
window.D = { get G() { return G; }, get run() { return G.floors[G.f].run; }, stage, STEP, step: (tx, tz, n = 1) => { const all = []; for (let i = 0; i < n; i++) { const [a, b] = pilot && (G.state === 'play' || G.state === 'fall') ? pilot(G) : [tx, tz]; for (const e of step(G, a, b)) if (e.kind !== 'hit' && e.kind !== 'rim' && e.kind !== 'crack') all.push(e.kind + '@' + G.t.toFixed(1)); } return all; }, start: () => { started = true; $('start').style.display = 'none'; begin(G); },
  draw: async () => { if (view.floor !== G.f) await view.show(G); view.sync(G, 1 / 60); stage.frame(G.floors[G.f].run.up); } };
if (Q.has('auto')) window.D.start();
requestAnimationFrame(frame);
