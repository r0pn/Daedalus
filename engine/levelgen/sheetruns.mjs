// A picture of a whole run: every board with its author line coloured by speed (blue slow -> red fast), what the level added,
// the bot's time against the aim, and the crowd's numbers.   node levelgen/sheetruns.mjs <run> -> out/run-N-sheet.svg
import fs from 'fs';
const r = +process.argv[2] || 1, dir = new URL(`./out/run-${r}/`, import.meta.url), W = 65, H = 141.3, PW = 100, PH = 196, cols = 8, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
let out = [], n = 0, vMax = 1; const items = [];
for (let L = 1; L <= 23; L++) { const f = new URL(`level-${L}.json`, dir); if (!fs.existsSync(f)) continue; const J = JSON.parse(fs.readFileSync(f)); items.push(J); for (const p of J.level.line || []) vMax = Math.max(vMax, p[2]); }
const col = (v) => { const t = Math.min(1, v / vMax), h = 240 - 240 * t; return `hsl(${h.toFixed(0)},85%,45%)`; };
for (const J of items) { const { level: Lv, info: I } = J, x0 = (n % cols) * PW + 10, y0 = Math.floor(n / cols) * PH + 10, C = I.crowd, M = Lv.medals; n++;
  let g = `<g transform="translate(${x0 + W / 2},${y0 + H / 2 + 12})"><rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" fill="#ead7b4" stroke="#5a3a1e" stroke-width="1.6"/>`;
  for (const w of Lv.walls) g += `<rect x="${w[0]}" y="${w[2]}" width="${w[1] - w[0]}" height="${w[3] - w[2]}" fill="#5a3a1e"/>`;
  for (const h of Lv.holes) g += `<circle cx="${h[0]}" cy="${h[1]}" r="${h[2]}" fill="#1b120c"/>`;
  g += `<circle cx="${Lv.end[0]}" cy="${Lv.end[1]}" r="${Lv.end[2]}" fill="#1b120c" stroke="#d9a441" stroke-width="1.2"/>`;
  const ln = Lv.line || []; for (let i = 1; i < ln.length; i++) g += `<line x1="${ln[i - 1][0]}" y1="${ln[i - 1][1]}" x2="${ln[i][0]}" y2="${ln[i][1]}" stroke="${col((ln[i][2] + ln[i - 1][2]) / 2)}" stroke-width="1.1" stroke-linecap="round"/>`;
  g += `<circle cx="${Lv.start[0]}" cy="${Lv.start[1]}" r="${Lv.ball.r}" fill="#c98b3a" stroke="#6b4416" stroke-width=".5"/></g>`;
  g += `<text x="${x0}" y="${y0 + 7}" font-size="7" font-weight="700">L${I.level} <tspan font-weight="400" font-size="5.5">+ ${esc(I.adds)}</tspan></text>`;
  g += `<text x="${x0}" y="${y0 + H + 21}" font-size="5.2">bot ${I.author}s (aim ${I.target}) · top ${I.vTop} mm/s</text>`;
  if (C) { g += `<text x="${x0}" y="${y0 + H + 28}" font-size="5.2">gold ${M.gold} · silver ${M.silver} · bronze ${M.bronze}</text><text x="${x0}" y="${y0 + H + 35}" font-size="5.2">1st try ${Math.round(C.finish1 * 100)}% (aim ${Math.round((I.wantFirst || 0) * 100)}) · in ten ${Math.round(C.finishAll * 100)}%</text>`; }
  out.push(g); }
const rows = Math.ceil(n / cols), svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * PW + 10} ${rows * PH + 14}" width="${(cols * PW + 10) * 3}" height="${(rows * PH + 14) * 3}" font-family="Helvetica,Arial,sans-serif" fill="#2a1a0e"><rect width="100%" height="100%" fill="#f7efe0"/>${out.join('')}</svg>`;
fs.writeFileSync(new URL(`./out/run-${r}-sheet.svg`, import.meta.url), svg); console.log('wrote run', r, n, 'boards, top speed', vMax);
