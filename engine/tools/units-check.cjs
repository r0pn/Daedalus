// Fails when any shader the game page links uses more than 16 texture units (iPhone Safari and the Mac's limit; swiftshader allows more, so the GL errors never show headless).
// node tools/units-check.cjs dist/game-XXXX.html   (opens the title, then every board of runs 1-3 with every board open)
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const file = path.resolve(process.argv[2]), LIMIT = 16;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl'] });
  const p = await b.newPage({ viewport: { width: 402, height: 656 } });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(() => {
    try { const s = JSON.parse(localStorage.getItem('daedalus-save-1') || '{}'); s.set = Object.assign(s.set || {}, { open: true, all: true }); localStorage.setItem('daedalus-save-1', JSON.stringify(s)); } catch (e) {}
    const SAMP = [0x8B5E, 0x8B60, 0x8DC1, 0x8B5F, 0x8DCA, 0x8DCF, 0x8DD2, 0x8B62, 0x8DC4, 0x8DC5, 0x8DD7, 0x8DD5, 0x8DCC];
    const orig = WebGL2RenderingContext.prototype.linkProgram; window.__units = [];
    WebGL2RenderingContext.prototype.linkProgram = function (pr) { orig.call(this, pr);
      const n = this.getProgramParameter(pr, this.ACTIVE_UNIFORMS); let s = 0; const names = [];
      for (let i = 0; i < n; i++) { const u = this.getActiveUniform(pr, i); if (SAMP.includes(u.type)) { s += u.size; names.push(u.name); } }
      window.__units.push([s, names.join(','), (window.D && window.D.run && window.D.run.board.level.id) || 'title']); };
  });
  await p.goto('file://' + file, { waitUntil: 'commit' }); await p.waitForTimeout(15000);
  const n = await p.evaluate(() => [1, 2, 3].map((r) => (D.RUNS[r] || []).length));
  for (let r = 1; r <= 3; r++) for (let i = 0; i < n[r - 1]; i++) {
    await p.evaluate(([r, i]) => { D.save.isOpen = () => true; return D.play(r, i); }, [r, i]).catch((e) => errs.push(String(e)));
    await p.waitForTimeout(2500);
  }
  const u = await p.evaluate(() => window.__units); let worst = [0];
  for (const x of u) if (x[0] > worst[0]) worst = x;
  const bad = u.filter((x) => x[0] > LIMIT);
  console.log(`programs ${u.length}, most units ${worst[0]} (${worst[2]}: ${worst[1]})`);
  for (const x of bad.slice(0, 5)) console.log('OVER', x[0], x[2], x[1]);
  if (errs.length) console.log('errors', errs.slice(0, 5));
  await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})();
