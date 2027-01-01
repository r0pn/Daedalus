// node vid.cjs BUILD OUTDIR [step s] : road bot full ride, a frame every step s of sim time
const { chromium } = require('playwright');
(async () => {
  const [,, file, out, st = '0.4'] = process.argv; const step = +st;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('ERR ' + e.message));
  await p.goto('file://' + file + '?manual&bot=road');
  await p.waitForFunction(() => window.P, null, { timeout: 120000 });
  let n = 0;
  for (let k = 0; k < 600; k++) {
    const s = await p.evaluate(([dt]) => { const m = Math.round(dt * 240); for (let i = 0; i < m; i += 4) { P.steps(4); if (i % 24 === 0) P.draw(24 / 240); if (P.run && P.run.state === 'done') break; } P.draw(1 / 60); const r = P.run; return P.phase + ' ' + (r ? r.stage + ' ' + r.state + ' ' + r.t.toFixed(1) : ''); }, [step]);
    await p.screenshot({ path: `${out}/f${String(n++).padStart(4, '0')}.jpg`, quality: 80, timeout: 120000 });
    if (k % 20 === 0) console.log(k, s);
    if (s.includes(' done')) { for (let j = 0; j < 6; j++) { await p.evaluate(() => { for (let i = 0; i < 30; i++) P.draw(1 / 60); }); await p.screenshot({ path: `${out}/f${String(n++).padStart(4, '0')}.jpg`, quality: 80 }); } break; }
  }
  await b.close();
})();
