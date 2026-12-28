// Stills of a build without a phone: node tools/shot.cjs <build.html> <out.png> [query] [steps] [tiltX deg] [tiltZ deg]
const { chromium } = require('playwright');
(async () => {
  const [page_, out, query = 'level=1', steps = '0', tx = '0', tz = '0'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: +(process.env.DPR || 1) });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await p.goto('file://' + page_ + '?manual&auto&' + query, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run, null, { timeout: 120000 });
  const st = await p.evaluate(([n, tx, tz]) => { D.tick(tx * Math.PI / 180, tz * Math.PI / 180, n); D.draw(); const r = D.run; return { state: r.state, t: r.t, p: r.ball.p }; }, [+steps, +tx, +tz]);
  await p.screenshot({ path: out }); console.log(JSON.stringify(st)); if (errs.length) console.log('ERRORS', errs.slice(0, 8));
  await b.close();
})();
