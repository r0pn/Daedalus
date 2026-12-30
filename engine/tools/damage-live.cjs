// The sandbox running by itself for some seconds (bot, wear sped up): node tools/damage-live.cjs <build.html> <out.png> [seconds] [query]
const { chromium } = require('playwright');
(async () => { const [page_, out, secs = '20', q = 'bot&live=50'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 402, height: 874 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ReadPixels/.test(m.text())) errs.push(m.text()); });
  await p.goto('file://' + page_ + '?' + q, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run); await p.waitForTimeout(+secs * 1000);
  console.log(JSON.stringify(await p.evaluate(() => ({ runs: D.age.n, lean: Array.from({ length: D.age.NH }, (_, i) => +Math.max(...D.age.lean.subarray(i * 32, i * 32 + 32)).toFixed(2)), paint: +Math.max(...D.age.paint).toFixed(2), cells: D.age.runs.reduce((a, v) => a + (v > 0), 0), marks: D.run.board.marks.list.length, sc: D.life.sc.length, dents: D.life.dents.length, state: D.run.state }))));
  await p.screenshot({ path: out }); if (errs.length) console.log('ERRORS', errs.slice(0, 5).join(' | ').slice(0, 1500)); await b.close(); })();
