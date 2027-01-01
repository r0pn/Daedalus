// node fshot2.cjs BUILD OUT.jpg : jump to the lip, fall into the funnel, stills
const { chromium } = require('playwright');
(async () => {
  const [,, file, out] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('ERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ' + m.text().slice(0, 300)); });
  await p.goto('file://' + file + '?manual&bot=straight');
  await p.waitForFunction(() => window.P, null, { timeout: 120000 });
  // run the board and the dark fall until landed on the mountain
  console.log(await p.evaluate(() => { for (let i = 0; i < 240 * 60 && !(P.phase === 'pit' && P.run.stage === 'mountain' && P.run.landed); i += 4) { P.steps(4); if (i % 64 === 0) P.draw(16 / 240); } return P.phase + ' ' + P.run.stage; }));
  // teleport to the lip and leave it
  console.log(await p.evaluate(() => { const r = P.run, [x, z] = P.exitPoint(0.2); r.p.x = x; r.p.z = z; r.p.y = P.MT.top - P.MT.H - 0.7; r.v.x = Math.sin(P.EXIT.a) * 1.2; r.v.y = 0; r.v.z = -Math.cos(P.EXIT.a) * 1.2; r.stage = 'sky'; r.exitOK = true; r.edgeT = r.t; r.onGround = false; return 'ok ' + JSON.stringify(P.FN); }));
  const shots = []; let t = 0;
  for (const T of [3.0, 6.5, 9, 14]) {
    const info = await p.evaluate(([dt]) => { const n = Math.round(dt * 240); for (let i = 0; i < n; i += 4) { P.steps(4); if (i % 16 === 0) P.draw(16 / 240); } P.draw(1 / 60); const r = P.run; return r.stage + ' y' + (r.p.y - P.FN.top).toFixed(2) + ' r' + Math.hypot(r.p.x - P.FN.x, r.p.z - P.FN.z).toFixed(2) + ' v' + r.speed.toFixed(2); }, [T - t]); t = T;
    console.log(T, info); shots.push(await p.screenshot({ timeout: 120000 })); if (T === 14) { await p.evaluate(() => { P.view.eye.mode = 'far'; for (let i = 0; i < 60; i++) P.draw(1 / 60); }); shots.push(await p.screenshot({ timeout: 120000 })); }
  }
  await b.close();
  require('fs').writeFileSync('/tmp/pitwork/_s.json', JSON.stringify(shots.map((s) => s.toString('base64'))));
  require('child_process').execSync(`python3 -c "
import json,base64,io
from PIL import Image
L=json.load(open('/tmp/pitwork/_s.json')); ims=[Image.open(io.BytesIO(base64.b64decode(s))) for s in L]
o=Image.new('RGB',(sum(i.width for i in ims)+10*len(ims),ims[0].height),(20,20,20)); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width+10
o.save('${out}',quality=85)"`);
})();
