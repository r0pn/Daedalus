// The damage sandbox (robert Dec 29: "do a separate sandbox to nail the box damages including holes, floor and walls so we
// can review rapidly. include the ball damages to it"). One box, four trap holes and the finish, three shelves. Sliders
// put a given amount of wear on each part at once; rolling the ball (or letting the bot roll it) adds real wear on top,
// sped up as asked. Nothing here goes into the game: its wear is matter/age.js + view/ageView.js, look only.
import { checkLevel } from '../levels/check.js';
import { makeRun, reset, start, advance, tick, STEP } from '../rules/run.js';
import { makeLife } from '../rules/life.js';
import { makeBot } from '../rules/bot.js'; import { route } from '../rules/route.js';
import { makeAge, AS } from '../matter/age.js';
import { AGE_LOOK } from '../view/ageView.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const LEVEL = { id: 'damage-sandbox', name: 'Damage sandbox', floor: 'birch', guide: 'line', weather: Q.get('weather') || 'dawn', start: [-20, -58], end: [-18, 56, 6.3],
  walls: [[-32.5, 10, -40, -36], [-10, 32.5, -6, -2], [-32.5, 10, 30, 34]], holes: [[2, -47.5, 6.3], [2, -14, 6.3], [-22, 21, 6.3], [22, 58, 6.3]] };
// the lane most balls take: [x, z, how far a run strays from it in mm]. Narrow at the start, the gaps and the finish, wide in the open.
const LANE = [[-20, -58, 0.5], [0, -56.5, 4], [21, -52, 6], [21, -38, 2.2], [20, -25, 7], [0, -22.5, 6], [-21, -18, 7], [-21, -4, 2.2], [-20, 9, 7], [0, 13, 8], [21, 18, 7], [21, 32, 2.2], [20, 45, 6], [2, 51, 4], [-18, 56, 0.6]];
const bad = checkLevel(LEVEL); if (bad.length) throw new Error(bad.join('; '));

const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; });
const life = makeLife(); let run = null, view = null, age = null, bot = null, botOn = Q.has('bot'), live = +Q.get('live') || 1, eyeMode = 'board', eyeHole = 1, eyeK = 0, dentLook = 'mixed', busy = true, endT = 0, lane = [], guide = [];
const faces = []; /* which way each made-up wall knock faces, for the wall view */ const set = { holes: 0, runs: 0, line: 0, walls: 0, ball: 0, size: 100 };
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, unit = () => { const z = rnd() * 2 - 1, a = rnd() * 6.2831853, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
const perp = (d) => { let w = unit(); const k = d[0] * w[0] + d[1] * w[1] + d[2] * w[2]; w = [w[0] - d[0] * k, w[1] - d[1] * k, w[2] - d[2] * k]; const l = Math.hypot(...w) || 1; return w.map((v) => v / l); };
// one run's own line: the lane, strayed from smoothly by up to each point's allowance
function strayed(k = 1) { const a = rnd() * 6.28, b = rnd() * 6.28, f = 0.5 + rnd(), out = [];
  for (let i = 0; i < lane.length - 1; i++) { const p = lane[i], q = lane[i + 1], n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.2)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
    for (let s = 0; s < n; s++) { const t = s / n, u = i + t, off = (p[2] + (q[2] - p[2]) * t) * k * (Math.sin(u * f + a) * 0.7 + Math.sin(u * 2.3 * f + b) * 0.5); out.push([p[0] + (q[0] - p[0]) * t + nx * off, p[1] + (q[1] - p[1]) * t + nz * off]); } }
  out.push([lane[lane.length - 1][0], lane[lane.length - 1][1]]); return out; }

// ---- the sliders: a given amount of wear, made the way play would make it ----
function presetHoles(a) { age.lean.fill(0); seed = 11; const B = run.board;
  B.holes.forEach((h, i) => { if (i >= 16) return; let best = 1e9, th0 = 0; for (const p of strayed(0)) { const d = Math.hypot(p[0] - h.x, p[1] - h.z); if (d < best && d > 0.5) { best = d; th0 = Math.atan2(p[1] - h.z, p[0] - h.x); } } /* the side the lane passes on is the side balls lean on */
    const own = 0.8 + 0.2 * rnd(), wide = 0.9 + 0.9 * rnd(), th1 = th0 + (rnd() - 0.5) * 2.4, second = rnd() < 0.5 ? 0.35 * rnd() : 0, base = h.end ? 0.45 : 0.04, ph = rnd() * 6.28;
    for (let k = 0; k < AS; k++) { const th = (k + 0.5) / AS * 2 * Math.PI, lobe = (t0, w) => Math.pow(Math.cos((th - t0) / 2) ** 2, w), v = Math.min(1, base + (1 - base) * lobe(h.end ? th0 + Math.PI : th0, wide) + second * lobe(th1, 6)) * (0.85 + 0.15 * Math.sin(th * 3 + ph));
      age.lean[i * AS + k] = Math.min(1, a * 1.15 * own * v); } }); age.rev++; }
function presetRuns(n) { age.runs.fill(0); age.seen.fill(0); age.n = 0; seed = 23; for (let r = 0; r < n; r++) { age.lift(); for (const p of strayed(1)) age.roll(p[0], p[1]); age.endRun(1); } age.rev++; }
function presetLine(a) { age.paint.fill(a >= 1 ? 1 : 0); /* full: not a fleck left */ seed = 71; const n = Math.round(32 * a); for (let r = 0; r < n; r++) { const keep = age.seen.slice(); age.lift(); const a1 = rnd() * 6.28, a2 = rnd() * 6.28; for (let i = 0; i < guide.length - 1; i++) { const p = guide[i], q = guide[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = Math.ceil(l / 1.2); for (let s = 0; s < n; s++) { const t = s / n, u = (i + t) * 0.35, off = 1.9 * (Math.sin(u + a1) * 0.6 + Math.sin(u * 2.7 + a2) * 0.4); age.roll(p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / l * off, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / l * off); } } age.seen.set(keep); } age.lift(); age.rev++; } /* so many passes along the lane, each a little off it */
function presetWalls(a) { seed = 37; faces.length = 0; const B = run.board, list = [], N = Math.round(26 * a);
  for (let tries = 0; tries < 900 && list.length < N; tries++) { const L = strayed(1.6), p = L[Math.floor(rnd() * L.length)]; let bd = 1e9, bx = 0, bz = 0;
    for (const w of B.walls) { if (w.soft) continue; const cx = Math.max(w.x0, Math.min(w.x1, p[0])), cz = Math.max(w.z0, Math.min(w.z1, p[1])), d = Math.hypot(cx - p[0], cz - p[1]); if (d < bd) { bd = d; bx = cx; bz = cz; } }
    if (bd > 13 || bd < 0.5 || rnd() < bd / 16 || list.some((m) => Math.hypot(m[0] - bx, m[2] - bz) < 1.6)) continue; list.push([+bx.toFixed(2), 5.6, +bz.toFixed(2), +((0.3 + 0.7 * rnd()) * Math.min(1, 0.35 + a)).toFixed(3)]); faces.push([(p[0] - bx) / bd, (p[1] - bz) / bd]); }
  list.map((m, i) => [m, faces[i]]).sort((u, v) => v[0][3] - u[0][3]).forEach((e, i) => { list[i] = e[0]; faces[i] = e[1]; }); /* the hardest knock first: the wall view opens on it */ B.marks.set(list); }
function presetBall(a) { seed = 53; life.sc = []; life.dents = []; const nS = Math.round(90 * a), nD = Math.round(8 * Math.pow(a, 1.3));
  for (let i = 0; i < nS; i++) { const d = unit(); life.sc.push({ d, t: perp(d), b: +(0.07 + 0.04 * rnd()).toFixed(3), L: +(0.22 + 0.5 * rnd()).toFixed(3), ty: rnd() < 0.2 ? 3 : 0, sd: +(rnd() * 50).toFixed(2), k: +((0.25 + 0.75 * rnd()) * (0.5 + 0.5 * a)).toFixed(2) }); }
  for (let i = 0; i < nD; i++) { const d = unit(), kind = dentLook === 'mixed' ? ['flat', 'gouge', 'dimple', 'flat'][i % 4] : dentLook, h = kind === 'flat' ? (0.035 + 0.04 * rnd()) * (0.6 + 0.5 * a) : kind === 'gouge' ? (0.012 + 0.014 * rnd()) * (0.7 + 0.5 * a) : (0.05 + 0.04 * rnd()) * (0.7 + 0.4 * a); /* a flat: wide and shallow. a gouge: narrow, drawn out long. a dimple: a small deep bowl */
    if (kind === 'dimple') life.dents.push({ d, k: 2, h: +Math.min(0.12, h).toFixed(4) }); else if (kind === 'gouge') { const t = perp(d), l = 0.75 + 0.1 * rnd(); life.dents.push({ d, k: 0, h: +h.toFixed(4), t: t.map((v) => +(v * l).toFixed(3)) }); } else life.dents.push({ d, k: 0, h: +h.toFixed(4) }); }
  life.rev++; life.redo = true; }
const APPLY = { holes: () => presetHoles(set.holes / 100), runs: () => presetRuns(set.runs), line: () => presetLine(set.line / 100), walls: () => presetWalls(set.walls / 100), ball: () => presetBall(set.ball / 100), size: () => { AGE_LOOK.size = set.size / 100; } };
const SHOW = { holes: (v) => v + '%', runs: (v) => v + ' runs', line: (v) => v + '%', walls: (v) => v + '%', ball: (v) => v + '%', size: (v) => v + '%' };
function put(k, v) { set[k] = +v; $('s-' + k).value = v; $('v-' + k).textContent = SHOW[k](+v); APPLY[k](); }

// ---- the board ----
async function load() { busy = true; if (view) view.clear();
  run = makeRun(LEVEL, stage.resize(false)); run.life = life; age = makeAge(run.board); age.paintK = live; run.board.age = age; const zs = run.board.zs || 1; lane = LANE.map((p) => [p[0], p[1] * zs, p[2]]); guide = route(run.board) || lane; /* the way the painted line takes (view/guideView.js draws the same road) */
  await stage.setWeather(LEVEL.weather, LEVEL.sun); view = await makeBoardView(stage.scene, run.board);
  for (const k of Object.keys(APPLY)) APPLY[k](); newBot(); for (let i = 0; i < 2; i++) draw(); busy = false; start(run); }
function newBot() { bot = botOn ? makeBot(run.board, { speed: 95 + 40 * rnd(), line: strayed(1) }) : null; }
// a new try on the same board: the wall marks stay (the age is the page's own and stays anyway)
function again() { const marks = run.board.marks.list; age.endRun(Math.min(live, 5)); /* a sped-up run counts as five at most, or the floor is full after one */ reset(run); run.board.age = age; run.board.marks.set(marks); run.life = life; age.lift(); newBot(); start(run); $('v-runs').textContent = Math.round(age.n) + ' runs'; $('s-runs').value = Math.min(60, age.n); } /* the slider follows the runs played */
function eye() { const b = run.ball, B = run.board, want = eyeMode === 'board' ? 0 : 1; eyeK += (want - eyeK) * 0.12; if (eyeK < 0.004) return null;
  if (eyeMode === 'hole') { const h = B.holes[eyeHole % B.holes.length]; return { k: eyeK, pos: [h.x, 44, h.z + 4], look: [h.x, 0, h.z], fov: 46 }; }
  if (eyeMode === 'wall') { const M = B.marks.list, m = M.length ? M[eyeHole % M.length] : null, w = B.walls.find((w) => !w.outer) || B.walls[0], x = m ? m[0] : (w.x0 + w.x1) / 2 + 6, z = m ? m[2] : w.z1; const fc = (m && faces[eyeHole % M.length]) || [0, 1]; return { k: eyeK, pos: [x + fc[0] * 40, 34, z + fc[1] * 40], look: [x, 5, z], fov: 36 }; } /* looks at a knock from the lane's side; tap wall again for the next one */
  return { k: eyeK, pos: [b.p.x, b.p.y + 30, b.p.z + 20], look: [b.p.x, b.p.y, b.p.z], fov: 38 }; }
function draw() { view.sync(run); stage.frame(run.up, eye()); }

// ---- the panel ----
for (const k of Object.keys(APPLY)) $('s-' + k).oninput = (e) => put(k, e.target.value);
const chips = (id, list, get, pick) => { const el = $(id), paint = () => { el.innerHTML = ''; for (const k of list) { const s = document.createElement('span'); s.textContent = k; if (k === String(get())) s.className = 'on'; s.onclick = () => { pick(k); paint(); }; el.appendChild(s); } }; paint(); return paint; };
chips('c-view', ['board', 'hole', 'wall', 'ball'], () => eyeMode, (k) => { if (k === eyeMode && (k === 'hole' || k === 'wall')) eyeHole++; eyeMode = k; }); /* tap hole again for the next hole */
chips('c-dent', ['flat', 'gouge', 'dimple', 'mixed'], () => dentLook, (k) => { dentLook = k; presetBall(set.ball / 100); });
chips('c-live', ['1', '10', '50'], () => live, (k) => { live = +k; age.paintK = live; });
const paintBot = chips('c-bot', ['hand', 'bot'], () => (botOn ? 'bot' : 'hand'), (k) => { botOn = k === 'bot'; newBot(); });
$('fresh').onclick = () => { for (const k of ['holes', 'runs', 'line', 'walls', 'ball']) put(k, 0); age.clear(); run.board.marks.set([]); };
$('aged').onclick = () => { put('holes', 55); put('runs', 30); put('line', 45); put('walls', 50); put('ball', 50); };
$('hide').onclick = () => { const p = $('panel'); p.classList.toggle('shut'); $('hide').textContent = p.classList.contains('shut') ? 'show' : 'hide'; };
for (const ev of ['pointerdown', 'pointermove', 'touchstart']) $('panel').addEventListener(ev, (e) => e.stopPropagation()); /* a finger on the panel does not tilt the board */
$('status').onclick = () => tilt.ask(); addEventListener('pointerdown', function once() { removeEventListener('pointerdown', once); tilt.ask(); });
addEventListener('resize', () => { if (!busy) load(); });

// the sandbox's own hole wear (its sliders write age.lean directly; the game reads matter/rims.js instead)
function press(h, sector, speed, k = 1) { if (h < 0 || h >= age.NH) return; const i = Math.floor((sector / (2 * Math.PI) * AS % AS + AS) % AS), add = (0.0035 + 0.00004 * speed) * k;
  for (let d = -2; d <= 2; d++) { const q = h * AS + (i + d + AS) % AS; age.lean[q] += add * [0.2, 0.6, 1, 0.6, 0.2][d + 2] * (1 - age.lean[q]); } age.rev++; }
let last = performance.now();
function frame(now) { const dt = (now - last) / 1000; last = now;
  if (run && !busy) { const [tx, tz] = bot && run.state === 'play' ? bot.tilt(run.ball) : tilt.read(), ev = advance(run, dt, tx, tz), b = run.ball;
    for (const e of ev) if (e.kind === 'rim') press(run.board.holes.indexOf(e.hole), e.sector, e.speed, live);
    if (run.state === 'play' && b.contact && !b.hole) age.roll(b.p.x, b.p.z); else age.lift();
    if ((run.state === 'won' || run.state === 'lost') && !endT) endT = now; if (endT && now - endT > 700) { endT = 0; again(); }
    draw(); }
  if (!Q.has('manual')) requestAnimationFrame(frame); }
for (const k of Object.keys(set)) if (Q.has(k)) set[k] = +Q.get(k); if (Q.get('view')) eyeMode = Q.get('view'); if (Q.get('hole')) eyeHole = +Q.get('hole'); if (Q.get('dent')) dentLook = Q.get('dent');
await load(); for (const k of Object.keys(set)) { $('s-' + k).value = set[k]; $('v-' + k).textContent = SHOW[k](set[k]); } paintBot();
// for tests and the Mac check: set(k, v), step and draw by hand
window.D = { get run() { return run; }, get view() { return view; }, get age() { return age; }, stage, life, STEP, put, again, tick: (tx, tz, n = 1) => { for (let i = 0; i < n; i++) tick(run, tx, tz); }, draw: (n = 1) => { for (let i = 0; i < n; i++) { if (eyeMode !== 'board') eyeK = 1; draw(); } }, eye: (m, h) => { eyeMode = m; if (h !== undefined) eyeHole = h; eyeK = m === 'board' ? 0 : 1; } };
requestAnimationFrame(frame);
