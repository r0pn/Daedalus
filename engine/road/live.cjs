// A live run of a build with the bot driving in real time: frame rate, knocks, dashes, page errors, and stills of the lamps, a split and the finish card.
// node road/live.cjs <build> <outdir>
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const out = process.argv[3]; await p.goto('file://' + process.argv[2] + '?road=4&bot'); await p.waitForFunction(() => window.D); await p.evaluate(() => D.view.ready); await p.screenshot({ path: out + '/a-start.png' }); await p.click('#go');
  await p.evaluate(() => { window.F = 0; const f = () => { F++; requestAnimationFrame(f); }; f(); }); const t0 = Date.now(); let shots = {};
  while (Date.now() - t0 < 70000) { const s = await p.evaluate(() => ({ st: D.run.state, t: D.run.t, lt: D.run.lightT, cp: D.run.cp, drift: D.run.drift, stage: D.run.stage, boost: D.run.boostT, card: document.getElementById('card').classList.contains('on') }));
    const snap = async (k) => { if (!shots[k]) { shots[k] = 1; await p.screenshot({ path: `${out}/${k}.png` }); } };
    if (s.st === 'grid' && s.lt > 1.5) await snap('b-lamps'); if (s.st === 'play' && s.t < 0.5) await snap('c-launch'); if (s.stage === 2) await snap('d-drift'); if (s.boost > 0.5 && s.t > 3) await snap('e-dash'); if (s.cp === 1) await snap('f-split'); if (s.card) { await p.waitForTimeout(900); await snap('g-finish'); break; } await p.waitForTimeout(30); }
  const r = await p.evaluate(() => ({ t: D.run.t, hits: D.run.hits, dashes: D.run.dashes, clean: D.run.flow.clean, frames: F, music: D.music.state && D.music.state(), author: D.author })); console.log(JSON.stringify(r), 'fps', (r.frames / ((Date.now() - t0) / 1000)).toFixed(0), 'errors', JSON.stringify(errs.slice(0, 3))); await b.close(); })();
