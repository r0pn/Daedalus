// The thrill ratio. A straight of length L gives the speed that needs a turning circle of radius 2 L; a corner's arc
// radius r comes from the lane's play (about 3.4 x play for a quarter turn). carry = speed through the corner / top speed
// before it = sqrt(r / (r + L)). 1 = flat out, 0.5 to 0.8 = lift at the right moment (the thrill band), under 0.5 = stop and go.
//   node levelgen/carry.mjs set-a     prints every corner of every board in a set
import fs from 'fs';
export function carries(line) { const v = line.map((p) => p[2]), out = []; let lastApex = 0, s = 0; const S = [0]; for (let i = 1; i < line.length; i++) S.push(s += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  for (let i = 3; i < v.length - 3; i++) { let low = true; for (let k = -6; k <= 6; k++) { const q = v[i + k]; if (q !== undefined && q < v[i]) low = false; } if (!low || (out.length && i - out[out.length - 1].i < 6)) continue;
    let peak = 0; for (let k = lastApex; k <= i; k++) peak = Math.max(peak, v[k]); if (peak < v[i] * 1.03 && out.length) continue; // a ripple, not a corner
    out.push({ i, at: Math.round(S[i]), straight: Math.round(S[i] - S[lastApex]), apex: v[i], peak, carry: +(v[i] / peak).toFixed(2) }); lastApex = i; }
  return out; }
if (process.argv[1].endsWith('carry.mjs')) { const boards = JSON.parse(fs.readFileSync(new URL('./out/' + (process.argv[2] || 'set-a') + '.json', import.meta.url)));
  for (const L of boards) { const c = carries(L.line); console.log(L.id, c.map((x) => `${x.carry} (${x.apex} of ${x.peak} mm/s after ${x.straight} mm)`).join(', ')); }
  const all = boards.flatMap((L) => carries(L.line)), band = (a, b) => all.filter((x) => x.carry >= a && x.carry < b).length;
  console.log(`corners: ${all.length}; flat out (0.8+): ${band(0.8, 9)}; thrill band (0.5 to 0.8): ${band(0.5, 0.8)}; stop and go (under 0.5): ${band(0, 0.5)}`); }
