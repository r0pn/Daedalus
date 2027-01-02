// A descent board drawn flat, for the pyramid (from the discovery map's draw.js, map-0101-2223): wood, turbo strips, walls, holes, ways out.
// Blank wood for a board nobody has shown you yet.
const ZS = 104 / 141.3; // stored z to the board as shown
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function wood(g, x0, y0, w, h, seed, base, dark) { const R = rng(seed * 7919 + 11); g.fillStyle = base; g.fillRect(x0, y0, w, h);
  for (let i = 0; i < 50; i++) { const x = x0 + R() * w, a = 0.03 + R() * 0.07; g.strokeStyle = R() < 0.5 ? `rgba(${dark},${a})` : `rgba(255,250,235,${a})`; g.lineWidth = (0.3 + R()) * w / 120; g.beginPath(); g.moveTo(x, y0); let xx = x; for (let y = y0; y <= y0 + h; y += h / 12) { xx += (R() - 0.5) * w * 0.012; g.lineTo(xx, y); } g.stroke(); } }
// L: the level, or null for blank wood. A picture w by h at x0, y0
export function drawBoard(g, x0, y0, w, h, L, seed) {
  const s = w / 65, P = (x, z) => [x0 + (x + 32.5) * s, y0 + (z * ZS + 52) * (h / 104)]; g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  wood(g, x0, y0, w, h, seed + 1, L ? '#e4cfa6' : '#8b7355', '90,60,30');
  if (L) {
    for (const t of L.turbo || []) { const [ax, ay] = P(t[0], t[2]), [bx, by] = P(t[1], t[3]), a = t[4] * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), cx = (ax + bx) / 2, cy = (ay + by) / 2, along = Math.abs(dx) > 0.5 ? bx - ax : by - ay, hw = Math.min(Math.abs(dx) > 0.5 ? by - ay : bx - ax, 14 * s) * 0.36, n = Math.max(2, Math.round(along / (9 * s)));
      g.strokeStyle = 'rgba(90,50,24,.6)'; g.lineWidth = 1.1 * s; for (let k = 0; k < n; k++) { const o = ((k + 0.5) / n - 0.5) * along, px = cx + dx * o, py = cy + dy * o; g.beginPath(); g.moveTo(px - dx * hw - dy * hw, py - dy * hw + dx * hw); g.lineTo(px, py); g.lineTo(px - dx * hw + dy * hw, py - dy * hw - dx * hw); g.stroke(); } }
    for (const q of L.wax || []) { const [x, y] = P(q[0], q[1]); g.fillStyle = 'rgba(214,150,40,.5)'; g.beginPath(); g.arc(x, y, q[2] * s, 0, 7); g.fill(); }
    for (const q of L.walls || []) { const [ax, ay] = P(q[0], q[2]), [bx, by] = P(q[1], q[3]), ww = Math.max(1.6 * s, bx - ax), hh = Math.max(1.6 * s, by - ay); g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect(ax + 0.8 * s, ay + s, ww, hh); g.fillStyle = '#7a5434'; g.fillRect(ax, ay, ww, hh); g.fillStyle = 'rgba(255,230,190,.5)'; g.fillRect(ax, ay, ww, 0.4 * s); }
    for (const q of L.pegs || []) { const [x, y] = P(q[0], q[1]); g.fillStyle = '#6e4a2c'; g.beginPath(); g.arc(x, y, Math.max(1, q[2]) * s, 0, 7); g.fill(); }
    const hole = (q, out) => { const [x, y] = P(q[0], q[1]), r = Math.max(1.3, q[2]) * s; g.fillStyle = '#d8bf92'; g.beginPath(); g.arc(x, y, r + 0.6 * s, 0, 7); g.fill(); g.fillStyle = '#120a05'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (out) { g.strokeStyle = 'rgba(70,40,20,.9)'; g.lineWidth = 0.9 * s; g.setLineDash([2.6 * s, 1.6 * s]); g.beginPath(); g.arc(x, y, r + 2.4 * s, 0, 7); g.stroke(); g.setLineDash([]); } };
    for (const q of L.holes || []) hole(q); hole(L.end, true); if (L.end2) hole(L.end2, true); }
  g.strokeStyle = 'rgba(70,40,15,.7)'; g.lineWidth = 3 * s; g.strokeRect(x0, y0, w, h); g.restore(); }
// the front edge of a block: the time cut into the wood, or plain wood
export function drawEdge(g, x0, y0, w, h, text, seed) { g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); wood(g, x0, y0, w, h, seed + 5, text ? '#6b452a' : '#3c281a', '0,0,0');
  if (text) { g.font = `700 ${Math.round(h * 0.86)}px -apple-system, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(20,8,2,.9)'; g.fillText(text, x0 + w / 2, y0 + h * 0.5); g.fillStyle = '#ffdf9e'; g.fillText(text, x0 + w / 2, y0 + h * 0.56); } g.restore(); }
