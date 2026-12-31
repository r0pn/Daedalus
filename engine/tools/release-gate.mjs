// Release gate: for every board of runs 1-3 as shipped: level check, geometry checks, author bot finishes with its ground and weather on.
// usage: node gate.mjs <engineDir> <run> [part k/n]
const E = process.argv[2], RUN = +process.argv[3], [pk, pn] = (process.argv[4] || '0/1').split('/').map(Number);
const GEN = (await import(E + '/levels/shipped.js')).SHIPPED[RUN]; /* the boards the game ships (levels/shipped.js) */
const { checkLevel } = await import(E + '/levels/check.js');
const { author, squeeze } = await import(E + '/levelgen/flow.mjs'); const ZS = +(process.env.ZS || squeeze()); /* geometry on the shortest screen the engine allows (z squeezed), like the generator's proof */
const rd = (a, b) => { const dx = Math.max(a[0] - b[1], b[0] - a[1], 0), dz = Math.max(a[2] - b[3], b[2] - a[3], 0); return Math.hypot(dx, dz); };
const hw = (h, w) => { const dx = Math.max(w[0] - h[0], 0, h[0] - w[1]), dz = Math.max(w[2] - h[1], 0, h[1] - w[3]); return Math.hypot(dx, dz) - h[2]; };
for (let i = 0; i < GEN.length; i++) { if (i % pn !== pk) continue; const L = GEN[i], r = L.ball ? L.ball.r : 5.6, out = { id: L.id, name: L.name, ball: 2 * r, cover: L.cover && L.cover.mat || L.floor, wx: L.weather, flags: [] };
  const bad = checkLevel(L); if (bad.length) out.flags.push('check: ' + bad.join('; '));
  const H = (L.holes || []).map(([x, z, r]) => [x, z * ZS, r]), W = (L.walls || []).map(([a, b, c, d]) => [a, b, c * ZS, d * ZS]), end = [L.end[0], L.end[1] * ZS, L.end[2]], ring = 3.1 * Math.max(0.4, Math.min(1, r / 9));
  for (let a = 0; a < H.length; a++) { for (let b = a + 1; b < H.length; b++) { const d = Math.hypot(H[a][0] - H[b][0], H[a][1] - H[b][1]) - H[a][2] - H[b][2]; if (d < 0.8) out.flags.push(`holes ${a},${b} too close (${d.toFixed(2)} mm: the floor cuts round them would meet)`); }
    const de = Math.hypot(H[a][0] - end[0], H[a][1] - end[1]) - H[a][2] - end[2]; if (de < ring + 1) out.flags.push(`hole ${a} ${de.toFixed(2)} mm from the finish (ring ${ring.toFixed(1)})`);
    for (let w = 0; w < W.length; w++) { const g = hw(H[a], W[w]); if (g < Math.max(1.5, 0.3 * r * 2) - 0.01) out.flags.push(`hole ${a} ${g.toFixed(2)} mm from wall ${w}`); } }
  for (let a = 0; a < W.length; a++) for (let b = a + 1; b < W.length; b++) { const d = rd(W[a], W[b]); if (d > 0.05 && d < 2 * r) out.flags.push(`slit ${d.toFixed(2)} mm between walls ${a},${b} (ball ${(2 * r).toFixed(1)})`); }
  const t0 = Date.now(); let A; try { A = author(L, { pull: r / 5.6, maxT: 90, soft: RUN === 3 ? 3 : undefined }); } catch (e) { A = { out: 'error ' + e.message }; }
  out.bot = A.g ? +A.t.toFixed(2) : null; out.botOut = A.out; out.bronze = L.medals && L.medals.bronze; out.s = ((Date.now() - t0) / 1000).toFixed(0);
  if (!A.g) out.flags.push('NO CLEAN BOT RUN'); else if (out.bronze && A.t > out.bronze) out.flags.push(`bot ${A.t.toFixed(2)} s over bronze ${out.bronze}`);
  console.log(JSON.stringify(out)); }
