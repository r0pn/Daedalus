// Frames and a film of a build without a phone, in true time: every frame is 4 rule steps (1/60 s), however slow the drawing is here.
// ADV=1: frames go through the run's advance() as in the game (lip and throw slow motion shown); else 4 plain rule steps a frame.
// node tools/film.cjs <build.html> <out dir> "<query>" "<tx,tz,frames[,1 = do not draw];...>" [crop mm, 0 = whole board] [dpr]
// Leaves out/f0001.png ... and out/film.mp4 (60 a second) and out/slow.mp4 (a quarter speed). With a crop the picture follows the ball.
const { chromium } = require('playwright'); const { execSync } = require('child_process'); const fs = require('fs');
(async () => {
  const [build, out, query = 'level=1', script = '0,5,120', crop = '0', dpr = '2'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: +dpr });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + build + '?manual&auto&nogov&' + query, { timeout: 120000 }); await p.waitForFunction(() => window.D && window.D.run && window.D.view, null, { timeout: 120000 });
  await p.evaluate(() => { D.start(); for (let i = 0; i < 14; i++) D.draw(); });
  let n = 0, size = 0; const log = [];
  for (const seg of script.split(';')) { const [tx, tz, fr, skip] = seg.split(',').map(Number); if (skip) { await p.evaluate(([tx, tz, n]) => { for (let i = 0; i < n; i++) { D.tick(tx * Math.PI / 180, tz * Math.PI / 180, 4); if (i % 4 === 0) D.view.sync(D.run); } }, [tx, tz, fr]); continue; } /* a fourth number: run these frames without drawing them */
    for (let f = 0; f < fr; f++) { const st = await p.evaluate(([tx, tz, adv]) => { if (adv) D.advance(1 / 60, tx * Math.PI / 180, tz * Math.PI / 180); else D.tick(tx * Math.PI / 180, tz * Math.PI / 180, 4); D.draw(); const r = D.run, v = new (D.stage.camera.position.constructor)(r.ball.p.x, r.ball.p.y, r.ball.p.z).project(D.stage.camera), mm = new (D.stage.camera.position.constructor)(r.ball.p.x + 1, r.ball.p.y, r.ball.p.z).project(D.stage.camera);
        return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, mm: (mm.x - v.x) * 0.5 * innerWidth, sp: Math.hypot(r.ball.v.x, r.ball.v.z), n: r.board.spray ? r.board.spray.ps.length : 0, mk: r.board.spray ? r.board.spray.mk : 0, state: r.state }; }, [tx, tz, !!process.env.ADV]);
      n++; const o = { path: `${out}/f${String(n).padStart(4, '0')}.png` };
      if (+crop) { size = size || +crop * st.mm; const s = size, w = Math.round(Math.min(402, s)), h = Math.round(Math.min(874, s * 1.25)); o.clip = { x: Math.round(Math.max(0, Math.min(402 - w, st.x - w / 2))), y: Math.round(Math.max(0, Math.min(874 - h, st.y - h / 2))), width: w, height: h }; } /* whole pixels: every frame the same size */
      await p.screenshot(o); if (n % 15 === 0) log.push(`${n}: speed ${st.sp.toFixed(0)} bodies ${st.n} marks ${st.mk} ${st.state}`); } }
  console.log(log.join('\n')); if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 6));
  await b.close();
  const vf = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  execSync(`ffmpeg -y -loglevel error -framerate 60 -i ${out}/f%04d.png -vf "${vf}" -pix_fmt yuv420p -crf 16 ${out}/film.mp4`);
  execSync(`ffmpeg -y -loglevel error -framerate 15 -i ${out}/f%04d.png -vf "${vf}" -r 30 -pix_fmt yuv420p -crf 16 ${out}/slow.mp4`);
})();
