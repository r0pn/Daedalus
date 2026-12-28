// The benchmark page: one board, a bot playing it on a loop, the sun moving and the weather turning live, the frame cost on screen.
// It is a yardstick for the weather, light and environment system: it drives the same rules, stage and board view as the
// play page and owns nothing of its own, so the same page measures the system before and after a rebuild.
// Address: ?level=N (1-based), ?cover=bare|sand|snow|mud|water, ?seg=30 (seconds per weather), ?bot=70 (bot top speed),
// ?nogov (no frame governor: flat out), ?weathers=noon,dusk,... (own order; the same weather twice in a row = same board, no switch), ?cover=weather (default: the ground follows the weather), ?auto (start at once), ?laps=N (stop after N rounds of all weathers; 0 = for ever).
// Light inside a weather changes every frame: the sun swings round the board and, near a weather's end, the light blends into
// the next recipe. What a weather lays on the board (rain water, falling drops) is made when the board loads, so it changes
// when the next weather starts: the board is laid again then, and the frames of that load are kept out of the numbers.
// robert's rules: never sand with water or rain on one board; no rain on snow.
import { BOARDS } from '../levels/boards.js';
import { checkLevel } from '../levels/check.js';
import { WEATHER } from '../matter/weather.js';
import { makeRun, reset, start, advance } from '../rules/run.js';
import { makeLife } from '../rules/life.js';
import { makeBot } from '../rules/bot.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeGovernor } from '../view/governor.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const SEG = Math.max(4, +Q.get('seg') || 30), BLEND = Math.min(8, SEG / 3), BOTV = +Q.get('bot') || 70, LAPS = +Q.get('laps') || 0;
const TRY_MAX = 45, SETTLE = 1.0; // a try longer than this is restarted; seconds after a board load kept out of the numbers
const ORDER = ['dawn', 'noon', 'dusk', 'rain', 'snow', 'sand'], GROUNDS = ['weather', 'bare', 'sand', 'snow', 'mud', 'water'], BY_WEATHER = { snow: 'snow', sand: 'sand' } /* 'weather': the ground follows the weather (snow lays snow, a sandstorm lays sand, rain wets bare wood); a new weather lays a fresh board, so sand never meets rain */;
const BUILD = $('build').textContent;
let at = Math.max(0, Math.min(BOARDS.length - 1, (+Q.get('level') || 6) - 1)), cover = GROUNDS.includes(Q.get('cover')) ? Q.get('cover') : 'weather';

// the weathers this ground may take, in order; weathers added later to the recipe table join at the end
export function cycleFor(ground) {
  let ks = [...ORDER.filter((k) => WEATHER[k]), ...Object.keys(WEATHER).filter((k) => !ORDER.includes(k))];
  if (ground === 'sand' || ground === 'snow') ks = ks.filter((k) => !WEATHER[k].rain); /* no rain on sand (it cannot drain wet), none on snow */
  if (ground === 'water') ks = ks.filter((k) => k !== 'sand'); /* no sand weather over standing water */
  return ks;
}
const lerp = (a, b, k) => a + (b - a) * k, lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function blend(a, b, k) { return { sun: lerp3(a.sun, b.sun, k), sunPower: lerp(a.sunPower, b.sunPower, k), skyCol: lerp3(a.skyCol, b.skyCol, k), skyPower: lerp(a.skyPower, b.skyPower, k),
  el: lerp(a.el, b.el, k), soft: lerp(a.soft, b.soft, k), expo: lerp(a.expo ?? 1, b.expo ?? 1, k), skyGain: lerp(a.skyGain ?? 1, b.skyGain ?? 1, k) }; }
const sunAz = (T) => 50 + 35 * Math.sin(2 * Math.PI * T / (SEG * 2)); // degrees round the board: a slow swing, one way per weather

const stage = makeStage($('view')), life = makeLife(), gov = Q.has('nogov') ? null : makeGovernor(stage); /* the game's frame governor (steady 60, else 30, else fewer pixels), as the play page runs it; ?nogov = flat out */
const gl = stage.renderer.getContext(), gx = gl.getExtension && gl.getExtension('EXT_disjoint_timer_query_webgl2'); /* GPU time where the browser tells it (desktop Chrome; not iPhone Safari) */
stage.renderer.info.autoReset = false; /* the frame draws the mirror face and the eye's picture: count both */
let run = null, view = null, bot = null, cyc = [], wi = 0, segT = 0, T = 0, lap = 1, busy = false, started = false, endT = 0, settle = 0, seg = null, live = !!stage.setLight;
const segs = [], gq = [];

function newSeg(name, ground) { seg = { lap, weather: name, ground, ms: [], rules: [], sync: [], draw: [], gpu: [], calls: 0, tris: 0, n: 0, at30: 0, pxSum: 0, tries: 0, won: 0, lost: 0, timeout: 0, loadMs: 0 }; segs.push(seg); }
async function load(name) {
  busy = true; const t0 = performance.now();
  const g = cover === 'weather' ? BY_WEATHER[name] || 'bare' : cover; let L = { ...BOARDS[at], weather: name }; delete L.cover; delete L.water; if (g === 'water') L.water = { depth: 1.2 }; else if (g !== 'bare') L.cover = { mat: g }; 
  const bad = checkLevel(L); if (bad.length) throw new Error(L.id + ': ' + bad.join('; '));
  if (view) view.clear();
  run = makeRun(L, stage.resize(!!(L.cover || L.water || WEATHER[name].rain))); life.coat.fill(0); life.frost = 0; life.stamps.length = life.sheds.length = 0; run.life = life;
  await stage.setWeather(name, sunAz(T)); view = await makeBoardView(stage.scene, run.board); bot = makeBot(run.board, { speed: BOTV });
  for (let i = 0; i < 2; i++) { view.sync(run); stage.frame(run.up); }
  newSeg(name, g); seg.loadMs = Math.round(performance.now() - t0); settle = SETTLE; endT = 0; if (started) start(run); busy = false;
}
function again() { const rub = run.board.polish && run.board.polish.data, marks = run.board.marks.list, rims = run.board.rims.get(), ground = run.board.loose && run.board.loose.get(); /* as the play page: the ground keeps its ruts try after try */
  reset(run); run.board.rims.set(rims); if (ground && run.board.loose) run.board.loose.set(ground); if (rub && run.board.polish) run.board.polish.set(rub); run.board.marks.set(marks); if (bot) bot.reset(); start(run); endT = 0; }

const q95 = (a) => { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))]; };
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, f1 = (x) => +x.toFixed(1), f2 = (x) => +x.toFixed(2);
function sum(s) { const ms = s.ms, a = avg(ms);
  return { lap: s.lap, weather: s.weather, ground: s.ground, frames: ms.length, fps: a ? f1(1000 / a) : 0, avgMs: f1(a), p95Ms: f1(q95(ms)), worstMs: f1(ms.length ? Math.max(...ms) : 0), over20: f1(100 * ms.filter((x) => x > 20).length / (ms.length || 1)), over33: f1(100 * ms.filter((x) => x > 33.4).length / (ms.length || 1)),
    rulesMs: f2(avg(s.rules)), syncMs: f2(avg(s.sync)), drawCpuMs: f2(avg(s.draw)), gpuMs: s.gpu.length ? f2(avg(s.gpu)) : null, calls: Math.round(s.calls / (s.n || 1)), tris: Math.round(s.tris / (s.n || 1)), at30: f1(100 * s.at30 / (s.n || 1)), px: f2(s.pxSum / (s.n || 1)), tries: s.tries, won: s.won, loadMs: s.loadMs }; }
function results() {
  return { build: BUILD, board: BOARDS[at].id, level: at + 1, ground: cover, seg: SEG, liveLight: live, governor: !!gov, px: stage.px, canvas: [stage.renderer.domElement.width, stage.renderer.domElement.height], gpuTimer: !!gx, ua: navigator.userAgent, segments: segs.filter((s) => s.ms.length).map(sum) };
}
function table() { const r = results(); return [r.build + '  L' + r.level + ' ' + r.ground + (r.governor ? '  governor' : '  no governor') + '  ' + r.canvas.join('x') + ' @' + r.px + 'x', 'lap weather/ground fps   avg  p95  worst >20ms  rules sync draw gpu  @30  px', ...r.segments.map((s) => [s.lap, (s.weather + '/' + s.ground).padEnd(13), String(s.fps).padStart(5), String(s.avgMs).padStart(5), String(s.p95Ms).padStart(4), String(s.worstMs).padStart(6), (s.over20 + '%').padStart(5), String(s.rulesMs).padStart(6), String(s.syncMs).padStart(4), String(s.drawCpuMs).padStart(4), s.gpuMs == null ? '  -' : String(s.gpuMs).padStart(4), (s.at30 + '%').padStart(5), String(s.px).padStart(4)].join(' '))].join('\n'); }

function hud() { if (!seg) return; const s = sum(seg), done = segs.filter((x) => x !== seg && x.ms.length).slice(-6).map(sum);
  $('hud').innerHTML = `<b>${seg.weather}</b> on ${seg.ground} ${Math.floor(segT)}/${SEG}s  lap ${lap}${LAPS ? '/' + LAPS : ''}  sun ${sunAz(T).toFixed(0)}°${live ? '' : ' (light by weather only)'}\n` +
    `fps <b>${s.fps}</b>  avg ${s.avgMs}  p95 ${s.p95Ms}  worst ${s.worstMs} ms\n>20ms ${s.over20}%  >33ms ${s.over33}%  load ${s.loadMs} ms\n` +
    `cpu rules ${s.rulesMs}  view ${s.syncMs}  draw ${s.drawCpuMs}  gpu ${s.gpuMs ?? '-'} ms\ngovernor ${gov ? (gov.pace === 2 ? '30' : '60') + ' · px ' + stage.px + ' · ' + s.at30 + '% at 30' : 'off'}\ncalls ${s.calls}  tris ${(s.tris / 1000).toFixed(0)}k  ${stage.renderer.domElement.width}x${stage.renderer.domElement.height} @${stage.px}x\n` +
    `bot tries ${s.tries} won ${s.won}\n` + done.map((d) => `${d.weather.padEnd(5)} ${String(d.fps).padStart(5)} fps  p95 ${String(d.p95Ms).padStart(4)}  >20 ${d.over20}%`).join('\n'); }

function pollGpu() { while (gq.length) { const [q, s] = gq[0]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break; if (!gl.getParameter(gx.GPU_DISJOINT_EXT)) s.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); gq.shift(); } }

let last = performance.now(), hudT = 0;
async function frame(now) {
  if (started && gov && gov.skip(now)) { requestAnimationFrame(frame); return; } /* the governor holds this refresh back (30 a second): not drawn, not counted */
  const dt = Math.min(0.1, (now - last) / 1000), ms = now - last; last = now;
  if (run && !busy && started) {
    T += dt; segT += dt; settle -= dt;
    if (segT >= SEG) { segT = 0; wi = (wi + 1) % cyc.length; if (wi === 0) lap++; if (LAPS && lap > LAPS) { started = false; finish(); return; } else if (cyc[wi] === seg.weather) { newSeg(cyc[wi], seg.ground); } else { await load(cyc[wi]); last = performance.now(); requestAnimationFrame(frame); return; } }
    const nxt = WEATHER[cyc[(wi + 1) % cyc.length]], k = Math.max(0, (segT - (SEG - BLEND)) / BLEND), kk = k * k * (3 - 2 * k);
    if (live) stage.setLight(cyc.length > 1 ? blend(WEATHER[cyc[wi]], nxt, kk) : WEATHER[cyc[wi]], sunAz(T));
    const a = performance.now(), [tx, tz] = bot && run.state === 'play' ? bot.tilt(run.ball) : [0, 0]; advance(run, dt, tx, tz);
    if (run.state === 'play' && run.t > TRY_MAX) { seg.timeout++; seg.tries++; again(); }
    if ((run.state === 'won' || run.state === 'lost') && !endT) { endT = now; seg.tries++; seg[run.state]++; }
    if (endT && now - endT > 600) again();
    const b = performance.now(); view.sync(run); const c = performance.now();
    stage.renderer.info.reset(); const q = gx && gq.length < 6 ? gl.createQuery() : null; if (q) gl.beginQuery(gx.TIME_ELAPSED_EXT, q);
    stage.frame(run.up); if (gov) gov.drawn(now); if (q) { gl.endQuery(gx.TIME_ELAPSED_EXT); gq.push([q, seg]); } const d = performance.now();
    if (gx) pollGpu();
    if (settle <= 0 && ms < 2000) { seg.ms.push(ms); seg.rules.push(b - a); seg.sync.push(c - b); seg.draw.push(d - c); seg.calls += stage.renderer.info.render.calls; seg.tris += stage.renderer.info.render.triangles; seg.n++; if (gov && gov.pace === 2) seg.at30++; seg.pxSum += stage.px; }
    if (now - hudT > 500) { hudT = now; hud(); }
  }
  if (started) requestAnimationFrame(frame);
}
function finish() { hud(); $('hud').textContent = 'done\n' + table(); console.log('BENCH ' + JSON.stringify(results())); }

function chips() {
  $('lv').innerHTML = ''; BOARDS.forEach((L, i) => { const s = document.createElement('span'); s.textContent = i + 1; if (i === at) s.className = 'on'; s.onclick = () => { at = i; chips(); }; $('lv').appendChild(s); });
  $('gr').innerHTML = ''; for (const g of GROUNDS) { const s = document.createElement('span'); s.textContent = g; if (g === cover) s.className = 'on'; s.onclick = () => { cover = g; chips(); }; $('gr').appendChild(s); }
}
async function go() { $('start').style.display = 'none'; const ok = cycleFor(cover), want = (Q.get('weathers') || '').split(',').filter((k) => ok.includes(k)); cyc = want.length ? want : ok; /* ?weathers=dawn,dawn,dawn: an own order; a weather repeated in a row keeps the same board (no switch), to tell heat or build-up from the cost of a switch */ wi = 0; segT = 0; T = 0; lap = 1; segs.length = 0; started = true; await load(cyc[0]); start(run); last = performance.now(); requestAnimationFrame(frame); }
$('go').onclick = go;
document.addEventListener('visibilitychange', () => { if (!document.hidden) { settle = SETTLE; last = performance.now(); } }); /* time away from the page (another app, a locked phone) is not a slow frame: the first second back is left out too */
$('hud').onclick = async () => { try { await navigator.clipboard.writeText(table() + '\n\n' + JSON.stringify(results())); $('copied').classList.add('on'); setTimeout(() => $('copied').classList.remove('on'), 1200); } catch (e) { $('hud').textContent = table(); } };
chips();
window.B = { results, table, cycleFor, segs, get run() { return run; }, get seg() { return seg; } };
if (Q.has('auto')) go();
