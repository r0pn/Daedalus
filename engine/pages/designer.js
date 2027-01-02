// The board designer: robert draws his own boards on his phone or his Mac, plays them on the real engine, keeps them, and sends
// the bots over them. A board is ordinary level data (levels/check.js); nothing here changes the game or its boards.
// Screens: the list of boards, the plan editor (pages/designer-edit.js), the 3D play of one board. Storage: pages/designer-store.js.
import { checkLevel } from '../levels/check.js';
import { WEATHER } from '../matter/weather.js';
import { makeRun, reset, start, advance, fairWeather } from '../rules/run.js';
import { makeLife } from '../rules/life.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeGovernor } from '../view/governor.js';
import { makeEditor, drawPlan, newPlan, toLevel, holeR } from './designer-edit.js';
import { makeStore, toCode, fromCode } from './designer-store.js';
import { sendBots } from './designer-bots.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const BALLS = [18, 13.5, 10.5, 8, 6, 4.5, 3.5, 2.5], FLOORS = ['birch', 'maple', 'oak', 'ice'], DMG = ['full', 'light', 'none'];
const TOOLS = [['hole', 'Hole'], ['wall', 'Wall'], ['peg', 'Dowel'], ['wax', 'Wax'], ['start', 'Ball'], ['end', 'Finish'], ['end2', '2nd exit'], ['erase', 'Erase']];
const rid = () => Math.random().toString(36).slice(2, 10);
const store = makeStore(() => { if ($('list').classList.contains('on')) list(); $('where').textContent = 'Saved on ' + store.where + '.'; });
let cur = null;
const screen = (id) => { for (const s of document.querySelectorAll('.scr')) s.classList.toggle('on', s.id === id); closeSheets(); };
const closeSheets = () => { for (const s of document.querySelectorAll('.sheet')) s.classList.remove('on'); };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = closeSheets;
const blank = () => ({ id: rid(), name: 'Board ' + (store.list().length + 1), plan: newPlan(), set: { ball: 8, floor: 'birch', weather: 'noon', damage: 'full', par: null } });

// ---- the list
function list() { const el = $('lst'); el.innerHTML = '';
  const add = document.createElement('button'); add.className = 'card new'; add.innerHTML = '<div class="plus">+</div><span>New board</span>'; add.onclick = () => { const d = blank(); store.save(d); open(d.id); }; el.appendChild(add);
  for (const d of store.list()) { const b = document.createElement('button'); b.className = 'card'; const c = document.createElement('canvas'), s = document.createElement('span'); s.textContent = d.name; b.append(c, s); el.appendChild(b); b.onclick = () => open(d.id);
    requestAnimationFrame(() => { const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); c.width = r.width * k; c.height = r.height * k; const g = c.getContext('2d'); g.scale(k, k); drawPlan(g, d, r.width, r.height); }); }
  $('where').textContent = 'Saved on ' + store.where + '.'; }

// ---- the editor
const ed = makeEditor($('plan'), () => { store.save(cur); check(); $('undo').style.opacity = ed.canUndo ? 1 : 0.4; });
TOOLS.forEach(([t, n]) => { const b = document.createElement('button'); b.className = 'pill' + (t === ed.tool ? ' on' : ''); b.textContent = n; b.dataset.t = t; b.onclick = () => { ed.tool = t; for (const x of $('tools').children) x.classList.toggle('on', x.dataset.t === t); hint(); }; $('tools').appendChild(b); });
const HINT = { hole: 'Tap to cut a hole. Drag anything to move it.', wall: 'Drag a line for a wall, drag a box for a block.', peg: 'Tap to stand a round dowel.', wax: 'Tap to wax the wood: a third of the grip for a moment.', start: 'Tap where the ball starts.', end: 'Tap where the finish hole goes.', end2: 'Tap for a second way out (the descent\'s choice).', erase: 'Tap a piece to take it away.' };
const hint = () => { const m = $('msg'); if (!m.dataset.bad) { m.textContent = HINT[ed.tool]; m.className = 'hint'; } };
function problems() { const L = toLevel(cur), bad = checkLevel(L), p = cur.plan, R = cur.set.ball, hr = holeR(cur.set);
  for (const h of [...p.holes, p.end, ...(p.end2 ? [p.end2] : [])]) if (Math.hypot(h[0] - p.start[0], h[1] - p.start[1]) < hr + R) { bad.push('the ball starts on a hole'); break; }
  for (const w of [...p.walls, ...p.pegs.map(([x, z, r]) => [x - r, x + r, z - r, z + r])]) if (Math.hypot(p.start[0] - Math.max(w[0], Math.min(w[1], p.start[0])), p.start[1] - Math.max(w[2], Math.min(w[3], p.start[1]))) < R) { bad.push('the ball starts inside a wall'); break; }
  if (Math.abs(p.start[0]) + R > 32.5 || Math.abs(p.start[1]) + R > 52) bad.push('the ball starts in the box side');
  return [...new Set(bad)]; }
function check() { const bad = problems(), m = $('msg'); if (bad.length) { m.textContent = bad.slice(0, 2).join(' · '); m.className = ''; m.dataset.bad = 1; } else { delete m.dataset.bad; hint(); } return bad; }
function open(id) { cur = store.get(id); if (!cur) return; screen('edit'); $('ename').textContent = cur.name; ed.open(cur); requestAnimationFrame(() => ed.draw()); check(); $('undo').style.opacity = 0.4; }
$('back').onclick = () => { screen('list'); list(); };
$('undo').onclick = () => ed.undo();
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && $('edit').classList.contains('on')) { e.preventDefault(); ed.undo(); } });

// ---- board settings
const chips = (el, items, on, pick, label = (v) => v) => { $(el).innerHTML = ''; for (const v of items) { const b = document.createElement('button'); b.className = 'pill' + (v === on ? ' on' : ''); b.textContent = label(v); b.onclick = () => { pick(v); settings(); }; $(el).appendChild(b); } };
function settings() { const s = cur.set, upd = () => { store.save(cur); ed.over.traces = null; ed.draw(); check(); };
  $('sname').value = cur.name; $('spar').value = s.par || '';
  chips('sball', BALLS, s.ball, (v) => { s.ball = v; upd(); }, (v) => v * 2 + ' mm');
  chips('sfloor', FLOORS, s.floor, (v) => { s.floor = v; upd(); });
  chips('swx', Object.keys(WEATHER), s.weather, (v) => { s.weather = v; upd(); });
  chips('sdmg', DMG, s.damage, (v) => { s.damage = v; upd(); }, (v) => ({ full: 'dents', light: 'scratches only', none: 'none' })[v]); }
$('sname').oninput = () => { cur.name = $('sname').value.trim() || 'My board'; $('ename').textContent = cur.name; store.save(cur); };
$('spar').oninput = () => { const v = parseFloat($('spar').value); cur.set.par = v > 0 ? v : null; store.save(cur); check(); };
$('setb').onclick = () => { closeSheets(); settings(); $('set').classList.add('on'); };
$('dup').onclick = () => { const d = JSON.parse(JSON.stringify(cur)); d.id = rid(); d.name = cur.name + ' copy'; store.save(d); open(d.id); };
$('del').onclick = () => { const b = $('del'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete board'; }, 2500); return; } delete b.dataset.sure; b.textContent = 'Delete board'; store.remove(cur.id); screen('list'); list(); }; /* no confirm(): a page inside claude.ai may not show one */

// ---- share: the board as a code and a link
$('shareb').onclick = () => { closeSheets(); $('shh').textContent = 'Share this board'; const code = toCode({ name: cur.name, plan: cur.plan, set: cur.set }), linkable = /^https?:/.test(location.protocol) && window.top === window; /* inside claude.ai the page's own address opens nothing: the code alone then */ $('copy').dataset.was = $('copy').textContent = linkable ? 'Copy link' : 'Copy code'; $('code').value = linkable ? location.href.split(/[?#]/)[0] + '?b=' + code : code; $('share').classList.add('on'); };
$('import').onclick = () => { $('shh').textContent = 'Open a board from a code'; $('code').value = ''; $('share').classList.add('on'); $('code').focus(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('code').value); $('copy').textContent = 'Copied'; } catch (e) { $('code').select(); document.execCommand('copy'); $('copy').textContent = 'Copied'; } setTimeout(() => { $('copy').textContent = $('copy').dataset.was || 'Copy'; }, 1500); };
function adopt(d) { if (!d) return false; const n = { ...blank(), name: d.name || 'Shared board', plan: d.plan, set: { ...blank().set, ...d.set } }; store.save(n); open(n.id); return true; }
$('open').onclick = () => { if (!adopt(fromCode($('code').value))) $('shk').textContent = 'That code did not open: paste the whole link or code.'; };

// ---- bots
$('botb').onclick = async () => { closeSheets(); const bad = problems(); $('bots').classList.add('on'); const out = $('bout'); $('bbar').style.width = '0';
  if (bad.length) { out.textContent = 'Fix the board first: ' + bad.join('; ') + '.'; return; }
  out.textContent = 'The author bot looks for a clean run, then 24 hands try three times each…'; $('botb').style.opacity = 0.4; const d = cur;
  let R; try { R = await sendBots(toLevel(d), { onStep: (u) => { $('bbar').style.width = Math.round(u * 100) + '%'; } }); } catch (e) { out.textContent = 'The bots broke down: ' + e.message; $('botb').style.opacity = 1; return; }
  $('botb').style.opacity = 1; if (d !== cur) return; $('bbar').style.width = '100%';
  const falls = {}; for (const i of R.falls) if (i < d.plan.holes.length) falls[i] = (falls[i] || 0) + 1; ed.over.traces = R.traces; ed.over.falls = falls; ed.draw();
  const pc = (v) => v === undefined ? '–' : Math.round(v * 100) + '%', t = (v) => v ? v.toFixed(2) + ' s' : '–'; out.innerHTML = '';
  for (const X of R.exits) { const tb = document.createElement('table'), rows = [[d.plan.end2 ? 'Exit ' + (X.exit + 1) : 'Finish', ''], ['Author bot, clean run', X.author ? t(X.author) : X.why], ['Hands finishing first try', pc(X.first)], ['Hands finishing within 3 tries', pc(X.three)], ['Middle best time', t(X.median)], ['Fastest hand', t(X.fast)]];
    for (const [a, b] of rows) { const tr = tb.insertRow(); tr.insertCell().textContent = a; tr.insertCell().textContent = b; } tb.rows[0].cells[0].style.fontWeight = 600; out.appendChild(tb); }
  if (R.par) { const b = document.createElement('button'); b.className = 'pill main'; b.textContent = 'Set par to ' + R.par + ' s'; b.onclick = () => { cur.set.par = R.par; store.save(cur); b.textContent = 'Par is ' + R.par + ' s'; }; out.appendChild(b); } };

// ---- play the board on the real engine
const tilt = makeTilt((s) => { $('status').textContent = s; clearTimeout(tilt.tm); tilt.tm = setTimeout(() => { $('status').textContent = ''; }, 3500); });
let stage = null, sound = null, gov = null, run = null, view = null, playing = false, endT = 0, last = 0, L = null;
async function play() { const bad = problems(); if (bad.length) { $('msg').textContent = 'Fix first: ' + bad[0]; return; }
  if (matchMedia('(pointer: coarse)').matches) tilt.ask(); /* phones only (a Mac said 'iPhone refused tilt'); in the tap: iPhone asks for motion only from one */ if (!sound) sound = makeSound(); sound.unlock();
  L = fairWeather(toLevel(cur)); screen('play'); $('pname').textContent = cur.name; $('end').classList.remove('on'); $('clock').textContent = '';
  if (!stage) { stage = makeStage($('view')); gov = makeGovernor(stage, { say: (g) => { $('gov').textContent = g.pace === 2 ? '30' : '60'; } }); }
  stage.top = Math.ceil(document.querySelector('#play header').getBoundingClientRect().bottom); stage.resize(false);
  if (view) { view.clear(); view = null; } run = makeRun(L); run.life = makeLife();
  stage.lens.mode = 'a'; stage.lens.k = Math.max(0, Math.min(1, (5.6 - run.ball.r) / 3.77)); await stage.setWeather(L.weather, L.sun); view = await makeBoardView(stage.scene, run.board);
  for (let k = 0; k < 2; k++) { view.sync(run); stage.frame(run.up); } gov.reset(); stage.setPx(stage.pxFull()); endT = 0; start(run); playing = true; last = performance.now(); requestAnimationFrame(frame); }
function again() { const rub = run.board.polish && run.board.polish.data, marks = run.board.marks.list, rims = run.board.rims.get(); reset(run); run.board.rims.set(rims); if (rub && run.board.polish) run.board.polish.set(rub); run.board.marks.set(marks); endT = 0; $('end').classList.remove('on'); start(run); }
function frame(now) { if (!playing) return; requestAnimationFrame(frame); if (gov.skip(now)) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; let eye = null; const cut = view.cut;
  if (cut && cut.active) { const c = cut.step(dt); if (c) { eye = c.eye; for (const [n, k] of c.sounds) sound.cut(n, k); } else again(); }
  else if (run.state === 'play') { const [tx, tz] = tilt.read(), ev = advance(run, dt, tx, tz); sound.frame(run, ev, dt); $('clock').textContent = run.t.toFixed(2);
    if (run.state === 'lost' && cut) cut.start(run.ball.hole, run.ball); else if (run.state === 'lost') again();
    if (run.state === 'won') { endT = now; const par = L.par; $('et').textContent = run.t.toFixed(2) + ' s'; $('es').textContent = par ? (run.t <= par ? 'Under par (' + par + ' s).' : 'Over par (' + par + ' s).') : 'No par set yet: send the bots for one.'; } }
  else if (run.state === 'won') { advance(run, dt, 0, 0); if (now - endT > 900) $('end').classList.add('on'); }
  { const B = run.ball, lead = run.state === 'play' ? run.acc || 0 : 0, p = { ...B.p }; B.p.x += B.v.x * lead; B.p.y += B.v.y * lead; B.p.z += B.v.z * lead; view.sync(run); stage.frame(run.up, eye); B.p.x = p.x; B.p.y = p.y; B.p.z = p.z; } gov.drawn(now); }
const stop = () => { playing = false; screen('edit'); ed.draw(); };
$('playb').onclick = play; $('stop').onclick = stop; $('toedit').onclick = stop; $('again').onclick = () => again();
addEventListener('resize', () => { if (playing) { stage.top = Math.ceil(document.querySelector('#play header').getBoundingClientRect().bottom); stage.resize(false); } });

// ---- start: a board sent as a link opens straight away
list(); if (Q.get('b') && adopt(fromCode(Q.get('b')))) history.replaceState(null, '', location.pathname);
window.D = { store, ed, get cur() { return cur; }, open, play, get run() { return run; }, sendBots, toLevel, adopt };
