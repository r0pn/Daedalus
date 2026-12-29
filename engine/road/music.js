// Music made live (no files), built from the flow: a quiet pad alone at first; bass, pulse, arpeggio, hats and a high line come in
// as bends are driven clean, and fall away on a knock (robert Dec 29: 'cool amazing music building up as you polish curves
// perfectly'). 120 beats a minute, D minor: Dm, Bb, F, C. It hears only the flow number and the ride's events.
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CH = [{ root: 38, t: [62, 65, 69] }, { root: 34, t: [62, 65, 70] }, { root: 41, t: [60, 65, 69] }, { root: 36, t: [60, 64, 67] }];
const LEAD = [[81, 77], [82, 77], [81, 84], [79, 76]], CHIME = [74, 77, 79, 81, 84, 86, 89, 91], TH = { bass: 0.12, kick: 0.28, arp: 0.42, hat: 0.6, lead: 0.78 };
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

export function makeMusic(bpm = 120) { const STEPT = 15 / bpm;
  const M = { on: false, level: {} }; let c, master, cut, L = {}, noise, delay, next = 0, n = 0, flow = 0;
  // must be called from a tap
  M.unlock = () => { if (c) { if (c.state !== 'running') c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; c = new AC();
    master = c.createGain(); master.gain.value = 0.0001; cut = c.createBiquadFilter(); cut.type = 'lowpass'; cut.frequency.value = 9000; const comp = c.createDynamicsCompressor(); cut.connect(master); master.connect(comp); comp.connect(c.destination);
    delay = c.createDelay(1); delay.delayTime.value = STEPT * 3; const fb = c.createGain(); fb.gain.value = 0.32; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2400; delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(cut);
    for (const k of ['pad', 'bass', 'kick', 'arp', 'hat', 'lead', 'fx']) { L[k] = c.createGain(); L[k].gain.value = k === 'pad' || k === 'fx' ? 1 : 0; L[k].connect(cut); } L.arp.connect(delay); L.lead.connect(delay); L.fx.connect(delay);
    const len = c.sampleRate; noise = c.createBuffer(1, len, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    next = c.currentTime + 0.15; n = 0; M.on = true; };
  const note = (out, type, f, t, a, atk, dur, det = 0) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05); return o; };
  const hiss = (out, t, a, dur, f, type = 'highpass') => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); };
  function step(i, t) { const bar = (i >> 4) & 3, st = i & 15, C = CH[bar];
    if (st === 0) for (const m of C.t) { note(L.pad, 'triangle', hz(m - 12), t, 0.07, 0.5, STEPT * 18, -6); note(L.pad, 'sine', hz(m), t, 0.05, 0.7, STEPT * 18, 7); } // the pad: always there, soft
    if (st % 4 === 2 || st === 0 || st === 11) { const o = note(L.bass, 'sawtooth', hz(C.root), t, 0.2, 0.01, 0.22); o.frequency.setValueAtTime(hz(C.root), t); note(L.bass, 'sine', hz(C.root), t, 0.22, 0.01, 0.25); }
    if (st % 4 === 0) { const o = note(L.kick, 'sine', 130, t, 0.6, 0.004, 0.16); o.frequency.exponentialRampToValueAtTime(46, t + 0.12); }
    { const m = C.t[[0, 1, 2, 1][st & 3]] + (st & 4 ? 12 : 0) + (st === 14 ? 12 : 0); note(L.arp, 'triangle', hz(m), t, 0.085, 0.004, 0.13); note(L.arp, 'square', hz(m), t, 0.012, 0.004, 0.09); }
    if (st % 4 === 2) hiss(L.hat, t, 0.1, 0.05, 7500); else if (st % 2 === 1) hiss(L.hat, t, 0.035, 0.025, 9000);
    if (st === 0 || st === 10) { const m = LEAD[bar][st ? 1 : 0]; note(L.lead, 'sine', hz(m), t, 0.085, 0.03, 0.9); note(L.lead, 'triangle', hz(m), t, 0.035, 0.03, 0.7, 9); } }
  // once a frame. f: the flow 0..1; playing: the ride is on
  M.frame = (f, playing) => { if (!M.on) return; const t = c.currentTime; flow += (f - flow) * 0.08; master.gain.setTargetAtTime(playing ? 0.5 : 0.0001, t, playing ? 0.25 : 0.9);
    for (const k in TH) { const g = sm((flow - TH[k]) / 0.1) * (k === 'kick' ? 0.85 : 1); M.level[k] = g; L[k].gain.setTargetAtTime(g, t, 0.18); }
    if (next < t) { next = t + 0.05; } while (next < t + 0.22) { step(n++, next); next += STEPT; } };
  // a wall knock: a soft thud, and the music goes dull for a moment
  M.bang = (speed) => { if (!M.on) return; const t = c.currentTime, k = Math.min(1, speed / 350); hiss(L.fx, t, 0.25 + 0.4 * k, 0.16, 260, 'lowpass'); cut.frequency.cancelScheduledValues(t); cut.frequency.setValueAtTime(500 + 900 * (1 - k), t); cut.frequency.exponentialRampToValueAtTime(9000, t + 1.4); };
  // a clean bend: one bell note, a step higher with each bend in a row; a perfect one rings an octave above too
  M.clean = (combo, perfect) => { if (!M.on) return; const t = c.currentTime, m = CHIME[Math.min(CHIME.length - 1, combo - 1)]; note(L.fx, 'sine', hz(m), t, 0.12, 0.005, 0.7); if (perfect) { note(L.fx, 'sine', hz(m + 12), t + 0.07, 0.09, 0.005, 0.9); note(L.fx, 'triangle', hz(m + 19), t + 0.14, 0.03, 0.005, 0.6); } };
  // a boost: a quick rising sweep
  M.dash = (stage) => { if (!M.on) return; const t = c.currentTime, o = note(L.fx, 'sawtooth', 220, t, 0.07, 0.01, 0.5); o.frequency.exponentialRampToValueAtTime(stage > 1 ? 1760 : 880, t + 0.35); hiss(L.fx, t, 0.12, 0.4, 3000); };
  M.beep = (hi) => { if (!M.on) return; note(L.fx, 'square', hi ? 880 : 440, c.currentTime, 0.06, 0.005, hi ? 0.5 : 0.18); };
  M.state = () => (c ? c.state : 'none');
  return M;
}
