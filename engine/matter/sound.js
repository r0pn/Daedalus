// Sound, made live (no files). It hears only what the rules report: the run's contacts (hit, land, rim, fell) with
// their speed, the ball's rolling speed, and the material under the ball. Nothing here guesses from names or levels.
// Calm rules (robert, Dec 20): nothing below 150 Hz, one soft roll voice, sounds at least 70 ms apart, volume 0.5.
//   per floor material: [roll tint, bed band Hz, bed Q, bed gain]  (the bed is the ground's own colour on top of the roll)
const GROUND = { ice: [1.7, 2600, 1.4, 0.05] /* a thin high hiss, like a skate */, birch: [1, 900, 0.8, 0], maple: [1.15, 1100, 0.8, 0], oak: [0.9, 800, 0.9, 0.02], sand: [1.4, 2200, 0.7, 0.06], snow: [1.2, 950, 0.8, 0.07], mud: [0.75, 320, 1.6, 0.09] };

export function makeSound() {
  const S = { on: false, vol: 1 /* the settings screen's volume, 0..1, on top of the calm 0.5 */ }; let c, master, noise, rollG, rollF, rumbleG, bedG, bedF, starts = 0, budget = 0, onRim = 0; const last = {};
  // must be called from a tap
  S.unlock = () => {
    if (c) { if (c.state !== 'running') c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; c = new AC();
    master = c.createGain(); master.gain.value = 0.5 * S.vol;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 150;
    master.connect(hp); hp.connect(lp); lp.connect(c.destination);
    const n = c.sampleRate * 2; noise = c.createBuffer(1, n, c.sampleRate); const d = noise.getChannelData(0); let b = 0;
    for (let i = 0; i < n; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * 0.15; }
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true;
    const band = (f, q) => { const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(master); return [fl, g]; };
    [rollF, rollG] = band(500, 0.8);          // the ball on the board: a soft hollow hiss that rises with speed
    [, rumbleG] = band(230, 2.2);             // the board answering the weight
    [bedF, bedG] = band(900, 0.8);            // the colour of the ground under the ball
    src.start(); S.on = true;
  };
  S.setVolume = (v) => { S.vol = Math.max(0, Math.min(1, v)); if (master) master.gain.setTargetAtTime(0.5 * S.vol, c.currentTime, 0.05); };
  S.pause = (p) => { if (c) p ? c.suspend() : c.resume(); };
  const ok = (name, gap) => { const now = performance.now(); if (now - (last[name] || 0) < gap * 1000 || starts > 25) return false; last[name] = now; starts++; return true; };
  const tone = (f, a, dur, when = 0, type = 'sine') => { const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02); };
  const click = (f, q, a, dur, when = 0) => { const t = c.currentTime + when, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(bp); bp.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); };
  // bronze on wood: a short hollow body note and a bright tick, as loud as the hit was hard
  const knock = (k) => { if (!ok('knock', 0.07)) return; k = Math.min(1, k); const f = 300 + 60 * Math.random(); tone(f, 0.35 * k, 0.09); tone(f * 2.13, 0.12 * k, 0.05, 0, 'triangle'); click(2200, 1.2, 0.5 * k, 0.025); };

  // once a frame, after the rules have stepped. events: what advance() returned.
  S.frame = (run, events, dt) => {
    budget += dt; if (budget > 1) { budget = 0; starts = 0; }
    if (!S.on) return; const t = c.currentTime, b = run.ball, playing = run.state === 'play';
    const sp = Math.hypot(b.v.x, b.v.z), k = playing && b.contact ? Math.min(1, sp / 260) : 0, G = GROUND[run.board.floorName] || GROUND.birch;
    rollG.gain.setTargetAtTime(0.11 * Math.pow(k, 0.8), t, 0.04); rollF.frequency.setTargetAtTime((380 + 900 * k) * G[0], t, 0.05);
    rumbleG.gain.setTargetAtTime(0.26 * Math.pow(k, 1.2), t, 0.06);
    bedF.frequency.setTargetAtTime(G[1] * (0.8 + 0.4 * k), t, 0.08); bedF.Q.setTargetAtTime(G[2], t, 0.08); bedG.gain.setTargetAtTime(G[3] * Math.pow(k, 0.9), t, 0.06);
    let rim = false;
    for (const e of events) {
      if (e.kind === 'hit' && e.soft) { if (ok('bag', 0.1)) { const k = Math.min(1, e.speed / 260); tone(95, 0.4 * k, 0.2); tone(142, 0.18 * k, 0.12); click(320, 0.7, 0.3 * k, 0.09); } } // leather on stuffing: a soft low thud, no ring
      else if (e.kind === 'hit' && e.speed > 25) knock(e.speed / 500);
      else if (e.kind === 'land') knock(Math.min(1, e.speed / 600) * 0.6);
      else if (e.kind === 'rim') rim = true;
      else if (e.kind === 'crack') { if (ok('crack', 0.05)) { click(3400, 2.5, 0.5, 0.03); click(5200, 3, 0.3, 0.05, 0.03); tone(1900, 0.08, 0.06, 0, 'triangle'); } } // thin ice ticks and sings when it takes the weight
      else if (e.kind === 'break') { click(1500, 0.8, 0.6, 0.12); click(4200, 2, 0.4, 0.09, 0.02); tone(240, 0.22, 0.18); } // and gives with a crunch
      else if (e.kind === 'fell') { if (e.hole.end) { tone(196, 0.4, 0.4); tone(392, 0.12, 0.3); click(900, 1.2, 0.3, 0.06); tone(262, 0.3, 0.5, 0.18); click(1100, 1.2, 0.22, 0.05, 0.18); } // the finish: a deep wooden clunk, two beats
        else if (ok('drop', 0.3)) { tone(210, 0.3, 0.25); click(800, 1.5, 0.35, 0.08); } }
    }
    if (rim && !onRim && ok('rim', 0.12)) { click(1400, 2, 0.25, 0.03); tone(520, 0.08, 0.05); } // the ball tipping over a rim
    onRim = rim ? 6 : Math.max(0, onRim - 1);
  };
  return S;
}
