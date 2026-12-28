// A sheet of stills, one per query: node tools/sheet.cjs <build.html> <out.png> "level=6&weather=dawn" "level=6&weather=rain" ...
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [page_, out, ...qs] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 }); const shots = [];
  for (const q of qs) { await p.goto('file://' + page_ + '?manual&auto&' + q, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run, null, { timeout: 120000 }); await p.evaluate(() => { D.tick(0.03, 0.05, 150); D.draw(); }); shots.push((await p.screenshot()).toString('base64')); }
  await p.setViewportSize({ width: 402 * qs.length, height: 874 }); await p.setContent('<body style="margin:0;display:flex;background:#000">' + shots.map((s) => `<img src="data:image/png;base64,${s}" width=402>`).join('') + '</body>'); await p.screenshot({ path: out }); await b.close();
})();
