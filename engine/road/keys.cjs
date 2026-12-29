// Second check of a rally build, through the player's own inputs: the space bar as the button and the arrow keys as the tilt, in real time.
// It must start by holding, drift, finish, save a best time, splits and a ghost, and show them on the second run. node road/keys.cjs <build>
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.argv[2] + '?road=4'); await p.waitForFunction(() => window.D); await p.click('#go'); await p.evaluate(() => { window.BOT = D.mkBot(); });
  const out = []; let fail = 0; const ok = (name, v, info = '') => { out.push((v ? 'ok   ' : 'FAIL ') + name + ' ' + info); if (!v) fail++; };
  for (let lap = 1; lap <= 2; lap++) { let L = false, R = false, SP = false, seen = { grid: 0, lights: 0, drift: 0, stage: 0, split: 0, ghost: 0, btnLabel: '' }, t0 = Date.now();
    while (Date.now() - t0 < 60000) { const st = await p.evaluate(() => { const r = D.run, [s, bt] = BOT.input(r); return { s, bt, state: r.state, drift: r.drift, stage: r.stage, t: r.t, lights: document.querySelectorAll('#lights i.r, #lights i.g').length, split: document.getElementById('split').className, label: document.getElementById('btn').textContent, ghost: D.view.scene.children.some((c) => c.isMesh && c.material.opacity === 0.28 && c.visible) }; });
      if (st.state === 'grid') seen.grid++; if (st.lights) seen.lights = Math.max(seen.lights, st.lights); if (st.drift) seen.drift++; seen.stage = Math.max(seen.stage, st.stage); if (st.split.includes('up') || st.split.includes('dn')) seen.split++; if (st.ghost) seen.ghost++; if (st.state === 'play') seen.btnLabel = st.label;
      if (st.state === 'won') break;
      const wl = st.s < -0.12, wr = st.s > 0.12; if (wl !== L) { await p.keyboard[wl ? 'down' : 'up']('ArrowLeft'); L = wl; } if (wr !== R) { await p.keyboard[wr ? 'down' : 'up']('ArrowRight'); R = wr; } if (st.bt !== SP) { await p.keyboard[st.bt ? 'down' : 'up']('Space'); SP = st.bt; }
      await p.waitForTimeout(8); }
    for (const k of ['ArrowLeft', 'ArrowRight', 'Space']) await p.keyboard.up(k);
    const end = await p.evaluate(() => ({ state: D.run.state, t: D.run.t, hits: D.run.hits, dashes: D.run.dashes, msg: document.getElementById('msg').textContent, best: localStorage.getItem('road-best-4'), ghost: (JSON.parse(localStorage.getItem('rally-ghost-4') || '[]')).length, splits: localStorage.getItem('rally-splits-4') }));
    ok(`lap ${lap}: finished by keys`, end.state === 'won', `${end.t.toFixed(2)} s, knocks ${end.hits}, dashes ${end.dashes}`);
    ok(`lap ${lap}: waited on the line, lights shown`, seen.grid > 5 && seen.lights >= 2, `lights ${seen.lights}`); ok(`lap ${lap}: drifted and charged`, seen.drift > 5 && seen.stage >= 1, `stage ${seen.stage}`); ok(`lap ${lap}: button reads DRIFT in play`, seen.btnLabel === 'DRIFT');
    ok(`lap ${lap}: result shown`, /s\n/.test(end.msg) && end.msg.includes('dashes'), JSON.stringify(end.msg.split('\n')[0])); ok(`lap ${lap}: best, ghost, splits saved`, +end.best > 0 && end.ghost > 100 && !!end.splits, `best ${end.best && (+end.best).toFixed(2)}, ghost points ${end.ghost / 2}`);
    if (lap === 2) { ok('lap 2: ghost drawn', seen.ghost > 10); ok('lap 2: split shown against the best', seen.split > 0); }
    if (lap === 1) { await p.screenshot({ path: '/tmp/keys-end.png' }); await p.keyboard.press('r'); await p.waitForTimeout(300); ok('R puts the ball back on the line', await p.evaluate(() => D.run.state === 'grid')); } }
  ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | ')); console.log(out.join('\n')); await b.close(); process.exit(fail ? 1 : 0); })();
