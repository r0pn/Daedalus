// Stills of a road build: node road/shot.cjs <build.html> <outdir> [query]. The bot drives; a still every few seconds, plus the map.
const { chromium } = require('playwright');
(async () => {
  const [page_, out, query = 'bot'] = process.argv.slice(2), times = (process.env.T || '1,4,8,11,14,18,22,27,32,36').split(',').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + page_ + '?manual&auto&' + query, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run, null, { timeout: 120000 }); await p.evaluate(() => D.view.ready); await p.waitForTimeout(300);
  if (process.env.MAP) { await p.evaluate(() => D.map()); await p.screenshot({ path: out + '/map.png' }); }
  let t = 0; for (const T of times) { const st = await p.evaluate((n) => { D.steps(n); D.draw(); const r = D.run; return { t: +r.t.toFixed(2), state: r.state, prog: r.prog, sec: D.road.S[r.prog].sec, sp: Math.round(Math.hypot(r.ball.v.x, r.ball.v.z)), h: +D.eye.h.toFixed(2) }; }, Math.round((T - t) * 240)); t = T;
    await p.screenshot({ path: `${out}/t${String(T).padStart(2, '0')}.png` }); console.log(JSON.stringify(st)); }
  if (errs.length) console.log('ERRORS', errs.slice(0, 8)); await b.close();
})();
