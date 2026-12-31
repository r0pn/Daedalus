// Stills of the damage sandbox: node tools/damage-shot.cjs <build.html> <out-prefix> "<query>;<query>;..."   (each query one still; hide=1 hides the panel)
const { chromium } = require('playwright');
(async () => {
  const [page_, out, qs = ''] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let n = 0; for (const q of qs.split(';')) {
    const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: +(process.env.DPR || 1) });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
    await p.goto('file://' + page_ + '?manual&' + q, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run, null, { timeout: 120000 });
    await p.evaluate((hide) => { if (hide) document.getElementById('panel').style.display = 'none'; D.draw(14); }, /hide=1/.test(q));
    await p.screenshot({ path: out + '-' + (n++) + '.png' }); console.log(q, errs.length ? 'ERRORS ' + errs.slice(0, 4).join(' | ').slice(0, 1500) : 'ok'); await p.close(); }
  await b.close();
})();
