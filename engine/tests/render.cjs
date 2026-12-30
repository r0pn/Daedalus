// Picture checks on a build: node tests/render.cjs <build.html>
// 1 Holes must not disturb the light on the floor round them (the "pale wedge" of daedalus-1227-1614): each board is
//   drawn once as built and once with an uncut sheet laid over the floor; away from the holes the two must match.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 402, height: 643 /* the board's own 1.6 shape, so it fills the picture and a pixel maps straight to a board point */ }, deviceScaleFactor: 1 }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  let fails = 0;
  for (const q of ['level=2', 'level=6', 'level=14&weather=noon', 'level=20&weather=dusk']) {
    await p.goto('file://' + process.argv[2] + '?manual&auto&' + q, { timeout: 180000 }); await p.waitForFunction(() => window.D && D.run, null, { timeout: 180000 });
    const r = await p.evaluate(async () => {
      const cv = D.stage.renderer.domElement, grab = () => { D.draw(); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
      const board = D.run.board, floor = D.view.group.getObjectByName('floor'); D.run.ball.p.y = -500; // ball out of the picture
      const a = grab(); const sheet = floor.clone();
      const pos = [], uv = [], W = board.W, H = board.H; for (const [x, z] of [[-W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2], [-W / 2, -H / 2], [W / 2, H / 2], [W / 2, -H / 2]]) { pos.push(x, 0.002, z); uv.push(x / W + 0.5, 0.5 - z / H); }
      const g = floor.geometry.clone(); g.setIndex(null); g.deleteAttribute('normal'); const F32 = Float32Array, BA = floor.geometry.attributes.position.constructor;
      g.setAttribute('position', new BA(new F32(pos), 3)); g.setAttribute('uv', new BA(new F32(uv), 2)); g.setAttribute('normal', new BA(new F32([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
      sheet.geometry = g; D.view.group.add(sheet); const ref = grab(); D.view.group.remove(sheet);
      // compare floor pixels at least 1.5 mm outside every hole and 1 mm inside the box
      const mm = cv.width / W; let worst = 0, bad = 0, n = 0;
      for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) { const k = 157 / 145, X = (x / mm - W / 2) * k, Z = (y / mm - H / 2) * k; if (Math.abs(X) > W / 2 - 1 || Math.abs(Z) > H / 2 - 1) continue; // the floor lies 12 mm below the rim the screen is fitted to
        if (board.holes.some((h) => Math.hypot(X - h.x, Z - h.z) < h.r + 1.5) || board.walls.some((w) => !w.outer && X > w.x0 - 2 && X < w.x1 + 2 && Z > w.z0 - 2 && Z < w.z1 + 2)) continue;
        const i = (y * cv.width + x) * 4, d = Math.max(Math.abs(a[i] - ref[i]), Math.abs(a[i + 1] - ref[i + 1]), Math.abs(a[i + 2] - ref[i + 2])); n++; if (d > 14) bad++; worst = Math.max(worst, d); }
      return { n, bad, worst };
    });
    const ok = r.bad <= 20; if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + q + ': floor light round holes, ' + r.bad + ' of ' + r.n + ' pixels differ from the uncut sheet (worst ' + r.worst + '/255)');
  }
  if (errs.length) { fails++; console.log('page errors', errs); }
  await b.close(); process.exit(fails ? 1 : 0);
})();
