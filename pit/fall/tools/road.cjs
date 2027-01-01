const { chromium } = require('playwright');
(async () => {
  const [,, file, manual = '1'] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 } });
  p.on('pageerror', (e) => console.log('ERR ' + e.message));
  await p.goto('file://' + file + '?manual&bot=road');
  await p.waitForFunction(() => window.P, null, { timeout: 120000 });
  for (let k = 0; k < 60; k++) { const s = await p.evaluate(() => { for (let i = 0; i < 240 * 5; i++) { P.steps(1); if (P.run.state === 'done') break; } const r = P.run; return [P.phase, r.stage, r.state, (r.t - r.fallT).toFixed(1), r.mtT.toFixed(2), r.exitOK, r.p.x.toFixed(1), r.p.z.toFixed(1), (P.er.t).toFixed(3), r.fallT.toFixed(3)].join(' '); }); if (k % 4 === 0 || s.includes('done')) console.log(s); if (s.includes(' done ')) break; }
  await b.close();
})();
