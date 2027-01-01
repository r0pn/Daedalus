// Camera check (Mac found NaN after Again, Dec 31). Usage: node pit/again.cjs BUILD.html. Mac repro: orbit bot, Again four times with 2/8/2/8 s waits (run in steps), plus a finished untouched ride then Again; camera must stay finite
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 } });
  await p.goto('file://' + process.argv[2] + '?manual&auto');
  await p.waitForFunction(() => window.P);
  const r = await p.evaluate(() => { const out = []; document.getElementById('start').style.display = 'none';
    const ride = (bot, s) => { P.setBot(bot); const n = Math.round(s * 240); for (let i = 0; i < n; i += 4) { P.steps(4); if (i % 16 === 0) P.draw(16 / 240); } const c = P.view.camera.position; out.push([bot, s, P.phase, P.run.stage, P.run.state, c.y.toFixed(3), Number.isFinite(c.x + c.y + c.z) && Number.isFinite(P.stage.camera.position.y)]); };
    for (const s of [2, 8, 2, 8, 20]) { P.again(); ride('around', s); }
    P.again(); ride('untouched', 12); P.again(); ride('untouched', 1); for (const e of ['far', 'close']) { P.setEye(e); P.again(); ride('straight', 6); P.again(); ride('straight', 1); }
    return out; });
  console.log(r.map((x) => x.join(' ')).join('\n')); console.log(r.every((x) => x[6]) ? 'PASS camera finite' : 'FAIL camera NaN');
  await b.close();
})();
