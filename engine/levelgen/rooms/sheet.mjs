// A plain drawing of a board (SVG, played measures), with an optional traced run. For the designers' sheets, not the game.
import { makeBoard } from '../../core/board.js';
const INK = ['#2f8f7f', '#d07a2a', '#7a5fb0', '#3f78c0'];
export function draw(level, opt = {}) {
  const B = makeBoard(level), W = B.W, H = B.H, k = opt.k || 5, P = 4, o = [];
  o.push(`<g transform="translate(${(P + W / 2) * k},${(P + H / 2 + (opt.title ? 5 : 0)) * k}) scale(${k})">`);
  o.push(`<rect x="${-W / 2 - 2}" y="${-H / 2 - 2}" width="${W + 4}" height="${H + 4}" fill="#8a6a45"/><rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" fill="#e9d9b8"/>`);
  for (const w of B.walls) { if (w.outer || w.soft) continue; const fat = Math.min(w.x1 - w.x0, w.z1 - w.z0) >= 2 * B.ball.r; o.push(`<rect x="${w.x0}" y="${w.z0}" width="${w.x1 - w.x0}" height="${w.z1 - w.z0}" fill="${fat ? '#b99a6a' : '#9c7b4f'}" stroke="#6b5233" stroke-width=".3"/>`); if (fat) o.push(`<text x="${(w.x0 + w.x1) / 2}" y="${(w.z0 + w.z1) / 2 + 1}" font-size="2.6" text-anchor="middle" fill="#5a4326">shelf</text>`); }
  for (const w of B.walls) if (w.soft) o.push(`<rect x="${w.x0}" y="${w.z0}" width="${w.x1 - w.x0}" height="${w.z1 - w.z0}" fill="#7a4a2a" rx="1.5"/>`);
  for (const h of B.holes) { const c = h.end ? '#b8860b' : h.portal !== undefined ? INK[h.portal % 4] : '#222';
    o.push(`<circle cx="${h.x}" cy="${h.z}" r="${h.r}" fill="#1a1612"/>`); if (h.end || h.portal !== undefined) o.push(`<circle cx="${h.x}" cy="${h.z}" r="${h.r + 1.3}" fill="none" stroke="${c}" stroke-width="${h.end ? 1 : .8}" ${h.end ? '' : 'stroke-dasharray="1.6 1"'}/>`);
    if (h.end && B.lidded) o.push(`<circle cx="${h.x}" cy="${h.z}" r="${h.r}" fill="#cfe3e6" opacity=".85"/><text x="${h.x}" y="${h.z + 1}" font-size="2.6" text-anchor="middle">lid</text>`);
    if (h.portal !== undefined) o.push(`<text x="${h.x}" y="${h.z + 1.1}" font-size="3.2" text-anchor="middle" fill="#fff" font-weight="bold">${'ABCD'[h.portal]}${h.turn ? (h.turn > 0 ? '↻' : '↺') : ''}</text>`); }
  if (opt.trace) { let d = ''; opt.trace.forEach(([x, z, y], i) => { d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + z.toFixed(1); }); o.push(`<path d="${d}" fill="none" stroke="#c0392b" stroke-width=".5" opacity=".8"/>`);
    for (let i = 0; i < opt.trace.length; i += 3) { const [x, z, y] = opt.trace[i]; if (y > B.ball.r + 1.5) o.push(`<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="${(0.5 + y / 14).toFixed(2)}" fill="#c0392b" opacity=".35"/>`); } }
  for (const [x, z, t] of opt.notes || []) o.push(`<text x="${x}" y="${z}" font-size="2.8" text-anchor="middle" fill="#333">${t}</text>`);
  o.push(`<circle cx="${B.start.x}" cy="${B.start.z}" r="${B.ball.r}" fill="#c98a3a" stroke="#6b4a1c" stroke-width=".4"/>`);
  o.push('</g>'); if (opt.title) o.push(`<text x="${(P + W / 2) * k}" y="${4.5 * k}" font-size="${3.4 * k}" text-anchor="middle" font-family="Helvetica" fill="#222">${opt.title}</text>`);
  return { svg: o.join(''), w: (W + 2 * P) * k, h: (H + 2 * P + (opt.title ? 5 : 0)) * k };
}
export function sheet(items, cols = 5) { const rows = Math.ceil(items.length / cols), cw = items[0].w, ch = items[0].h; let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw * cols}" height="${ch * rows}" font-family="Helvetica"><rect width="100%" height="100%" fill="#fff"/>`;
  items.forEach((it, i) => { s += `<g transform="translate(${(i % cols) * cw},${Math.floor(i / cols) * ch})">${it.svg}</g>`; }); return s + '</svg>'; }
