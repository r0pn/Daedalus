// Hole check against the frozen game: the same ball rolled past the same hole at the same offsets must fall or pass alike.
// (The first new build had holes 11% wider than the old game played them: the old code shrank each hole on loading.)
// node tests/compare-old-holes.cjs <old maze build.html> <new build.html>
const { chromium } = require('playwright');
(async () => {
  const [oldP, newP] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const po = await b.newPage({ viewport: { width: 402, height: 874 } }); await po.goto('file://' + oldP + '?manual&auto&level=2&keepball', { timeout: 180000 }); await po.waitForFunction(() => window.S && S.state, null, { timeout: 180000 });
  const pn = await b.newPage({ viewport: { width: 402, height: 874 } }); await pn.goto('file://' + newP + '?manual&auto&level=2', { timeout: 180000 }); await pn.waitForFunction(() => window.D && D.run, null, { timeout: 180000 });
  let fails = 0; // offsets within 0.2 mm of the rim are left out: the old game wears its hole edges at random, so it is not steady there
  // the hole of level 2 at (-16, 16), passed along x at `d` mm from its centre; the rim is at 6.3
  for (const [sp, d] of [[40, 3], [40, 5], [40, 6.7], [40, 7.5], [40, 9], [120, 3], [120, 6.6], [120, 6.8], [120, 7.5], [120, 9]]) {
    const o = await po.evaluate(([d, sp]) => { S.reset(); S.forceTilt = [0, 0]; for (let i = 0; i < 600 && S.state !== 'play'; i++) S.step(1 / 60); const b = S.ball; b.p.set(-26.5, b.p.y, 16 - d); b.v.set(sp, 0, 0); for (let i = 0; i < Math.round(26 / sp * 60); i++) S.step(1 / 60); return { fell: S.state !== 'play', x: b.p.x, z: b.p.z }; }, [d, sp]);
    const n = await pn.evaluate(([d, sp]) => { const run = D.run, b = run.ball; run.state = 'play'; b.hole = null; run.tilt.ax = run.tilt.az = 0; b.p.x = -26.5; b.p.y = b.r; b.p.z = 16 - d; b.v.x = sp; b.v.y = 0; b.v.z = 0; b.contact = true; D.tick(0, 0, Math.round(26 / sp * 240)); return { fell: run.state !== 'play', x: b.p.x, z: b.p.z }; }, [d, sp]);
    const same = o.fell === n.fell && (o.fell || Math.abs(o.z - n.z) < 3); if (!same) fails++;
    console.log(`${same ? 'ok  ' : 'FAIL'} ${sp} mm/s, ${d} mm from the centre: old ${o.fell ? 'fell' : 'passed, z ' + o.z.toFixed(1)}, new ${n.fell ? 'fell' : 'passed, z ' + n.z.toFixed(1)}`);
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
