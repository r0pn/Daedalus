const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 } });
  p.on('pageerror', (e) => console.log('ERR ' + e.message));
  await p.goto('file://' + process.argv[2] + '?manual&bot=road'); await p.waitForFunction(() => window.P, null, { timeout: 120000 });
  for (let k = 0; k < 40; k++) { const s = await p.evaluate(() => { for (let i = 0; i < 60; i++) P.steps(1); P.draw(1/60); const r = P.run, c = P.view.camera.position; return P.phase + ' ' + r.stage + ' t' + r.t.toFixed(2) + ' fallT' + (r.fallT||0).toFixed(2) + ' ball y' + r.p.y.toFixed(2) + ' cam y' + c.y.toFixed(2) + ' dx' + (c.x - r.p.x).toFixed(3); }); if (s.startsWith('pit')) console.log(s); if (s.includes('mountain')) break; }
  await b.close();
})();
