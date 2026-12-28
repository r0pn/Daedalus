// The size test page (robert Dec 27: "a slider to reduce or increase ball / hole / wall up to the mega min and mega max").
// One slider scales the ball, and holes, walls and lanes follow it by the generator's rules; the board is made on the spot.
// A second slider sets how much gentler a smaller ball rolls: 0% = exactly to scale (same control as the 11 mm ball).
// Address: ?ball=6 (mm) ?live=0..100 ?seed=N ?manual (tests step it by hand) ?auto
import { checkLevel } from '../levels/check.js';
import { makeRun, reset, start, advance, tick, STEP } from '../rules/run.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeRoad, levelFrom, gridFor } from './road.mjs';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), MIN = 1.5, MAX = 20;
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound();
let ballMm = Math.max(MIN, Math.min(MAX, +Q.get('ball') || +localStorage.getItem('sizes-ball') || 11.2)), live = Math.max(0, Math.min(100, +(Q.get('live') ?? localStorage.getItem('sizes-live') ?? 0)));
let ratio = Math.max(1.4, Math.min(4, +(Q.get('lane') ?? localStorage.getItem('sizes-lane2') ?? 1.8)));
let seed = +Q.get('seed') || 1, run = null, view = null, started = false, endT = 0, busy = false, pull = 1, again = false;
const say = (s) => { $('msg').textContent = s || ''; $('msg').classList.toggle('on', !!s); };

// the board for a ball size: the road that fills the box best while leaving some dead-end pockets with a hole
function boardFor(mm) { const G = gridFor(mm, 0.5, ratio), cells = G.nx * G.nz; let best = null;
  for (let k = 0; k < 8; k++) { const road = makeRoad(seed + k, G, 999), { level, info } = levelFrom(road, road.turns, { safeNew: 0 }), cover = road.path.length / cells, score = Math.min(cover, 0.85) * 100 + Math.min(level.holes.length, cells * 0.15);
    if (!best || score > best.score) best = { level, info, G, road, score }; }
  best.level.id = 'size-' + mm; best.level.name = mm + ' mm'; return best; }

async function load() {
  if (busy) { again = true; return; } busy = true; localStorage.setItem('sizes-ball', ballMm); localStorage.setItem('sizes-live', live); localStorage.setItem('sizes-lane2', ratio);
  const { level, G, road } = boardFor(ballMm), bad = checkLevel(level); if (bad.length) { say(bad[0]); busy = false; return; }
  const s = G.s; pull = Math.pow(s, 1 - live / 100); // to scale: the ball rolls gentler by the same amount as it is smaller
  if (view) view.clear();
  run = makeRun(level, stage.resize());
  const wallH = Math.max(2.5, Math.min(12, 12 * s)) + 1.5; for (const w of run.board.walls) if (!w.outer) w.h = wallH; // inner walls follow the ball too (data only)
  const inner = run.board.walls.length - 4, light = stage.scene.userData.light, plain = inner > 44 || s < 0.95; // the ray light holds 44 inner walls of standard height: past that, the plain shadow path
  if (plain && light) { light.off(); stage.scene.userData.light = null; }
  await stage.setWeather(level.weather, level.sun); view = await makeBoardView(stage.scene, run.board); stage.scene.userData.light = light;
  $('info').textContent = `ball ${ballMm.toFixed(1)} mm · hole ${(2 * G.hole).toFixed(1)} · wall ${G.t.toFixed(1)} · lane ${G.lane.toFixed(1)} (${(G.lane / ballMm).toFixed(1)}x ball, ${(G.lane - ballMm).toFixed(1)} free) · ${G.nx} x ${G.nz} lanes · ${road.turns} turns · roll ${Math.round(pull * 100)}%`;
  $('pill').textContent = `${ballMm.toFixed(1)} mm`; $('size').value = ballMm; $('live').value = live; $('lane').value = ratio; say(''); endT = 0; if (started) start(run); busy = false; if (again) { again = false; load(); }
}
$('status').style.pointerEvents = 'auto'; $('status').onclick = () => tilt.ask(); // a tap on the status line asks for motion access again
$('go').onclick = async () => { sound.unlock(); await tilt.ask(); started = true; $('start').style.display = 'none'; $('panel').style.display = 'none'; start(run); };
$('size').min = MIN; $('size').max = MAX; $('size').step = 0.1;
$('size').oninput = () => { $('info').textContent = `ball ${(+$('size').value).toFixed(1)} mm`; };
$('size').onchange = () => { ballMm = +$('size').value; load(); };
$('live').onchange = () => { live = +$('live').value; load(); };
$('lane').onchange = () => { ratio = +$('lane').value; load(); };
for (const b of document.querySelectorAll('[data-ball]')) b.onclick = () => { ballMm = +b.dataset.ball; load(); };
$('pill').onclick = () => { const p = $('panel'); p.style.display = p.style.display === 'none' ? '' : 'none'; };
for (const el of [$('panel'), $('pill')]) for (const ev of ['pointerdown', 'pointermove', 'pointerup']) el.addEventListener(ev, (e) => e.stopPropagation()); // the sliders are not a tilt drag
addEventListener('resize', () => load());

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000; last = now;
  if (run && !busy) {
    const [tx, tz] = tilt.read();
    sound.frame(run, advance(run, dt, tx * pull, tz * pull), dt);
    if (run.state === 'play') $('clock').textContent = run.t.toFixed(2);
    if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; say(run.state === 'won' ? run.t.toFixed(2) + ' s' : ''); }
    if (endT && now - endT > (run.state === 'won' ? 1600 : 900)) { reset(run); start(run); say(''); endT = 0; }
    view.sync(run); stage.frame(run.up);
  }
  if (!Q.has('manual')) requestAnimationFrame(frame);
}
await load();
window.D = { get run() { return run; }, get pull() { return pull; }, stage, STEP, set: (mm, lv = live, ra = ratio) => { ballMm = mm; live = lv; ratio = ra; return load(); }, tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) tick(run, tx * pull, tz * pull); }, start: () => { started = true; $('start').style.display = 'none'; start(run); }, draw: () => { view.sync(run); stage.frame(run.up); } };
if (Q.has('auto')) window.D.start();
requestAnimationFrame(frame);
