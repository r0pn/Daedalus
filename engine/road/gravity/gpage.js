// The page of the gravity run: a bare grey test of the feel (robert, Dec 29: upright, heights, bobsleigh and rollercoaster,
// a heavy ball, free turns from the speed it has gathered). Two ways to lean behind a switch, as he chose: thumbs or tilt.
import { GR, buildTrack, makeGRun, restartG, releaseG, gAdvance, gTick, makeGBot } from './rules.js';
import { TRACKS } from './tracks.js';
import { GEN4 } from './gen4.js';
import { makeSave } from '../../shell/save.js'; /* in the game, run 4's times and medals go into the game's own save */
import { makeGView } from './view.js';
import { makeGCam } from './cam.js';
import { makeTilt } from '../../input/tilt.js';
import { makeSound } from '../../matter/sound.js';
import { STEP, TILT_MAX } from '../../rules/run.js';

// Tracks: ?track=1..23 = the generator's run 4 (gen4.js); ?track=h1 = the hand-made first track. The picker reloads the page with the track's number.
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), qt = Q.get('track') || '1', HAND = qt[0] === 'h' && TRACKS[qt.slice(1)], gi = Math.max(1, Math.min(GEN4.length, parseInt(qt, 10) || 1)), GEN = HAND ? null : GEN4[gi - 1], TID = HAND ? qt : GEN.id, MED = GEN ? GEN.medals : null;
const track = buildTrack(HAND || GEN.spec), run = makeGRun(track); run.board = { floorName: 'birch' };
const view = makeGView($('view'), track), cam = makeGCam(run), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound(); tilt.full = 28;
const KEY = 'gravity-best-v2-' + TID, KMODE = 'gravity-mode-v2'; let best = null; try { best = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} let mode = Q.get('mode') || (() => { try { return localStorage.getItem(KMODE); } catch (e) { return null; } })() || 'tilt'; /* robert on the first track: 'i think tilt is fine' */
const bot = Q.has('bot') ? makeGBot(track, Q.get('bot') === 'none' ? { none: true } : {}) : null; let started = false, wonAt = 0; const GSAVE = makeSave(); if (GEN) GSAVE.played(4, gi - 1); if (Q.get('from') === 'game') { for (const host of [document.body, $('card')]) { const b = document.createElement('button'); b.textContent = 'MENU'; b.className = host === document.body ? 'gmenu' : 'big'; b.addEventListener('click', () => { location.href = 'game.html?screen=levels&run=4'; }); host.appendChild(b); } if (GEN && gi < GEN4.length) { const nb = document.createElement('button'); nb.textContent = 'NEXT TRACK'; nb.className = 'big'; nb.addEventListener('click', (e) => { e.stopPropagation(); location.href = 'run4.html?track=' + (gi + 1) + '&from=game'; }); $('card').appendChild(nb); } } /* in the game: back to its menus, or on to the next track (the save opens it once this one is finished) */
const fmt = (t) => t.toFixed(2), setMode = (m) => { mode = m; try { localStorage.setItem(KMODE, m); } catch (e) {} $('pt').className = m === 'thumbs' ? 'on' : ''; $('pp').className = m === 'tilt' ? 'on' : ''; $('mode').textContent = m === 'thumbs' ? 'THUMBS' : 'TILT';
  $('how').textContent = m === 'thumbs' ? 'Hold the left or right side of the screen to lean. Both sides together brake. (Keys: arrows, space.)' : 'Lean the phone left or right. Touch anywhere to brake.'; $('hl').textContent = m === 'thumbs' ? 'LEAN LEFT' : ''; $('hr').textContent = m === 'thumbs' ? 'LEAN RIGHT' : 'TOUCH = BRAKE'; };
setMode(mode === 'thumbs' ? 'thumbs' : 'tilt'); $('pt').onclick = () => setMode('thumbs'); $('pp').onclick = () => setMode('tilt'); $('mode').onclick = async () => { setMode(mode === 'thumbs' ? 'tilt' : 'thumbs'); if (mode === 'tilt') await tilt.ask(); };
const medal = (t) => !MED ? '' : t <= MED.author ? 'AUTHOR' : t <= MED.gold ? 'GOLD' : t <= MED.silver ? 'SILVER' : t <= MED.bronze ? 'BRONZE' : '';
const showBest = () => { $('best').textContent = best ? 'BEST ' + fmt(best.t) + (medal(best.t) ? ' ' + medal(best.t) : '') : MED ? 'GOLD ' + fmt(MED.gold) : 'NO BEST YET'; }; showBest();
{ const box = $('tracks'); $('tname').textContent = GEN ? 'TRACK ' + gi + ' OF ' + GEN4.length : 'HAND-MADE TRACK'; GEN4.forEach((g, k) => { const bt = document.createElement('button'); bt.textContent = String(k + 1); if (GEN && k + 1 === gi) bt.className = 'on'; bt.addEventListener('click', () => { const q = new URLSearchParams(location.search); q.set('track', String(k + 1)); location.search = q.toString(); }); box.appendChild(bt); }); }

// touches: which sides of the screen are held; keys for the Mac
const held = new Map(), keys = {}; const down = (e) => { if (e.target.closest && e.target.closest('button')) return; held.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); press(); }, up = (e) => { held.delete(e.pointerId); };
addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { if (e.repeat) return; keys[e.key] = 1; if (e.key === 'r' || e.key === 'R') retry(); else if (e.key === ' ' || e.key.startsWith('Arrow')) { e.preventDefault(); press(); } }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
function press() { if (!started) return; if (run.state === 'won') { if (performance.now() - wonAt > 400) retry(); return; } if (run.state === 'ready') { releaseG(run); cam.snap(); } }
function input() { let l = 0, r = 0; for (const s of held.values()) { if (s < 0) l = 1; else r = 1; } if (keys.ArrowLeft) l = 1; if (keys.ArrowRight) r = 1; const kb = keys[' '] || keys.ArrowDown;
  if (mode === 'tilt') { const tx = tilt.read()[0], u = Math.min(1, Math.abs(tx) / TILT_MAX), lean = keys.ArrowLeft ? -1 : keys.ArrowRight ? 1 : Math.sign(tx) * Math.pow(u, 0.55); return [lean, held.size > 0 || !!kb]; } // the maze's tilt curve undone: the lean grows evenly with the phone's, full at 28 degrees
  return [r - l, (l && r) || !!kb]; }
function retry() { restartG(run); cam.snap(); $('card').style.display = 'none'; $('delta').style.opacity = 0; if (bot) releaseG(run); }
$('retry').onclick = retry; $('again').onclick = retry;
$('go').onclick = async () => { sound.unlock(); if (mode === 'tilt') await tilt.ask(); started = true; $('start').style.display = 'none'; retry(); };
let callT = 0; const call = (s) => { $('call').textContent = s; $('call').style.opacity = 1; callT = 0.9; };
function fx() { for (const f of run.fx) {
  if (f.kind === 'split') { if (best && best.splits && best.splits[f.i] != null) { const d = f.t - best.splits[f.i], el = $('delta'); el.textContent = (d <= 0 ? '-' : '+') + Math.abs(d).toFixed(2); el.style.background = d <= 0 ? '#1f6feb' : '#d1242f'; el.style.opacity = 1; setTimeout(() => { el.style.opacity = 0; }, 1600); } }
  else if (f.kind === 'off') call('OVER THE EDGE'); else if (f.kind === 'land' && f.air > 0.25) call('AIR ' + f.air.toFixed(1) + ' s');
  else if (f.kind === 'won') { wonAt = performance.now(); const first = !best, pb = !best || run.t < best.t; $('ctime').textContent = fmt(run.t); $('cnote').textContent = (pb ? (first ? 'FIRST TIME SET' : 'NEW BEST  -' + (best.t - run.t).toFixed(2)) : 'BEST ' + fmt(best.t) + '  +' + (run.t - best.t).toFixed(2)) + (medal(run.t) ? '\n' + medal(run.t) + ' MEDAL' : MED ? '\nbronze ' + fmt(MED.bronze) + '  silver ' + fmt(MED.silver) + '  gold ' + fmt(MED.gold) : '') + '\ntop speed ' + (run.top / 1000).toFixed(2) + ' m/s' + (run.offs ? '\nover the edge ' + run.offs + ' time' + (run.offs > 1 ? 's' : '') : '\nnever left the track');
    if (GEN && !bot) { try { GSAVE.finish(GEN.id, run.t, MED); } catch (e) {} }
    if (pb) { best = { t: run.t, splits: run.splits.slice() }; try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} showBest(); } $('card').style.display = 'flex'; } } run.fx.length = 0; }
let last = performance.now(), eye = null, acc = 0;
function step(dt) { let lean = 0, brake = false; if (!bot) [lean, brake] = input(); let evs;
  if (bot) { evs = []; acc += Math.min(dt, 0.05); while (acc >= STEP) { acc -= STEP; if (run.state === 'play') [lean, brake] = bot.input(run); run.events.length = 0; gTick(run, lean, brake); for (const e of run.events) evs.push(e); } } else evs = gAdvance(run, dt, lean, brake);
  fx(); eye = cam.update(run, dt); try { sound.frame(run, evs, dt); } catch (e) {} view.tick(dt);
  const b = run.ball, sp = Math.hypot(b.v.x, b.v.y, b.v.z); $('time').textContent = fmt(run.t); $('speed').firstChild.nodeValue = (sp / 1000).toFixed(1) + ' '; $('high').firstChild.nodeValue = (Math.max(0, b.p.y - track.S[track.end].y) / 1000).toFixed(2) + ' ';
  if (mode === 'thumbs') { $('hl').classList.toggle('on', lean < 0 || brake); $('hr').classList.toggle('on', lean > 0 || brake); } else { $('hl').classList.remove('on'); $('hr').classList.toggle('on', brake); } const op = run.t > 4 && run.state === 'play' ? 0.25 : 1; $('hl').style.opacity = op; $('hr').style.opacity = op;
  $('dot').style.transform = 'translateX(' + (lean * 52).toFixed(1) + 'px)'; $('dot').style.background = brake ? '#d1242f' : '#ffd166';
  if (callT > 0) { callT -= dt; if (callT <= 0) $('call').style.opacity = 0; } }
function loop(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; step(dt); view.frame(run, eye); requestAnimationFrame(loop); }
addEventListener('resize', () => { view.resize(); cam.aspect = view.aspect; }); view.resize(); cam.aspect = view.aspect; restartG(run); eye = cam.update(run, 0);
window.D = { run, track, cam, view, GR, MED, TID, where: () => { const q = view.ball.position.clone().project(view.camera); return [q.x, q.y, q.z]; }, steps: (n, lean = 0, brake = false) => { for (let i = 0; i < n; i++) gTick(run, lean, brake); }, draw: () => { eye = cam.update(run, 1 / 60); view.frame(run, eye); }, release: () => releaseG(run), retry, botStep: (n, opt) => { const bb = makeGBot(track, opt || {}); for (let i = 0; i < n && run.state !== 'won'; i++) { const [l, k] = bb.input(run); gTick(run, l, k); } } };
if (Q.has('manual')) { started = true; $('start').style.display = 'none'; view.frame(run, eye); } else requestAnimationFrame(loop);
if (Q.has('auto')) { started = true; $('start').style.display = 'none'; retry(); }
