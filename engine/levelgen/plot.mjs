// Draw boards with their line coloured by speed (blue slow, red 300 mm/s). plot([{ level, line, title, sub }]) -> svg text
export function plot(items, sc = 4, perRow = 8) { const W = 65, H = 141.3, pad = 5, top = 12, cw = (W + pad * 2) * sc, ch = (H + pad + top) * sc, rows = Math.ceil(items.length / perRow), cols = Math.min(perRow, items.length);
  let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw * cols}" height="${ch * rows}" style="background:#1d1a17;font-family:Helvetica,Arial,sans-serif">`;
  items.forEach(({ level: L, line, title, sub }, n) => { const col = n % perRow, row = (n / perRow) | 0, X = (x) => (col * (W + pad * 2) + pad + x + W / 2) * sc, Z = (z) => row * ch + (top + z + H / 2) * sc, R = (L.ball && L.ball.r) || 5.6;
    o += `<rect x="${X(-W / 2)}" y="${Z(-H / 2)}" width="${W * sc}" height="${H * sc}" fill="#d9b98a"/>`;
    for (const w of L.walls) o += `<rect x="${X(w[0])}" y="${Z(w[2])}" width="${(w[1] - w[0]) * sc}" height="${(w[3] - w[2]) * sc}" fill="#4a2f1c"/>`;
    for (const h of L.holes) o += `<circle cx="${X(h[0])}" cy="${Z(h[1])}" r="${h[2] * sc}" fill="#111"/>`;
    o += `<circle cx="${X(L.end[0])}" cy="${Z(L.end[1])}" r="${L.end[2] * sc}" fill="#1b5e3a" stroke="#c9a24a" stroke-width="2"/>`;
    const ln = line || L.line; if (ln) for (let i = 1; i < ln.length; i++) { const t = Math.min(1, ln[i][2] / 300); o += `<line x1="${X(ln[i - 1][0])}" y1="${Z(ln[i - 1][1])}" x2="${X(ln[i][0])}" y2="${Z(ln[i][1])}" stroke="hsl(${220 - 220 * t},90%,50%)" stroke-width="${sc * 1.1}" stroke-linecap="round"/>`; }
    o += `<circle cx="${X(L.start[0])}" cy="${Z(L.start[1])}" r="${R * sc}" fill="#c9962c" stroke="#fff" stroke-width="1.5"/>`;
    o += `<text x="${X(-W / 2)}" y="${row * ch + 5 * sc}" fill="#eee" font-size="${3.6 * sc}">${title || L.name}</text><text x="${X(-W / 2)}" y="${row * ch + 9.5 * sc}" fill="#bbb" font-size="${3 * sc}">${sub || ''}</text>`; });
  return o + '</svg>'; }
