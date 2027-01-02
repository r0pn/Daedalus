// The plan of a board, drawn flat and edited with a finger or a mouse. Measures are the board as every screen shows it:
// 65 x 104 mm, x right, z down the screen, the centre at 0 (core/board.js SHAPE). The level keeps z stretched by 1 / zs (levels/check.js).
import { BOX, SHAPE } from '../core/board.js';
export const W = BOX.w, H = BOX.w * SHAPE, ZS = H / BOX.h, X = W / 2, Z = H / 2, BAR = 3; // BAR: a drawn wall's thickness, mm
const r1 = (v) => Math.round(v * 2) / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const holeR = (set) => +(1.06 * set.ball).toFixed(2); // a hole a little wider than the ball, as the generator cuts them

// ---- plan <-> level
export function newPlan() { return { start: [0, -40], end: [0, 40], end2: null, holes: [], walls: [], pegs: [], wax: [] }; }
export function toLevel(d) { const p = d.plan, s = d.set, hr = holeR(s), z = (v) => +(v / ZS).toFixed(2), L = { id: 'my-' + d.id, name: d.name || 'My board', floor: s.floor, weather: s.weather, guide: 'none', damage: s.damage || 'full', ball: { r: s.ball },
    start: [p.start[0], z(p.start[1])], end: [p.end[0], z(p.end[1]), hr], walls: p.walls.map((w) => [w[0], w[1], z(w[2]), z(w[3])]), holes: p.holes.map((h) => [h[0], z(h[1]), hr]) };
  if (p.end2) L.end2 = [p.end2[0], z(p.end2[1]), hr]; if (p.pegs.length) L.pegs = p.pegs.map((g) => [g[0], z(g[1]), g[2]]); if (p.wax.length) L.wax = p.wax.map((g) => [g[0], z(g[1]), g[2]]); if (s.par) L.par = s.par; if (s.sun !== undefined) L.sun = s.sun; return L; }
export function fromLevel(L) { const z = (v) => +(v * ZS).toFixed(2); return { start: [L.start[0], z(L.start[1])], end: [L.end[0], z(L.end[1])], end2: L.end2 ? [L.end2[0], z(L.end2[1])] : null, holes: (L.holes || []).map((h) => [h[0], z(h[1])]),
  walls: (L.walls || []).map((w) => [w[0], w[1], z(w[2]), z(w[3])]), pegs: (L.pegs || []).map((g) => [g[0], z(g[1]), g[2]]), wax: (L.wax || []).map((g) => [g[0], z(g[1]), g[2]]) }; }

// ---- drawing (the editor and the list's little pictures use the same one)
export function drawPlan(g, d, w, h, over = {}) {
  const p = d.plan, s = d.set, k = Math.min(w / (W + 6), h / (H + 6)), ox = w / 2, oz = h / 2, P = (x, z) => [ox + x * k, oz + z * k], hr = holeR(s);
  g.clearRect(0, 0, w, h); g.fillStyle = '#4a2f1a'; g.fillRect(ox - (X + 3) * k, oz - (Z + 3) * k, (W + 6) * k, (H + 6) * k); // the box rim
  const fl = { birch: '#e2c596', maple: '#ead3a6', oak: '#c99d64', ice: '#cfe3ea' }[s.floor] || '#e2c596'; g.fillStyle = fl; g.fillRect(ox - X * k, oz - Z * k, W * k, H * k);
  g.strokeStyle = 'rgba(120,80,40,.10)'; g.lineWidth = Math.max(1, k * 0.3); for (let x = -X + 2.6; x < X; x += 5.2) { g.beginPath(); g.moveTo(...P(x, -Z)); g.lineTo(...P(x + 1.2, Z)); g.stroke(); } // grain
  if (over.grid) { g.strokeStyle = 'rgba(70,40,15,.13)'; g.lineWidth = 1; for (let x = -30; x <= 30; x += 5) { g.beginPath(); g.moveTo(...P(x, -Z)); g.lineTo(...P(x, Z)); g.stroke(); } for (let z = -50; z <= 50; z += 5) { g.beginPath(); g.moveTo(...P(-X, z)); g.lineTo(...P(X, z)); g.stroke(); } }
  const disc = (x, z, r, f) => { g.beginPath(); g.arc(...P(x, z), Math.max(1, r * k), 0, 7); if (f) { g.fillStyle = f; g.fill(); } };
  for (const [x, z, r] of p.wax) { disc(x, z, r, 'rgba(255,252,240,.55)'); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = Math.max(1, k * 0.35); g.stroke(); }
  for (const [x, z] of p.holes) { disc(x, z, hr + 0.8, '#8c6a44'); disc(x, z, hr, '#140c06'); }
  const exit = (q, n) => { disc(q[0], q[1], hr + 2.2, '#e0b050'); disc(q[0], q[1], hr, '#140c06'); if (k > 3) { g.fillStyle = '#e0b050'; g.font = `600 ${Math.round(3.2 * k)}px -apple-system,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, ...P(q[0], q[1])); } };
  exit(p.end, p.end2 ? '1' : '★'); if (p.end2) exit(p.end2, '2');
  for (const [x0, x1, z0, z1] of p.walls) { const [a, b] = P(x0, z0); g.fillStyle = '#6e4526'; g.fillRect(a, b, (x1 - x0) * k, (z1 - z0) * k); g.fillStyle = 'rgba(255,220,170,.22)'; g.fillRect(a, b, (x1 - x0) * k, Math.max(1, 0.6 * k)); }
  for (const [x, z, r] of p.pegs) { disc(x, z, r, '#6e4526'); disc(x - r * 0.25, z - r * 0.25, r * 0.45, 'rgba(255,220,170,.25)'); }
  { const [x, z] = p.start, r = s.ball, gr = g.createRadialGradient(...P(x - r * 0.35, z - r * 0.35), 0, ...P(x, z), r * k); gr.addColorStop(0, '#ffe3a0'); gr.addColorStop(0.5, '#c8924a'); gr.addColorStop(1, '#5d3a14'); disc(x, z, r, gr); }
  for (const t of over.traces || []) { g.strokeStyle = t.kind === 'author' ? 'rgba(40,120,255,.95)' : t.kind === 'fell' ? 'rgba(220,40,30,.55)' : 'rgba(30,140,60,.5)'; g.lineWidth = t.kind === 'author' ? Math.max(2, k * 0.7) : Math.max(1, k * 0.35); g.beginPath(); t.pts.forEach((q, i) => (i ? g.lineTo : g.moveTo).call(g, ...P(q[0], q[1]))); g.stroke(); }
  for (const [i, n] of Object.entries(over.falls || {})) { const h = p.holes[i]; if (!h) continue; g.fillStyle = '#ff5a40'; g.font = `700 ${Math.round(Math.max(11, 3.4 * k))}px -apple-system,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, ...P(h[0], h[1])); }
  if (over.draft) { const [x0, x1, z0, z1] = over.draft, [a, b] = P(x0, z0); g.fillStyle = 'rgba(110,69,38,.6)'; g.fillRect(a, b, (x1 - x0) * k, (z1 - z0) * k); }
  return { k, ox, oz };
}

// ---- the editor on a canvas
export function makeEditor(canvas, onChange) {
  const g = canvas.getContext('2d'); let d = null, tool = 'hole', drag = null, undo = [], view = { k: 1, ox: 0, oz: 0 }, over = { grid: true };
  const E = { get tool() { return tool; }, set tool(t) { tool = t; }, over,
    open(design) { d = design; undo = []; over.traces = null; over.falls = null; E.draw(); },
    draw() { if (!d) return; const dpr = Math.min(3, devicePixelRatio || 1), r = canvas.getBoundingClientRect(); if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); view = drawPlan(g, d, r.width, r.height, over); },
    undo() { if (!undo.length) return; d.plan = undo.pop(); changed(); },
    get canUndo() { return undo.length > 0; } };
  const mm = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - view.ox) / view.k, (e.clientY - r.top - view.oz) / view.k]; };
  const keep = () => { undo.push(JSON.parse(JSON.stringify(d.plan))); if (undo.length > 60) undo.shift(); };
  const changed = () => { over.traces = null; over.falls = null; onChange(); E.draw(); };
  // what lies under the finger: [list name, index] (start / end / end2 have no index)
  function hit([x, z]) { const p = d.plan, hr = holeR(d.set), near = (q, r) => Math.hypot(q[0] - x, q[1] - z) < r + 2.5;
    if (near(p.start, d.set.ball)) return ['start']; if (near(p.end, hr)) return ['end']; if (p.end2 && near(p.end2, hr)) return ['end2'];
    for (const [n, r] of [['pegs'], ['wax'], ['holes', hr]]) for (let i = p[n].length - 1; i >= 0; i--) if (near(p[n][i], r || p[n][i][2])) return [n, i];
    for (let i = p.walls.length - 1; i >= 0; i--) { const w = p.walls[i]; if (x > w[0] - 1.5 && x < w[1] + 1.5 && z > w[2] - 1.5 && z < w[3] + 1.5) return ['walls', i]; } return null; }
  const inBox = (x, z, m = 0) => [clamp(r1(x), -X + m, X - m), clamp(r1(z), -Z + m, Z - m)];
  function wallFrom(a, b) { let [x0, z0] = a, [x1, z1] = b; const dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0); if (Math.max(dx, dz) < 3) return null;
    let w; if (Math.min(dx, dz) < 5) w = dx >= dz ? [Math.min(x0, x1), Math.max(x0, x1), z0 - BAR / 2, z0 + BAR / 2] : [x0 - BAR / 2, x0 + BAR / 2, Math.min(z0, z1), Math.max(z0, z1)]; // a stroke is a bar
    else w = [Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)]; // a box is a block
    w = [clamp(r1(w[0]), -X, X), clamp(r1(w[1]), -X, X), clamp(r1(w[2]), -Z, Z), clamp(r1(w[3]), -Z, Z)]; for (const i of [0, 1]) if (Math.abs(Math.abs(w[i]) - X) < 2.5) w[i] = Math.sign(w[i]) * X; for (const i of [2, 3]) if (Math.abs(Math.abs(w[i]) - Z) < 2.5) w[i] = Math.sign(w[i]) * Z; /* ends near the box side meet it */
    return w[1] - w[0] >= 1 && w[3] - w[2] >= 1 ? w : null; }
  canvas.addEventListener('pointerdown', (e) => { if (!d) return; e.preventDefault(); const q = mm(e); if (Math.abs(q[0]) > X + 1 || Math.abs(q[1]) > Z + 1) return; /* off the board: nothing (Mac check on 2329) */ canvas.setPointerCapture(e.pointerId); const h = hit(q);
    if (tool === 'erase') { if (h && h[1] !== undefined) { keep(); d.plan[h[0]].splice(h[1], 1); changed(); } else if (h && h[0] === 'end2') { keep(); d.plan.end2 = null; changed(); } return; }
    if (h) { keep(); const it = h[1] === undefined ? d.plan[h[0]] : d.plan[h[0]][h[1]]; drag = { move: h, from: q, orig: it.slice() }; return; }
    drag = { add: tool, from: q }; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const q = mm(e), p = d.plan;
    if (drag.move) { const [n, i] = drag.move, o = drag.orig, dx = q[0] - drag.from[0], dz = q[1] - drag.from[1]; let v;
      if (n === 'walls') { const ww = o[1] - o[0], wh = o[3] - o[2], x0 = clamp(r1(o[0] + dx), -X, X - ww), z0 = clamp(r1(o[2] + dz), -Z, Z - wh); v = [x0, x0 + ww, z0, z0 + wh]; } else v = [...inBox(o[0] + dx, o[1] + dz), ...o.slice(2)];
      if (i === undefined) p[n] = v; else p[n][i] = v; E.draw(); return; }
    if (drag.add === 'wall') { over.draft = wallFrom(inBox(...drag.from), inBox(...q)); E.draw(); } });
  const up = (e) => { if (!drag) return; const q = mm(e), p = d.plan, a = drag; drag = null; over.draft = null;
    if (a.move) { const o = a.orig, [n, i] = a.move, now = i === undefined ? p[n] : p[n][i]; if (now.every((v, j) => v === o[j])) undo.pop(); changed(); return; }
    const [x, z] = inBox(...q); keep();
    if (a.add === 'wall') { const w = wallFrom(inBox(...a.from), [x, z]); if (w) p.walls.push(w); else undo.pop(); }
    else if (a.add === 'hole') p.holes.push([x, z]); else if (a.add === 'peg') p.pegs.push([x, z, 2.5]); else if (a.add === 'wax') p.wax.push([x, z, +(Math.max(4, 1.15 * d.set.ball)).toFixed(1)]);
    else if (a.add === 'start') p.start = [x, z]; else if (a.add === 'end') p.end = [x, z]; else if (a.add === 'end2') p.end2 = [x, z]; else undo.pop();
    changed(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; over.draft = null; E.draw(); });
  addEventListener('resize', () => E.draw());
  return E;
}
