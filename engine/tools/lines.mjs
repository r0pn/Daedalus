// writes engine/shell/lines.js: each shipped board's author line (points + planned speeds) for the game's bench pilot
const E = process.argv[2]; const fs = await import('fs'); const { author } = await import(E + '/levelgen/flow.mjs'); const out = {};
for (const r of [1, 2, 3]) { const { GEN } = await import(E + `/levelgen/out/run-${r}.js`); for (const L of GEN) { if (L.floor === 'ice') continue; const rr = L.ball ? L.ball.r : 5.6, A = author(L, { pull: rr / 5.6, maxT: 90, soft: r === 3 ? 3 : undefined });
  if (!A.g) { console.log('no line', L.id); continue; } const f = (x) => Math.round(x * 100) / 100; out[L.id] = { p: A.g.p.map((q) => [f(q[0]), f(q[1])]), v: Array.from(A.pr.v, (x) => Math.round(x)), t: +A.t.toFixed(2) }; } }
fs.writeFileSync(E + '/shell/lines.js', '// Made by the release thread from levelgen author runs (flow.mjs author). Do not edit by hand.\nexport const LINES = ' + JSON.stringify(out) + ';\n'); console.log(Object.keys(out).length, 'lines');
