// Fails when any shader the play page links reads more than 16 pictures (the phone's and the Mac's limit; swiftshader allows more, so nothing shows headless).
// node tests/units.cjs <abs build.html>   Counts on a bare board, a rain board with procedural puddles, a rain board with map puddles, mud, snow, sand and ice.
const { chromium } = require('playwright');
(async () => { const file = process.argv[2], LIMIT = 16, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let fail = 0;
  for (const q of ['level=3', 'level=10&weather=rain&puddle=-8,-45,9;10,22,7', 'level=1&weather=storm&puddle=-6,-25,11,1,20', 'level=1&cover=mud&weather=rain', 'level=1&cover=snow', 'level=1&cover=sand', 'level=1&cover=ice', 'set=t&level=1']) {
    const p = await b.newPage({ viewport: { width: 402, height: 643 } }); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await p.addInitScript(() => { const SAMP = [0x8B5E, 0x8B60, 0x8DC1, 0x8B5F, 0x8DCA, 0x8DCF, 0x8DD2, 0x8B62, 0x8DC4, 0x8DC5, 0x8DD7, 0x8DD5, 0x8DCC]; const orig = WebGL2RenderingContext.prototype.linkProgram; window.__units = [];
      WebGL2RenderingContext.prototype.linkProgram = function (pr) { orig.call(this, pr); const n = this.getProgramParameter(pr, this.ACTIVE_UNIFORMS); let s = 0; const names = []; for (let i = 0; i < n; i++) { const u = this.getActiveUniform(pr, i); if (u && SAMP.includes(u.type)) { s += u.size; names.push(u.name); } } window.__units.push([s, names.join(',')]); }; });
    await p.goto('file://' + file + '?manual&' + q); await p.waitForFunction(() => window.D && D.run, null, { timeout: 60000 }); await p.waitForTimeout(5000); await p.evaluate(() => { D.start(); D.tick(0, 0, 30); D.draw(); }); await p.waitForTimeout(1500);
    const u = await p.evaluate(() => window.__units); let w = [0, '']; for (const x of u) if (x[0] > w[0]) w = x; const bad = w[0] > LIMIT || errs.length; if (bad) fail++;
    console.log((bad ? 'OVER ' : 'ok ') + q + ': ' + u.length + ' programs, most pictures ' + w[0] + (bad ? ' (' + w[1] + ') ' + errs.slice(0, 2).join(' ') : '')); await p.close(); }
  await b.close(); process.exit(fail ? 1 : 0); })();
