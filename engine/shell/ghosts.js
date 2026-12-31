// Your own best run as a ghost (robert Dec 30: "yes to race your own ghost"). While you play, the ball's path is written
// down 30 times a second of game time; a finish that beats your best keeps that path on this phone, one per board.
// Racing it later plays the path back by the clock, so the ghost is exactly the run you made, whatever the board's wear,
// the ball's dents or a rule tweak since (a tilt replay could drift from them). Packing: race/codec.js style varints.
const NS = 'daedalus-ghost-1:', HZ = 30;
const zz = (n) => (n >= 0 ? n * 2 : -n * 2 - 1), unzz = (u) => (u & 1 ? -(u + 1) / 2 : u / 2);
function pack(a) { const out = [], prev = [0, 0, 0]; for (let i = 0; i < a.length; i++) { const k = i % 3; let u = zz(a[i] - prev[k]); prev[k] = a[i]; while (u >= 128) { out.push((u & 127) | 128); u = Math.floor(u / 128); } out.push(u); }
  let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode.apply(null, out.slice(i, i + 8192)); return btoa(s); }
function unpack(str) { const s = atob(str), a = [], prev = [0, 0, 0]; let u = 0, mul = 1;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u += (c & 127) * mul; if (c & 128) { mul *= 128; continue; } const k = a.length % 3; prev[k] += unzz(u); a.push(prev[k]); u = 0; mul = 1; } return a; }

export function makeGhosts(store = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  let rec = [], next = 0; const cache = new Map();
  const G = {
    // a new try: start writing again
    begin() { rec = []; next = 0; },
    // called every frame of play with the run's clock and the ball (positions kept in hundredths of a mm)
    note(t, p) { while (t >= next) { rec.push(Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100)); next += 1 / HZ; } },
    // a finish: keep this path if it is the best time on this board
    finish(id, t, p) { G.note(t, p); const old = G.get(id); if (old && old.t <= t) return false; const g = { t: +t.toFixed(4), hz: HZ, p: pack(rec) };
      try { store && store.setItem(NS + id, JSON.stringify(g)); } catch (e) { /* storage full or private: race the old one */ return false; } cache.set(id, { t: g.t, hz: HZ, p: Float32Array.from(rec, (v) => v / 100) }); return true; },
    get(id) { if (cache.has(id)) return cache.get(id); let g = null; try { const s = store && store.getItem(NS + id); if (s) { const j = JSON.parse(s); g = { t: j.t, hz: j.hz || HZ, p: Float32Array.from(unpack(j.p), (v) => v / 100) }; } } catch (e) { g = null; } cache.set(id, g); return g; },
    // where your best run was at time t, eased between points (null once it has finished)
    at(id, t, out) { const g = G.get(id); if (!g) return null; const n = g.p.length / 3; if (n < 2 || t > g.t + 0.05) return null; const f = Math.max(0, t * g.hz), i = Math.min(n - 2, Math.floor(f)), k = Math.min(1, f - i), P = g.p, a = i * 3, b = a + 3;
      out[0] = P[a] + (P[b] - P[a]) * k; out[1] = P[a + 1] + (P[b + 1] - P[a + 1]) * k; out[2] = P[a + 2] + (P[b + 2] - P[a + 2]) * k; return out; },
    wipe() { cache.clear(); try { if (store) for (let i = store.length - 1; i >= 0; i--) { const k = store.key(i); if (k && k.startsWith(NS)) store.removeItem(k); } } catch (e) { /* nothing kept */ } },
  };
  return G;
}
