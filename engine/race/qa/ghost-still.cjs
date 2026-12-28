// Still of the ghost ahead of a slower bot. node race/qa/ghost-still.cjs <build.html> <out.jpg> [level] [botSpeed] [t]
const { chromium } = require('playwright');
(async () => {
  const [page_, out, level = '5', sp = '60', tAt = '0.9', extra = ''] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: +(process.env.DPR || 1) });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + page_ + '?manual&auto&ghost=author&bot=' + sp + '&level=' + level + extra, { timeout: 120000 }); await p.waitForFunction(() => window.D && D.G.author, null, { timeout: 120000 });
  let s; for (let k = 0; k < 400; k++) { s = await p.evaluate(() => { D.frames(2); return { st: D.run.state, t: D.run.t, split: document.getElementById('rc-split').innerText }; }); if (s.t >= +tAt || s.st !== 'play') break; }
  await p.screenshot({ path: out, quality: 85 }); console.log(JSON.stringify(s)); if (errs.length) console.log('ERRORS', errs);
  await b.close();
})();
