// Probe of a race build without a phone: a bot races a board twice (first finish, then against its own ghost), checks
// clock, medal, finish card, splits and ghost, and takes stills. node race/qa/race-page.cjs <build.html> <outdir> [level]
const { chromium } = require('playwright');
(async () => {
  const [page_, out, level = '5', extra = ''] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: +(process.env.DPR || 1) });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + page_ + '?manual&auto&bot=100&level=' + level + extra, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run, null, { timeout: 120000 });
  await p.waitForFunction(() => D.G.author, null, { timeout: 120000 });
  const res = [];
  for (let lap = 1; lap <= 2; lap++) {
    if (lap === 2) await p.evaluate(() => D.retry());
    let shot = false;
    for (let k = 0; k < 120; k++) { const s = await p.evaluate(() => { D.frames(10); return { st: D.run.state, t: D.run.t }; });
      if (lap === 2 && !shot && s.t > 0.55) { await p.screenshot({ path: out + '/lap2-mid.jpg', quality: 85 }); shot = true; }
      if (s.st === 'won') break; }
    await p.evaluate(() => D.frames(4)); await p.waitForTimeout(400);
    const r = await p.evaluate(() => ({ last: D.last, card: document.getElementById('rc-card').className, cardText: document.getElementById('rc-card').innerText.replace(/\s+/g, ' ').slice(0, 220), split: document.getElementById('rc-split').innerText, chase: document.getElementById('rc-chase').innerText, author: D.G.author && D.G.author.t, best: D.G.best && D.G.best.t }));
    res.push(r); await p.screenshot({ path: out + '/lap' + lap + '-finish.jpg', quality: 85 });
  }
  // the world tab: honest offline note
  await p.evaluate(() => document.querySelector('#rc-card .tabs span[data-s=world]').click()); await p.waitForTimeout(300); await p.screenshot({ path: out + '/world-tab.jpg', quality: 85 });
  res.push(await p.evaluate(() => document.querySelector('#rc-card .rows').innerText));
  console.log(JSON.stringify(res, null, 1)); if (errs.length) console.log('ERRORS', errs.slice(0, 8));
  await b.close();
})();
