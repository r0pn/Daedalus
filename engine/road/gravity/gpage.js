// The page of the gravity run (robert, Dec 29: upright, heights, bobsleigh and rollercoaster, a heavy ball, free turns from
// the speed it has gathered). Two ways to lean behind a switch, as he chose: thumbs or tilt.
import { GR, buildTrack, makeGRun, restartG, releaseG, gAdvance, gTick, makeGBot } from './rules.js';
import { TRACKS } from './tracks.js';
import { GEN4 as GEN23 } from './gen4.js';
import { TRIAL4 } from './trial4.js';
import { makeGView } from './view.js';
import { makeGCam } from './cam.js';
import { makeTilt } from '../../input/tilt.js';
import { makeSound } from '../../matter/sound.js';
import { STEP, TILT_MAX } from '../../rules/run.js';

// Tracks: ?track=1..23 = the generator's run 4 (gen4.js); ?track=h1, h2 = the hand-made ones. A track is loaded in place (picker,
// Next on the finish card): the page is not reloaded, so the sound and the phone's tilt, once allowed, carry on.
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
// the trial of Dec 30 (low edges, a fall = back to the last gate): a build named ...trial..., or ?trial, shows its four tracks instead of the 23
const TRIAL = Q.has('trial') || /trial/.test($('build').textContent), GEN4 = TRIAL ? TRIAL4 : GEN23;
const tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound(); tilt.full = 28;
const KMODE = 'gravity-mode-v2'; let mode = Q.get('mode') || (() => { try { return localStorage.getItem(KMODE); } catch (e) { return null; } })() || 'tilt'; /* robert on the first track: 'i think tilt is fine' */
let HAND, gi, GEN, TID, MED, track, run, view, cam, bot, best, KEY, eye = null, started = false, wonAt = 0;
const fmt = (t) => t.toFixed(2), medal = (t) => !MED ? '' : t <= MED.author ? 'AUTHOR' : t <= MED.gold ? 'GOLD' : t <= MED.silver ? 'SILVER' : t <= MED.bronze ? 'BRONZE' : '';
const showBest = () => { $('best').textContent = best ? 'BEST ' + fmt(best.t) + (medal(best.t) ? ' ' + medal(best.t) : '') : MED ? 'GOLD ' + fmt(MED.gold) : 'NO BEST YET'; };
function load(qt) { HAND = qt[0] === 'h' && TRACKS[qt.slice(1)]; gi = Math.max(1, Math.min(GEN4.length, parseInt(qt, 10) || 1)); GEN = HAND ? null : GEN4[gi - 1]; TID = HAND ? qt : GEN.id; MED = GEN ? GEN.medals : null;
  if (view) view.dispose(); track = buildTrack(HAND || GEN.spec); run = makeGRun(track); run.board = { floorName: 'birch' }; view = makeGView($('view'), track); cam = makeGCam(run); view.resize(); cam.aspect = view.aspect; view.warm();
  bot = Q.has('bot') ? makeGBot(track, Q.get('bot') === 'none' ? { none: true } : {}) : null; KEY = 'gravity-best-v2-' + TID; best = null; try { best = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} showBest();
  $('tname').textContent = GEN ? (TRIAL ? 'TRIAL: TRACK ' + GEN.n + ', LOW EDGES' : 'TRACK ' + gi + ' OF ' + GEN4.length) : (qt === 'h4' ? 'DENSE TRACK: LOOP, BRIDGE, JUMP' : qt === 'h3' ? 'DENSE TRACK' : 'HAND-MADE TRACK'); for (const bt of $('tracks').children) bt.className = GEN && +bt.dataset.k === gi ? 'on' : '';
  try { const q = new URLSearchParams(location.search); q.set('track', HAND ? qt : String(gi)); history.replaceState(null, '', '?' + q.toString()); } catch (e) {}
  $('card').classList.remove('show'); $('delta').style.opacity = 0; restartG(run); eye = cam.update(run, 0); }
GEN4.forEach((g, k) => { const bt = document.createElement('button'); bt.textContent = String(g.n || k + 1); bt.dataset.k = k + 1; bt.addEventListener('click', () => load(String(k + 1))); $('tracks').appendChild(bt); });
const setMode = (m) => { mode = m; try { localStorage.setItem(KMODE, m); } catch (e) {} $('pt').className = m === 'thumbs' ? 'on' : ''; $('pp').className = m === 'tilt' ? 'on' : ''; $('mode').textContent = m === 'thumbs' ? 'THUMBS' : 'TILT';
  $('how').textContent = m === 'thumbs' ? 'Hold the left or right side of the screen to lean. Both sides together brake. (Keys: arrows, space.)' : 'Lean the phone left or right. Touch anywhere to brake.'; $('hl').textContent = m === 'thumbs' ? 'LEAN LEFT' : ''; $('hr').textContent = m === 'thumbs' ? 'LEAN RIGHT' : 'TOUCH = BRAKE'; };
setMode(mode === 'thumbs' ? 'thumbs' : 'tilt'); $('pt').onclick = () => setMode('thumbs'); $('pp').onclick = () => setMode('tilt'); $('mode').onclick = async () => { setMode(mode === 'thumbs' ? 'tilt' : 'thumbs'); if (mode === 'tilt') await tilt.ask(); };
// the two dense hand tracks (robert, Dec 30: compact like a roller coaster; jump, bridge, looping) sit after the 23 in the picker
if (!TRIAL) for (const [name, qt] of [['DENSE', 'h3'], ['LOOP', 'h4']]) { const bt = document.createElement('button'); bt.textContent = name; bt.style.width = 'auto'; bt.style.padding = '0 10px'; bt.addEventListener('click', () => load(qt)); $('tracks').appendChild(bt); }
load(Q.get('track') || (/dense/.test($('build').textContent) ? 'h4' : '1'));

// touches: which sides of the screen are held; keys for the Mac
const held = new Map(), keys = {}; const down = (e) => { if (e.target.closest && e.target.closest('button')) return; if (run.state === 'won') return; held.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); press(); }, up = (e) => { held.delete(e.pointerId); };
addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { if (e.repeat) return; keys[e.key] = 1; if (e.key === 'r' || e.key === 'R') retry(); else if ((e.key === 'Enter' || e.key === 'n' || e.key === 'N') && run.state === 'won') next(); else if (e.key === ' ' || e.key.startsWith('Arrow')) { e.preventDefault(); press(); } }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
function press() { if (!started) return; if (run.state === 'won') { if (performance.now() - wonAt > 400) retry(); return; } /* on the card only a key reaches here: space or an arrow rides again */ if (run.state === 'ready') { releaseG(run); cam.snap(); } }
function input() { let l = 0, r = 0; for (const s of held.values()) { if (s < 0) l = 1; else r = 1; } if (keys.ArrowLeft) l = 1; if (keys.ArrowRight) r = 1; const kb = keys[' '] || keys.ArrowDown;
  if (mode === 'tilt') { const tx = tilt.read()[0], u = Math.min(1, Math.abs(tx) / TILT_MAX), lean = keys.ArrowLeft ? -1 : keys.ArrowRight ? 1 : Math.sign(tx) * Math.pow(u, 0.55); return [lean, held.size > 0 || !!kb]; } // the maze's tilt curve undone: the lean grows evenly with the phone's, full at 28 degrees
  return [r - l, (l && r) || !!kb]; }
function retry() { restartG(run); cam.snap(); $('card').classList.remove('show'); $('delta').style.opacity = 0; if (bot) releaseG(run); }
function next() { if (!GEN || gi >= GEN4.length) return; load(String(gi + 1)); retry(); }
$('retry').onclick = retry; $('again').onclick = retry; $('next').onclick = next;
$('go').onclick = async () => { sound.unlock(); if (mode === 'tilt') await tilt.ask(); started = true; $('start').style.display = 'none'; retry(); };
let callT = 0; const call = (s) => { $('call').textContent = s; $('call').style.opacity = 1; callT = 0.9; };
function fx() { for (const f of run.fx) {
  if (f.kind === 'split') { if (best && best.splits && best.splits[f.i] != null) { const d = f.t - best.splits[f.i], el = $('delta'); el.textContent = (d <= 0 ? '-' : '+') + Math.abs(d).toFixed(2); el.style.background = d <= 0 ? '#1f6feb' : '#d1242f'; el.style.opacity = 1; setTimeout(() => { el.style.opacity = 0; }, 1600); } }
  else if (f.kind === 'off') { call(run.again >= 1 ? (mode === 'thumbs' ? 'TOO FAST: BOTH THUMBS BRAKE' : 'TOO FAST: TOUCH TO BRAKE') : 'OVER THE EDGE'); if (run.again >= 1) callT = 2.2; } /* a second fall at the same gate: say how to slow down (Mac check, Dec 30: without the brake nobody got round) */ else if (f.kind === 'land' && f.air > 0.25) call('AIR ' + f.air.toFixed(1) + ' s');
  else if (f.kind === 'won') { wonAt = performance.now(); const first = !best, pb = !best || run.t < best.t, m = medal(run.t), COL = { AUTHOR: '#8FB3A0', GOLD: '#D9A93F', SILVER: '#C9C7C2', BRONZE: '#A8693A' }, cap = (s) => s[0] + s.slice(1).toLowerCase();
    // the result, as the UI spec has it: the time, the medal reached, the time needed for the next one; Again and Next. The author's time is a hidden medal: named only when beaten.
    $('clabel').textContent = GEN ? 'TRACK ' + (GEN.n || gi) : 'HAND-MADE TRACK'; $('cnum').textContent = fmt(run.t); $('cmedal').textContent = m ? cap(m) : MED ? 'No medal' : ''; $('cmedal').style.color = m ? COL[m] : '#B3A794';
    const nx = !MED || m === 'AUTHOR' || m === 'GOLD' ? null : m === 'SILVER' ? ['Gold', MED.gold] : m === 'BRONZE' ? ['Silver', MED.silver] : ['Bronze', MED.bronze]; $('cnext').textContent = nx ? nx[0] + ' at ' + fmt(nx[1]) + ' s' : '';
    $('cbest').textContent = (pb ? (first ? 'First time set' : 'New best, ' + (best.t - run.t).toFixed(2) + ' s quicker') : 'Best ' + fmt(best.t) + ' s') + (run.offs ? ' \u00b7 over the edge ' + run.offs + (run.offs > 1 ? ' times' : ' time') : '');
    const more = !!GEN && gi < GEN4.length; $('next').style.display = more ? '' : 'none'; $('next').className = 'main'; $('again').className = more ? '' : 'main';
    if (pb) { best = { t: run.t, splits: run.splits.slice() }; try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} showBest(); } $('card').classList.add('show'); } } run.fx.length = 0; }
let last = performance.now(), acc = 0;
function step(dt) { let lean = 0, brake = false; if (!bot) [lean, brake] = input(); let evs;
  if (bot) { evs = []; acc += Math.min(dt, 0.05); while (acc >= STEP) { acc -= STEP; if (run.state === 'play') [lean, brake] = bot.input(run); run.events.length = 0; gTick(run, lean, brake); for (const e of run.events) evs.push(e); } } else evs = gAdvance(run, dt, lean, brake);
  fx(); eye = cam.update(run, dt); try { sound.frame(run, evs, dt); } catch (e) {} view.tick(dt);
  const b = run.ball, sp = Math.hypot(b.v.x, b.v.y, b.v.z); $('time').textContent = fmt(run.t); $('speed').firstChild.nodeValue = (sp / 1000).toFixed(1) + ' '; $('high').firstChild.nodeValue = (Math.max(0, b.p.y - track.S[track.end].y) / 1000).toFixed(2) + ' ';
  if (mode === 'thumbs') { $('hl').classList.toggle('on', lean < 0 || brake); $('hr').classList.toggle('on', lean > 0 || brake); } else { $('hl').classList.remove('on'); $('hr').classList.toggle('on', brake); } const op = run.t > 4 && run.state === 'play' ? 0.25 : 1; $('hl').style.opacity = op; $('hr').style.opacity = op;
  $('dot').style.transform = 'translateX(' + (lean * 52).toFixed(1) + 'px)'; $('dot').style.background = brake ? '#d1242f' : '#ffd166';
  if (callT > 0) { callT -= dt; if (callT <= 0) $('call').style.opacity = 0; } }
function loop(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); view.frame(run, eye); requestAnimationFrame(loop); }
addEventListener('resize', () => { view.resize(); cam.aspect = view.aspect; });
window.D = { get run() { return run; }, get track() { return track; }, get cam() { return cam; }, get view() { return view; }, GR, get MED() { return MED; }, get TID() { return TID; }, load, next, where: () => { const q = view.ball.position.clone().project(view.camera); return [q.x, q.y, q.z]; }, steps: (n, lean = 0, brake = false) => { for (let i = 0; i < n; i++) gTick(run, lean, brake); }, draw: () => { eye = cam.update(run, 1 / 60); view.frame(run, eye); }, release: () => releaseG(run), retry, botStep: (n, opt) => { const bb = makeGBot(track, opt || {}); for (let i = 0; i < n && run.state !== 'won'; i++) { const [l, k] = bb.input(run); gTick(run, l, k); } } };
if (Q.has('manual')) { started = true; $('start').style.display = 'none'; view.frame(run, eye); } else requestAnimationFrame(loop);
if (Q.has('auto')) { started = true; $('start').style.display = 'none'; retry(); }
