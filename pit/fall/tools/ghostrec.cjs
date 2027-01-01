const { chromium } = require('playwright');
(async () => {
  const [,, file, out] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 } });
  p.on('pageerror', (e) => console.log('ERR ' + e.message));
  await p.goto('file://' + file + '?manual&bot=road'); await p.waitForFunction(() => window.P, null, { timeout: 120000 });
  for (let k = 0; k < 80; k++) { const s = await p.evaluate(() => { for (let i = 0; i < 240 * 5; i++) { P.steps(1); if (P.run.state === 'done') break; } return P.run.state + ' ' + P.run.stage + ' ' + P.run.t.toFixed(1); }); if (s.startsWith('done')) { console.log(s); break; } }
  const g = await p.evaluate(() => ({ rec: P.rec, t: P.rec ? P.rec[P.rec.length - 5] : 0, stage: P.run.stage, info: document.getElementById('cinfo').textContent }));
  console.log(g.stage, g.t, g.rec && g.rec.length / 5, g.info);
  require('fs').writeFileSync(out, '// written by /tmp/pitwork/ghostrec.cjs: the road bot\'s ride (the route search\'s best), from the landing, 30 a second: t, x, y, z, stage (0 mountain, 1 air, 2 funnel, 3 hole)\nexport const GHOST = ' + JSON.stringify({ hz: 30, t: g.t, s: g.rec }) + ';\n');
  await b.close();
})();
