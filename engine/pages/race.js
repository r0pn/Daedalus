// The race page: time attack on the engine's boards. Clock from the first tilt, medal times, split gaps against your best,
// a ghost of your best (or of the author, the bot's clean run, until you have one), instant retry, local tables, and every
// best kept as a replayable record ready for the world, country, region and city tables. Nothing is sent anywhere.
// Address: ?level=N, ?weather=, ?cover= (as the play page; a changed board is its own table), ?bot=speed (a bot races,
// its times are not kept), ?manual (no loop: tests step it), ?ghost=best|author|off.
import { BOARDS } from '../levels/boards.js';
import { GEN as SET_A } from '../levelgen/out/set-a.js';
import { checkLevel } from '../levels/check.js';
import { WEATHER } from '../matter/weather.js';
import { makeRun, reset, start, tick, STEP, TILT_MAX } from '../rules/run.js';
import { makeRecord, recordTick, stamp } from '../rules/record.js';
import { makeLife } from '../rules/life.js';
import { makeBot } from '../rules/bot.js';
import { makeStage } from '../view/stage.js';
import { makeBoardView } from '../view/boardView.js';
import { makeTilt } from '../input/tilt.js';
import { makeSound } from '../matter/sound.js';
import { makeCourse, makeTracker } from '../race/course.js';
import { ghostOf, ghostAt, authorRun } from '../race/ghost.js';
import { makeRecords, makeTables, tableKey } from '../race/records.js';
import { medalTimes, medalFor, nextMedal } from '../race/medals.js';
import { makeHud, MEDAL_COL } from '../race/hud.js';
import { makeGhostView } from '../race/ghostView.js';
import { pack, unpack } from '../race/codec.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), BUILD = $('build').textContent;
const SETS = { a: SET_A }, LIST = SETS[Q.get('set')] || BOARDS, setKey = 'daedalus-race-level' + (Q.get('set') || '');
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const records = makeRecords(Q.has('bot') ? memory() : localStorage), tables = makeTables(records); /* a bot's times never touch the phone's tables */
const stage = makeStage($('view')), tilt = makeTilt((s) => { $('status').textContent = s; }), sound = makeSound(), life = makeLife();
const hud = makeHud({ retry: () => retry(), next: () => (at + 1 < LIST.length ? load(at + 1) : menu()), ghost: () => cycleGhost() }), gv = makeGhostView(stage);
const START_TILT = 0.35 * Math.PI / 180; // the clock starts when the board is first asked to tilt this much
const clampT = (a) => Math.max(-TILT_MAX, Math.min(TILT_MAX, a));

let at = Math.max(0, Math.min(LIST.length - 1, (+Q.get('level') || +localStorage.getItem(setKey) || 1) - 1));
let weather = Q.get('weather'), cover = Q.get('cover'), ghostMode = Q.get('ghost') || 'best';
let L = null, run = null, view = null, bot = null, course = null, tr = null, rec = null, key = '', aspect = 1, busy = false, inRace = false, endT = 0, tries = 0;
const G = { best: null, author: null, authorT: null }, gq = new Array(7);

function boardOf(i) { // the level as raced: a changed weather or ground is a different board, so it gets its own id and table
  let B = LIST[i], tag = '';
  if (cover) { B = { ...B }; delete B.cover; delete B.water; if (cover === 'water') B.water = { depth: 1.2 }; else if (cover !== 'bare') B.cover = { mat: cover }; tag += '+' + cover; }
  if (weather && weather !== B.weather) { B = { ...B, weather }; tag += '+' + weather; }
  return tag ? { ...B, id: B.id + tag } : B;
}
const times = () => medalTimes(L, G.authorT);
const bestT = () => { const b = records.get(key).best; return b ? b.t : null; };
const compareSplits = () => (G.best && G.best.splits.length ? G.best.splits : G.author ? G.author.splits : null);
const ghostNow = () => (ghostMode === 'best' ? G.best || G.author : ghostMode === 'author' ? G.author : null);
function chase() { hud.chase(nextMedal(bestT(), times()), bestT()); hud.ghostLabel(ghostMode === 'off' ? 'off' : ghostMode === 'best' ? (G.best ? 'best' : G.author ? 'author' : '...') : G.author ? 'author' : '...'); }

async function load(i) {
  busy = true; at = i; localStorage.setItem(setKey, i + 1); hud.hideCard(); hud.note('');
  L = boardOf(i); const bad = checkLevel({ ...L, id: LIST[i].id }); if (bad.length) throw new Error(L.id + ': ' + bad.join('; '));
  if (view) view.clear();
  aspect = stage.resize(); run = makeRun(L, aspect); run.life = life; key = tableKey(L, aspect); course = makeCourse(run.board); tr = makeTracker(course); gv.size(run.board.ball.r);
  await stage.setWeather(L.weather, L.sun); view = await makeBoardView(stage.scene, run.board);
  bot = Q.has('bot') ? makeBot(run.board, { speed: +Q.get('bot') || 100 }) : null;
  G.best = G.author = null; G.authorT = L.medals && L.medals.author != null ? L.medals.author : null; tries = records.get(key).tries;
  ready(); chips(); busy = false;
  setTimeout(() => ghosts(L.id), 30); // the replays take a moment on sand: after the first picture
}
// your best, checked by playing it again under today's rules, and the author's clean run
function ghosts(id) {
  if (!L || L.id !== id) return;
  const b = records.best(key);
  if (b) { const g = ghostOf(L, b.rec, b.rec.aspect); if (g.state === 'won' && Math.abs(g.t - b.t) < STEP * 1.01) G.best = g; else { records.setStale(key, 'replays to ' + g.state + ' ' + g.t + ' s under ' + BUILD); hud.note('your old best was set under other rules: set aside', 2200); } }
  const ak = 'daedalus-race-author:' + BUILD + ':' + key; let a = null; try { const c = localStorage.getItem(ak); if (c) a = unpack(JSON.parse(c)); } catch (e) { a = null; }
  if (!a) { a = authorRun(L, aspect, { engine: BUILD }); try { if (a && !Q.has('bot')) localStorage.setItem(ak, JSON.stringify(pack(a))); } catch (e) { /* full storage: worked out again next time */ } } /* the bot's search runs once per build and board */
  if (a) { G.author = ghostOf(L, a, aspect); if (G.authorT == null) G.authorT = a.t; }
  chase();
}
function ready() { // ball at the start, board level, clock at zero; the race begins with the first tilt
  reset(run); tr.reset(); rec = null; inRace = false; endT = 0; hud.clock(0); chase(); if (bot) bot.reset();
}
function begin() { rec = makeRecord(L, bot ? 'bot' : records.profile.platform, BUILD); rec.aspect = aspect; start(run); inRace = true; tries = records.tried(key); }
function retry() { if (busy) return; hud.hideCard(); hud.note(''); ready(); }
function cycleGhost() { ghostMode = ghostMode === 'best' ? 'author' : ghostMode === 'author' ? 'off' : 'best'; chase(); }
function menu() { hud.hideCard(); chips(); $('start').style.display = ''; }

function finish() {
  const t = +(Math.round(run.t / STEP) * STEP).toFixed(4), T = times(), medal = medalFor(t, T), date = Date.now();
  const r = records.finish(key, rec, t, tr.times.slice(), medal, date);
  if (r.isBest) { const g = ghostOf(L, rec, aspect); if (g.state === 'won') G.best = g; } /* the new best is your ghost from the next try */
  chase();
  hud.finish({ t, medal, times: T, prev: r.prev, isBest: r.isBest, rank: r.rank, tries, key, date, hasNext: at + 1 < LIST.length }, tables, records.profile);
  window.D && (window.D.last = { t, medal, ...r });
}

function chips() {
  $('lv').innerHTML = ''; LIST.forEach((B, i) => { const s = document.createElement('span'), m = records.get(tableKey(i === at ? L : boardOf(i), aspect)).best; s.innerHTML = (i + 1) + (m && m.medal ? `<i style="background:${MEDAL_COL[m.medal]}"></i>` : ''); if (i === at) s.className = 'on'; s.onclick = () => load(i); $('lv').appendChild(s); });
  $('wx').innerHTML = ''; for (const k of Object.keys(WEATHER)) { const s = document.createElement('span'); s.textContent = k; if (k === L.weather) s.className = 'on'; s.onclick = () => { if (busy) return; weather = k; load(at); }; $('wx').appendChild(s); }
  const now = cover || (LIST[at].cover ? LIST[at].cover.mat : LIST[at].water ? 'water' : 'bare'); $('gr').innerHTML = ''; for (const k of ['bare', 'sand', 'snow', 'mud', 'water']) { const s = document.createElement('span'); s.textContent = k; if (k === now) s.className = 'on'; s.onclick = () => { cover = k; load(at); }; $('gr').appendChild(s); }
}
$('status').onclick = () => { if (tilt.src !== 'phone') tilt.ask(); };
$('go').onclick = async () => { sound.unlock(); await tilt.ask(); $('start').style.display = 'none'; ready(); };
addEventListener('keydown', (e) => { if (e.key === 'r' || e.key === 'R' || (e.key === 'Enter' && hud.cardOn)) retry(); });
addEventListener('resize', () => { if (!busy) load(at); });

// one physics step: the hand's tilt, written into the record exactly as the run is given it
function step(tx, tz) {
  if (!inRace) return;
  recordTick(run, rec, clampT(tx), clampT(tz));
  if (run.state === 'play' || run.state === 'won') { const i = tr.step(run.ball.p.x, run.ball.p.z, run.t); const c = compareSplits(); if (i >= 0 && c && c[i] != null) hud.split(tr.times[i] - c[i], i, course.marks.length); }
}
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (run && !busy && $('start').style.display === 'none') {
    let [tx, tz] = bot && run.state !== 'lost' && run.state !== 'won' ? bot.tilt(run.ball) : tilt.read();
    if (!inRace && !hud.cardOn && (Math.abs(tx) > START_TILT || Math.abs(tz) > START_TILT || bot)) begin();
    run.events.length = 0; acc += dt; while (acc >= STEP) { acc -= STEP; step(tx, tz); }
    if (inRace) stamp(run, rec, now);
    sound.frame(run, run.events, dt);
    if (run.state === 'play') hud.clock(run.t);
    if (run.state === 'won' && !endT) { endT = now; hud.clock(run.t); finish(); }
    if (run.state === 'lost' && !endT) { endT = now; hud.note('try ' + (tries + 1), 700); }
    if (run.state === 'lost' && now - endT > 650) ready();
    if (bot && run.state === 'won' && now - endT > 1500 && Q.has('loop')) retry();
  }
  if (run && view) { const g = ghostNow(); gv.show(!!g && !hud.cardOn); if (g) gv.set(ghostAt(g, inRace ? run.t : 0, gq)); view.sync(run); stage.frame(run.up); }
  if (!Q.has('manual')) requestAnimationFrame(frame);
}
await load(at);
// for tests and the Mac check: step and draw by hand (ms per frame given, so pace stays true)
window.D = { get run() { return run; }, get rec() { return rec; }, get key() { return key; }, get G() { return G; }, records, hud, load, retry, STEP, BOARDS: LIST,
  go: () => { $('start').style.display = 'none'; ready(); }, frames: (n, tx = 0, tz = 0, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { const t = last + ms; const r = tilt.read; tilt.read = () => [tx, tz]; frame(t); tilt.read = r; } }, ghosts: () => ghosts(L.id) };
if (Q.has('auto')) window.D.go();
requestAnimationFrame(frame);
