// Feel check against the frozen game: the same tilt held on the same open board, positions compared over time.
// node tests/compare-old.cjs <old maze build.html> <new build.html>
const { chromium } = require('playwright');
(async () => {
  const [oldP, newP] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const cases = [[3, 0, 0.4], [0, 3, 0.7], [5, 5, 0.35], [1, 2, 0.8], [5, 0, 0.35], [-1, 5, 0.6], [0, 0.5, 2]]; // tilt x deg, tilt z deg, seconds
  const po = await b.newPage({ viewport: { width: 402, height: 874 } }); await po.goto('file://' + oldP + '?manual&auto&level=1&keepball', { timeout: 180000 }); await po.waitForFunction(() => window.S && S.state, null, { timeout: 180000 });
  const pn = await b.newPage({ viewport: { width: 402, height: 874 } }); await pn.goto('file://' + newP + '?manual&auto&level=1', { timeout: 180000 }); await pn.waitForFunction(() => window.D && D.run, null, { timeout: 180000 });
  let worst = 0;
  for (const [ax, az, secs] of cases) {
    const o = await po.evaluate(([ax, az, secs]) => { S.reset(); const r = Math.PI / 180; S.forceTilt = [0, 0]; for (let i = 0; i < 600 && S.state !== 'play'; i++) S.step(1 / 60); for (let i = 0; i < 30; i++) S.step(1 / 60); S.forceTilt = [ax * r, az * r]; const p0 = [S.ball.p.x, S.ball.p.z]; for (let i = 0; i < Math.round(secs * 60); i++) S.step(1 / 60); return { state: S.state, dx: S.ball.p.x - p0[0], dz: S.ball.p.z - p0[1], vx: S.ball.v.x, vz: S.ball.v.z }; }, [ax, az, secs]);
    const n = await pn.evaluate(([ax, az, secs]) => { D.load; const r = Math.PI / 180, run = D.run; const st = D.run.board.start; run.ball.p.x = st.x; run.ball.p.z = st.z; run.ball.p.y = run.ball.r; run.ball.v.x = run.ball.v.y = run.ball.v.z = 0; run.tilt.ax = run.tilt.az = 0; run.state = 'play'; run.ball.hole = null; D.tick(ax * r, az * r, Math.round(secs * 240)); return { state: run.state, dx: run.ball.p.x - st.x, dz: run.ball.p.z - st.z, vx: run.ball.v.x, vz: run.ball.v.z }; }, [ax, az, secs]);
    const d = Math.hypot(o.dx - n.dx, o.dz - n.dz), len = Math.hypot(o.dx, o.dz) || 1; if (Math.hypot(ax, az) >= 1) worst = Math.max(worst, d / len); // the gentlest case is shown, not judged: the old game's lanes polish as you roll (board memory, step 5)
    console.log(`tilt ${ax},${az} deg for ${secs}s  old moved ${o.dx.toFixed(1)},${o.dz.toFixed(1)} v ${o.vx.toFixed(0)},${o.vz.toFixed(0)} (${o.state})  new ${n.dx.toFixed(1)},${n.dz.toFixed(1)} v ${n.vx.toFixed(0)},${n.vz.toFixed(0)} (${n.state})  apart ${d.toFixed(2)} mm`);
  }
  console.log('worst difference: ' + (worst * 100).toFixed(1) + '% of the distance rolled'); await b.close(); process.exit(worst < 0.03 ? 0 : 1);
})();
