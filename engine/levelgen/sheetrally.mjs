// Picture sheet of the run 4 draft tracks (flat rally draft): node levelgen/sheetrally.mjs -> out/run-4-sheet.svg
import fs from 'node:fs';
const dir = new URL('./out/', import.meta.url), C = 300, R = 330, cols = 8, pad = 24; let body = '';
for (let k = 1; k <= 23; k++) { const f = new URL(`run-4/track-${k}.json`, dir); if (!fs.existsSync(f)) continue; const T = JSON.parse(fs.readFileSync(f, 'utf8')), P = T.line, I = T.info;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const box = C - 2 * pad, h = R - 110, s = Math.min(box / (x1 - x0), h / (z1 - z0)), ox = ((k - 1) % cols) * C + pad, oy = Math.floor((k - 1) / cols) * R + 40;
  const q = (p) => `${(ox + (box - (x1 - x0) * s) / 2 + (p[0] - x0) * s).toFixed(1)},${(oy + (h - (z1 - z0) * s) / 2 + (p[1] - z0) * s).toFixed(1)}`, a = q(P[0]).split(','), b = q(P[P.length - 1]).split(',');
  body += `<text x="${ox}" y="${oy - 14}" font-size="17" font-weight="700">T${k}</text><polyline points="${P.map(q).join(' ')}" fill="none" stroke="#5a3a1c" stroke-width="3.2" stroke-linejoin="round"/><polyline points="${P.map(q).join(' ')}" fill="none" stroke="#e9d8b4" stroke-width="1.6" stroke-linejoin="round"/>`
    + `<circle cx="${a[0]}" cy="${a[1]}" r="4.5" fill="#c9853a"/><circle cx="${b[0]}" cy="${b[1]}" r="4.5" fill="#1b1410"/>`
    + `<text x="${ox}" y="${oy + h + 22}" font-size="12.5">${(I.length / 1000).toFixed(0)} m · ${I.bends} bends · bot ${I.author.toFixed(1)} s</text><text x="${ox}" y="${oy + h + 39}" font-size="12.5">gold ${I.medals.gold} · silver ${I.medals.silver} · bronze ${I.medals.bronze}</text>`; }
const W = cols * C, H = 3 * R + 50;
fs.writeFileSync(new URL('run-4-sheet.svg', dir), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica, Arial, sans-serif" fill="#2a1d12"><rect width="${W}" height="${H}" fill="#f6efe0"/>${body}<text x="${W - 24}" y="${H - 18}" font-size="15" text-anchor="end">Run 4 DRAFT: flat curved tracks from above, each scaled to fit its cell. Orange = start, black = finish. Waiting on the gravity track rules (height not in yet).</text></svg>`);
console.log('wrote run 4 sheet');
