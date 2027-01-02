// Sound, made live (no files). It hears only what the rules report: the run's contacts (hit, land, rim, fell) with
// their speed, the ball's rolling speed, and the material under the ball. Nothing here guesses from names or levels.
// Calm rules (robert, Dec 20): nothing below 150 Hz, one soft roll voice, sounds at least 70 ms apart, volume 0.5.
//   per floor material: [roll tint, bed band Hz, bed Q, bed gain]  (the bed is the ground's own colour on top of the roll)
const GROUND = { ice: [1.7, 2600, 1.4, 0.05] /* a thin high hiss, like a skate */, birch: [1, 900, 0.8, 0], maple: [1.15, 1100, 0.8, 0], oak: [0.9, 800, 0.9, 0.02], sand: [1.4, 2200, 0.7, 0.06], snow: [1.2, 950, 0.8, 0.07], mud: [0.75, 320, 1.6, 0.09] };

import { WEATHER } from './weather.js';
export function makeSound() {
  const S = { on: false, vol: 1 /* the settings screen's volume, 0..1, on top of the calm 0.5 */ }; let c, master, noise, rollG, rollF, rumbleG, bedG, bedF, rainG, rainF, sandG, sandF, starts = 0, budget = 0, onRim = 0; const last = {};
  // must be called from a tap
  S.unlock = () => {
    if (c) { if (c.state !== 'running') c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; c = new AC();
    master = c.createGain(); master.gain.value = 0.5 * S.vol;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 150;
    master.connect(hp); hp.connect(lp); lp.connect(c.destination); { const tap = (node) => { const a2 = c.createAnalyser(); a2.fftSize = 1024; node.connect(a2); const b2 = new Float32Array(1024); return () => { a2.getFloatTimeDomainData(b2); let m = 0; for (const v of b2) if (Math.abs(v) > m) m = Math.abs(v); return m; }; }, tM = tap(master), tH = tap(hp); S.stages = () => ({ master: tM(), hp: tH() }); S.diag = async () => { /* for the Mac: where does the sound stop? three plain test sounds straight into the master, each read 0.25 s later */
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = { t0: c.currentTime, base: c.baseLatency, rollGain: rollG.gain.value };
      { const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.3; o.frequency.value = 440; o.connect(g); g.connect(master); o.start(); await wait(250); out.plainGain = tM(); o.stop(); }
      { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.003); g.gain.exponentialRampToValueAtTime(0.05, t + 1); o.frequency.value = 440; o.connect(g); g.connect(master); o.start(t); await wait(250); out.rampGain = tM(); out.rampValue = g.gain.value; o.stop(); }
      { const s2 = c.createBufferSource(), g = c.createGain(); s2.buffer = noise; g.gain.value = 0.3; s2.connect(g); g.connect(master); s2.start(); await wait(250); out.noise = tM(); s2.stop(); }
      { const o = c.createOscillator(), g = c.createGain(), a3 = c.createAnalyser(); g.gain.value = 0.3; o.connect(g); g.connect(a3); o.start(); await wait(250); const b3 = new Float32Array(1024); a3.getFloatTimeDomainData(b3); out.noMaster = Math.max(...b3); o.stop(); }
      out.t1 = c.currentTime; out.masterGain = master.gain.value; return out; }; const an = c.createAnalyser(); an.fftSize = 1024; lp.connect(an); const buf = new Float32Array(1024); S.probe = () => { an.getFloatTimeDomainData(buf); let pk = 0, bad = 0; for (const v of buf) { if (v !== v) bad++; else if (Math.abs(v) > pk) pk = Math.abs(v); } return { state: c.state, on: S.on, vol: S.vol, master: master.gain.value, peak: pk, nan: bad, rate: c.sampleRate, out: c.destination.channelCount }; }; } /* a meter on the last node before the speaker, for the Mac check (1807 read silence at the output while the notes were started) */
    const n = c.sampleRate * 2; noise = c.createBuffer(1, n, c.sampleRate); const d = noise.getChannelData(0); let b = 0;
    for (let i = 0; i < n; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; }
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true;
    const band = (f, q) => { const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(master); return [fl, g]; };
    [rollF, rollG] = band(500, 0.8);          // the ball on the board: a soft hollow hiss that rises with speed
    [, rumbleG] = band(230, 2.2);             // the board answering the weight
    [bedF, bedG] = band(900, 0.8);            // the colour of the ground under the ball
    [rainF, rainG] = band(5200, 0.5);
    [sandF, sandG] = band(3600, 0.6);         // sand sliding over the board: a dry hiss, lower and fuller while it pours into a hole         // rain on the board: a light hiss, only while it rains
    src.start(); S.on = true;
  };
  // the fall's own sounds (view/cutView.js names them): the ball rumbling down the chute inside the box, landing in the tray, one knock from inside
  S.cut = (name, k = 1) => { if (!S.on || !c) return; if (name === 'chute') { click(170, 0.9, 0.3 * k, 0.55); click(110, 0.7, 0.22 * k, 0.7, 0.12); tone(70, 0.12 * k, 0.5, 0.05); } else if (name === 'tray') { tone(150, 0.34 * k, 0.13); click(820, 1.4, 0.22 * k, 0.05); tone(96, 0.16 * k, 0.2, 0.01); } else if (name === 'thunder') { click(85, 0.5, 0.5 * k, 2.4); click(55, 0.4, 0.45 * k, 3.2, 0.15); click(160, 0.6, 0.22 * k, 0.9, 0.05); tone(48, 0.2 * k, 1.6, 0.1); } /* far thunder: a low roll that takes its time */ else if (name === 'knock') { tone(120, 0.5 * k + 0.1, 0.09); click(400, 2, 0.12, 0.03); } };
  S.setVolume = (v) => { S.vol = Math.max(0, Math.min(1, v)); if (master) master.gain.setTargetAtTime(0.5 * S.vol, c.currentTime, 0.05); };
  S.pause = (p) => { if (c) p ? c.suspend() : c.resume(); };
  const ok = (name, gap) => { const now = performance.now(); if (now - (last[name] || 0) < gap * 1000 || starts > 25) return false; last[name] = now; starts++; return true; };
  const tone = (f, a, dur, when = 0, type = 'sine') => { const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02); };
  const click = (f, q, a, dur, when = 0) => { const t = c.currentTime + when, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(bp); bp.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); };
  // bronze on wood: a short hollow body note and a bright tick, as loud as the hit was hard
  // bronze ringing: a struck bell's uneven partials, each dying at its own pace (studio, Dec 30: 'a short wooden thunk with a bronze ring', 'a soft two-note bronze chime')
  const bell = (f, a, dur, when = 0) => { tone(f, a, dur, when); tone(f * 2.76, a * 0.42, dur * 0.6, when); tone(f * 5.4, a * 0.16, dur * 0.32, when); };
  S.crack = 0; /* whole cracks in the ball, 0 to 3: it rings lower, shorter and with a buzz */
  S.cracked = (q) => { if (!S.on) return; const big = q >= 3; click(2600, 2, big ? 0.7 : 0.4, 0.04); click(4300, 3, big ? 0.5 : 0.25, 0.07, 0.02); tone(big ? 130 : 310, big ? 0.5 : 0.22, big ? 0.35 : 0.12, 0, 'triangle'); if (big) { tone(97, 0.4, 0.5, 0.05); click(900, 0.8, 0.5, 0.2, 0.04); } };
  const knock = (k) => { if (!ok('knock', 0.07)) return; k = Math.min(1, k); const dull = Math.min(3, S.crack || 0), f = (250 + 190 * Math.sqrt(k) + 25 * Math.random()) * (1 - 0.13 * dull); if (dull) tone(f * 1.06, 0.13 * k * dull, 0.06, 0, 'triangle'); /* a harder hit rings higher as well as louder */ tone(f, 0.08 + 0.5 * Math.pow(k, 0.7), 0.07 + 0.05 * k); /* loudness keeps rising to the hardest hits (it flattened above 90 mm/s) */ tone(f * 2.13, 0.14 * k * (1 - 0.3 * dull), 0.05, 0, 'triangle'); click(1700 + 1500 * k, 1.2, 0.55 * k, 0.025); };

  // once a frame, after the rules have stepped. events: what advance() returned.
  S.frame = (run, events, dt) => {
    budget += dt; if (budget > 1) { budget = 0; starts = 0; }
    if (!S.on) return; const t = c.currentTime, b = run.ball, playing = run.state === 'play';
    const sp = Math.hypot(b.v.x, b.v.z), k = playing && b.contact ? Math.min(1, sp / 260) : 0, G = GROUND[run.board.floorName] || GROUND.birch;
    rollG.gain.setTargetAtTime(0.11 * Math.pow(k, 0.8), t, 0.04); rollF.frequency.setTargetAtTime((380 + 900 * k) * G[0], t, 0.05);
    rumbleG.gain.setTargetAtTime(0.26 * Math.pow(k, 1.2), t, 0.06);
    bedF.frequency.setTargetAtTime(G[1] * (0.8 + 0.4 * k), t, 0.08); bedF.Q.setTargetAtTime(G[2], t, 0.08); bedG.gain.setTargetAtTime(G[3] * Math.pow(k, 0.9), t, 0.06);
    { const wx = WEATHER[run.board.level.weather], A = run.board.water, wet = wx && wx.rain ? (A && A.rainK !== undefined ? Math.min(1, A.rainK * 10) : 1) : 0; /* the hiss comes in with the first drops, a few seconds into the board */ rainG.gain.setTargetAtTime(wet * 0.1 * (1 - 0.5 * k) * (0.8 + 0.2 * Math.sin(t * 0.7) * Math.sin(t * 1.9)), t, 0.3); /* Mac on 0013: at .3 the hiss buried the roll and the soft knocks. 10 dB down, and it steps back further while the ball rolls */ } /* it comes and goes a little, like rain does */
    { const L = run.board.loose, fv = L && L.flowK ? Math.min(1, L.flowV / 300000) : 0, pv = L && L.flowK ? Math.min(1, L.pourV / 200) : 0; sandG.gain.setTargetAtTime(0.085 * Math.pow(fv, 0.7) + 0.09 * Math.pow(pv, 0.6), t, 0.08); sandF.frequency.setTargetAtTime(3600 - 1500 * pv, t, 0.1); } /* studio Jan 1: every rule answers back. Moving sand is heard as long as it moves */
    let rim = false;
    for (const e of events) {
      if (e.kind === 'holeFull') { if (ok('plug', 0.2)) { tone(74, 0.34, 0.28); click(620, 0.8, 0.32, 0.16); click(2600, 0.7, 0.12, 0.3, 0.05); } continue; } // the hole is full: a soft packed thump and the last grains settling
      if (e.kind === 'holeOpen') { if (ok('plug', 0.2)) { click(420, 0.8, 0.26, 0.22); tone(92, 0.16, 0.3, 0.03); click(3000, 0.6, 0.14, 0.4, 0.06); } continue; } // dug out: the sand left on it drops away into the hollow
      if (e.kind === 'lurch') { if (ok('lurch', 0.15)) { click(280, 1.6, 0.55, 0.07); tone(150, 0.3, 0.09); tone(96, 0.22, 0.16, 0.03); click(1500, 0.8, 0.2, 0.14, 0.04); } continue; } // the mud lets go: a wet pop, then the slap of what it threw
      if (e.kind === 'hit' && e.soft) { if (ok('bag', 0.1)) { const k = Math.min(1, e.speed / 260); tone(95, 0.4 * k, 0.2); tone(142, 0.18 * k, 0.12); click(320, 0.7, 0.3 * k, 0.09); } } // leather on stuffing: a soft low thud, no ring
      else if (e.kind === 'hit' && e.speed > 25) knock(e.speed / 500);
      else if (e.kind === 'land') knock(Math.min(1, e.speed / 600) * 0.6);
      else if (e.kind === 'rim') rim = true;
      else if (e.kind === 'drop') { if (ok('drop', 0.1)) { click(170, 0.9, 0.22, 0.3); tone(62, 0.16, 0.35, 0.04); } } // a portal: the ball rumbling away down the hidden tube
      else if (e.kind === 'rush') { if (ok('rush', 0.1)) { const k = Math.min(1, e.speed / 800); click(260, 0.7, 0.18 + 0.2 * k, 0.12); tone(90 + 60 * k, 0.12 + 0.12 * k, 0.12); } } // coming up the angled bore
      else if (e.kind === 'launch') { if (ok('launch', 0.1)) { const k = Math.min(1, e.speed / 800); click(1100, 1.1, 0.3 * k, 0.05); tone(210 + 120 * k, 0.12 * k, 0.09); } } // out of the mouth: a hollow pop, higher the harder the throw
      else if (e.kind === 'clash') knock(e.speed / 400);
      else if (e.kind === 'crack') { if (ok('crack', 0.05)) { click(3400, 2.5, 0.5, 0.03); click(5200, 3, 0.3, 0.05, 0.03); tone(1900, 0.08, 0.06, 0, 'triangle'); } } // thin ice ticks and sings when it takes the weight
      else if (e.kind === 'break') { click(1500, 0.8, 0.6, 0.12); click(4200, 2, 0.4, 0.09, 0.02); tone(240, 0.22, 0.18); } // and gives with a crunch
      else if (e.kind === 'fell') { if (e.hole.end) { tone(165, 0.42, 0.3); click(700, 1.2, 0.34, 0.07); { const C = [[392, 587], [440, 659], [392, 523], [349, 523], [440, 587], [330, 494], [392, 659], [294, 440]] /* a family of two-note bronze chimes (fifths, fourths, a sixth), all in one calm mode */, last = S._chime; let k = Math.floor(Math.random() * C.length); if (k === last) k = (k + 1 + Math.floor(Math.random() * (C.length - 1))) % C.length; S._chime = k; const [a, b2] = C[k], sw = Math.random() < 0.3, gap = 0.2 + 0.12 * Math.random(); bell(sw ? b2 : a, 0.2, 1.3, 0.1); bell(sw ? a : b2, 0.17, 1.7, 0.1 + gap + 0.06); } } /* robert Dec 30: 'the ding of completion should vary otherwise you hear the same song again every 20 seconds': never the same chime twice running, sometimes falling instead of rising, the second note never quite on the same beat */ // the finish: a deep wooden thunk, then a soft bronze chime of two notes (a fifth)
        else if (ok('drop', 0.3)) { tone(215, 0.32, 0.2); click(850, 1.5, 0.36, 0.07); bell(830, 0.09, 0.45, 0.03); } } // a lost ball: a shorter thunk with a thin bronze ring
    }
    if (rim && !onRim && ok('rim', 0.12)) { click(1400, 2, 0.25, 0.03); tone(520, 0.08, 0.05); } // the ball tipping over a rim
    onRim = rim ? 6 : Math.max(0, onRim - 1);
  };
  return S;
}
