// Daedalus app shell: the bridge between the web build and the iPhone. Injected by tools/wrap.mjs before the game's own script.
// It never edits the game. It only stands in for what Safari gave the game, with the iPhone's own parts:
//   tilt   the game listens to 'deviceorientation'. Native CoreMotion calls window.__dTilt(beta, gamma) at 60 a second and we
//          hand the game the same event Safari would. The motion question never shows (CoreMotion needs none).
//   haptics  we read the run's own contact events (hit, land, rim, fell) as they happen and tap the Taptic Engine.
//   saves  every localStorage write is copied to a file in the app's own folder; if iOS ever clears the web storage, the
//          files are put back before the game starts (native injects window.__dSaves at document start).
//   sound  ambient audio session (respects the silent switch, mixes with the player's music); wakes audio after the app returns.
// In a plain browser (no window.Capacitor) everything here stays off, apart from the audio session hint.
(function () {
  'use strict';
  var CAP = window.Capacitor, NATIVE = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  var N = !NATIVE ? null : CAP.nativePromise ? function (m, o) { return CAP.nativePromise('DaedalusNative', m, o); } // works even before the plugin's JS header exists
        : CAP.registerPlugin ? (function (p) { return function (m, o) { return p[m](o); }; })(CAP.registerPlugin('DaedalusNative')) : null;
  var S = window.__dApp = { native: NATIVE, haptics: true, roll: false, sent: [], version: '/*APPVER*/' };
  var call = function (m, o) { if (m === 'tiltStart') S.tilting = true; if (m === 'tiltStop' && !document.hidden) S.tilting = false; if (!N) return; try { var p = N(m, o || {}); if (p && p.catch) p.catch(function () {}); } catch (e) {} };
  try { var cfg = JSON.parse(localStorage.getItem('daedalus-app') || '{}'); if (cfg.haptics === false) S.haptics = false; if (cfg.roll === true) S.roll = true; } catch (e) {}

  // ---- sound: ambient session (Safari 16.4+ Audio Session API), and wake audio contexts after the app comes back
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
  var ctxs = [];
  ['AudioContext', 'webkitAudioContext'].forEach(function (k) {
    var AC = window[k]; if (!AC || AC.__d) return;
    var W = function (o) { var c = o === undefined ? new AC() : new AC(o); ctxs.push(c); return c; };
    W.prototype = AC.prototype; W.__d = 1; window[k] = W;
  });
  var wake = function () { ctxs.forEach(function (c) { if (c.state !== 'running' && c.state !== 'closed') { try { c.resume(); } catch (e) {} } }); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
  addEventListener('pointerdown', wake, true);

  if (!NATIVE) return;

  // ---- saves: put back what iOS cleared, then mirror every write
  var saved = window.__dSaves || {};
  try { for (var k in saved) if (localStorage.getItem(k) === null) localStorage.setItem(k, saved[k]); } catch (e) {}
  var P = Storage.prototype, set0 = P.setItem, rem0 = P.removeItem, clr0 = P.clear, dirty = {}, timer = 0;
  var flush = function () { timer = 0; var d = dirty; dirty = {}; for (var k in d) { if (d[k] === null) call('saveRemove', { key: k }); else call('saveSet', { key: k, value: d[k] }); } };
  var mark = function (k, v) { dirty[k] = v; if (!timer) timer = setTimeout(flush, 250); };
  P.setItem = function (k, v) { set0.call(this, k, v); if (this === localStorage) mark(String(k), String(v)); };
  P.removeItem = function (k) { rem0.call(this, k); if (this === localStorage) mark(String(k), null); };
  P.clear = function () { if (this === localStorage) { for (var i = 0; i < this.length; i++) mark(this.key(i), null); } clr0.call(this); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (timer) clearTimeout(timer); flush(); } });
  addEventListener('pagehide', function () { if (timer) clearTimeout(timer); flush(); });

  // ---- tilt: the native motion feed becomes Safari's own event; the permission question answers itself
  var DOE = window.DeviceOrientationEvent;
  if (DOE) { try { DOE.requestPermission = function () { call('tiltStart'); return Promise.resolve('granted'); }; } catch (e) {} }
  addEventListener('deviceorientation', function (e) { if (e.isTrusted) e.stopImmediatePropagation(); }, true); // only our feed counts
  var mk = DOE ? function (b, g) { return new DOE('deviceorientation', { alpha: 0, beta: b, gamma: g, absolute: false }); }
               : function (b, g) { var e = new Event('deviceorientation'); e.alpha = 0; e.beta = b; e.gamma = g; return e; };
  window.__dTilt = function (b, g) { dispatchEvent(mk(b, g)); };

  // ---- haptics: the run's contact events, as they are pushed (no frame of delay). Calm, like the sound: 70 ms apart at most.
  var last = 0, seen = null, roll = 0;
  var tap = function (kind, k) { var t = performance.now(); if (kind !== 'win' && kind !== 'drop' && t - last < 70) return; last = t; S.sent.push(kind); if (S.sent.length > 50) S.sent.shift(); call('haptic', { kind: kind, k: Math.max(0, Math.min(1, k)) }); };
  var hear = function (e) {
    if (!S.haptics || !e) return;
    if (e.kind === 'hit' && e.speed > 40) tap('knock', e.speed / 500);
    else if (e.kind === 'land' && e.speed > 120) tap('knock', Math.min(1, e.speed / 600) * 0.6);
    else if (e.kind === 'rim' && e.speed > 15) tap('rim', Math.min(1, e.speed / 200));
    else if (e.kind === 'fell') tap(e.hole && e.hole.end ? 'win' : 'drop', 1);
  };
  var hook = function (run) {
    var a = run && run.events; if (!a || a.__d) return; a.__d = 1;
    a.push = function () { for (var i = 0; i < arguments.length; i++) hear(arguments[i]); return Array.prototype.push.apply(this, arguments); };
  };
  var watch = function () {
    var D = window.D, run = D && D.run;
    if (run && run !== seen) { seen = run; hook(run); }
    if (S.roll && run) { // optional rolling texture: continuous haptic that follows speed (off by default)
      var b = run.ball, sp = b && b.contact && !b.hole && run.state === 'play' ? Math.hypot(b.v.x, b.v.z) : 0, k = Math.min(1, sp / 260);
      if (Math.abs(k - roll) > 0.04 || (k === 0 && roll !== 0)) { roll = k; call('roll', { k: k * 0.5, mat: run.board && run.board.floorName || 'birch' }); }
    } else if (roll) { roll = 0; call('roll', { k: 0 }); }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { call('tiltStop'); if (roll) { roll = 0; call('roll', { k: 0 }); } } else if (S.tilting) call('tiltStart'); });

  // ---- show the app version next to the build name, for screenshots
  addEventListener('DOMContentLoaded', function () { var el = document.getElementById('build'); if (el) el.textContent += ' · app ' + S.version; });
})();
