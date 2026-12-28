// Check the wrapped app page without an iPhone: a fake Capacitor bridge records every native call.
// Usage: node tools/check.cjs [www/index.html]   (exit 1 on any failure)
// Checks: plays offline (no request leaves the page), saves are put back and mirrored, native tilt reaches the game,
// wall knocks and the finish reach the Taptic calls, plain-browser fallback is untouched.
const { chromium } = require('playwright');
const path = require('path');
const page = path.resolve(process.argv[2] || path.join(__dirname, '../www/index.html'));
const fails = []; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails.push(msg); };

const FAKE = `window.__calls = []; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios',
  nativePromise: (p, m, o) => { window.__calls.push([p, m, JSON.parse(JSON.stringify(o || {}))]); return Promise.resolve({}); } };`;

async function open(b, { native, saves, query = '' }) {
  const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true });
  const p = await ctx.newPage(), errs = [], net = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await ctx.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); net.push(u); return r.abort(); });
  if (native) await p.addInitScript(FAKE);
  if (saves) await p.addInitScript('window.__dSaves = ' + JSON.stringify(saves) + ';');
  await p.goto('file://' + page + query, { timeout: 120000 });
  await p.waitForFunction(() => window.D && window.D.run, null, { timeout: 120000 });
  return { p, ctx, errs, net };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  // 1. native: restore, mirror, tilt, haptics
  const { p, errs, net } = await open(b, { native: true, saves: { 'daedalus-level': '3', 'daedalus-app': '{}' } });
  const base = await p.evaluate(() => ({ native: __dApp.native, label: document.getElementById('build').textContent, at: D.BOARDS.indexOf(D.BOARDS.find((L) => L.id === D.run.board.id)), stored: localStorage.getItem('daedalus-level') }));
  ok(base.native, 'shim sees the native bridge');
  ok(/app \d+\.\d+\.\d+/.test(base.label), 'build label shows the app version: ' + base.label);
  ok(base.stored === '3', 'saved level put back into web storage before the game read it (' + base.stored + ')');
  await p.waitForTimeout(400);
  let calls = await p.evaluate(() => __calls);
  ok(calls.some((c) => c[1] === 'saveSet' && c[2].key === 'daedalus-level' && c[2].value === '3'), 'the game\'s own write is mirrored to native saves');
  await p.evaluate(() => { localStorage.setItem('daedalus-test', 'x'); localStorage.removeItem('daedalus-test'); });
  await p.waitForTimeout(400);
  calls = await p.evaluate(() => __calls);
  ok(calls.some((c) => c[1] === 'saveRemove' && c[2].key === 'daedalus-test') && !calls.some((c) => c[1] === 'saveSet' && c[2].key === 'daedalus-test'), 'write then remove inside 250 ms sends only the remove');

  await p.click('#go'); await p.waitForTimeout(200);
  calls = await p.evaluate(() => __calls);
  ok(calls.some((c) => c[1] === 'tiltStart'), 'tap to start asks native for tilt (no motion question)');
  const tiltRes = await p.evaluate(async () => {
    const r = D.run, p0 = { x: r.ball.p.x, z: r.ball.p.z };
    for (let i = 0; i < 60; i++) { __dTilt(25, -20); await new Promise((f) => requestAnimationFrame(f)); }
    return { ax: r.tilt.ax, az: r.tilt.az, moved: Math.hypot(r.ball.p.x - p0.x, r.ball.p.z - p0.z), status: document.getElementById('status').textContent };
  });
  ok(tiltRes.az > 0.01 && tiltRes.ax < -0.01, `native tilt drives the board (ax ${tiltRes.ax.toFixed(3)}, az ${tiltRes.az.toFixed(3)} rad)`);
  ok(tiltRes.moved > 1, `ball rolls from native tilt (${tiltRes.moved.toFixed(1)} mm)`);
  ok(/phone/.test(tiltRes.status), 'game reports "tilt: phone" (' + tiltRes.status + ')');

  // knocks: steer hard into walls by stepping the run, every event goes through the run's events list
  const hap = await p.evaluate(async () => {
    const k = 5 * Math.PI / 180; for (let s = 0; s < 8; s++) { const dir = [[k, 0], [0, k], [-k, 0], [0, -k]][s % 4]; for (let i = 0; i < 40; i++) { __dTilt(0, 0); D.tick(dir[0], dir[1], 6); await new Promise((f) => requestAnimationFrame(f)); } if (D.run.state !== 'play') break; }
    return { sent: __dApp.sent.slice(), calls: __calls.filter((c) => c[1] === 'haptic').map((c) => c[2].kind + ':' + c[2].k.toFixed(2)) };
  });
  ok(hap.calls.length > 0, 'contacts reach the Taptic Engine: ' + hap.calls.slice(0, 8).join(' '));
  const gaps = await p.evaluate(() => __calls.filter((c) => c[1] === 'haptic').length);
  ok(gaps < 200, 'haptics stay calm (' + gaps + ' taps)');

  // finish: route the bot through a board and expect the win tap
  const { p: p2 } = await open(b, { native: true, query: '?bot=70&auto' });
  const won = await p2.evaluate(async () => { for (let i = 0; i < 1500 && D.run.state === 'play'; i++) await new Promise((f) => requestAnimationFrame(f)); return { state: D.run.state, kinds: __calls.filter((c) => c[1] === 'haptic').map((c) => c[2].kind) }; });
  ok(won.state !== 'play', 'bot run ends (' + won.state + ')');
  ok(won.state !== 'won' || won.kinds.includes('win'), 'finish hole gives the success tap (' + [...new Set(won.kinds)].join(',') + ')');

  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  ok(net.length === 0, 'no network request (plays offline)' + (net.length ? ': ' + net.slice(0, 3).join(' ') : ''));

  // 2. plain browser: the shim stays out of the way
  const w = await open(b, { native: false });
  const plain = await w.p.evaluate(() => ({ native: __dApp.native, tilt: typeof window.__dTilt, set: Storage.prototype.setItem.toString().includes('[native code]') }));
  ok(!plain.native && plain.tilt === 'undefined' && plain.set, 'plain browser: no bridge, storage and tilt untouched');
  ok(w.errs.length === 0, 'plain browser: no page errors');

  await b.close();
  console.log(fails.length ? `\n${fails.length} check(s) failed` : '\nall checks passed');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
