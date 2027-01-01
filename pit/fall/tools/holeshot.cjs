const { chromium } = require('playwright');
(async () => {
  const [,, file, out] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 679 } });
  p.on('pageerror', (e) => console.log('ERR ' + e.message));
  await p.goto('file://' + file + '?manual&bot=road'); await p.waitForFunction(() => window.P, null, { timeout: 120000 });
  const shots = [];
  for (let k = 0; k < 200; k++) { const s = await p.evaluate(() => { for (let i = 0; i < 120; i++) { P.steps(1); if (P.run.state === 'done' || P.run.stage === 'hole') break; } return P.run.stage + ' ' + P.run.t.toFixed(2); });
    if (s.startsWith('funnel') && k % 6 === 0) { await p.evaluate(() => { for (let i = 0; i < 20; i++) P.draw(1 / 60); }); shots.push(await p.screenshot()); }
    if (s.startsWith('hole')) { for (let j = 0; j < 3; j++) { await p.evaluate(() => { for (let i = 0; i < 48; i++) P.steps(1); for (let i = 0; i < 10; i++) P.draw(1 / 60); }); shots.push(await p.screenshot()); } console.log(s); break; } }
  require('fs').writeFileSync('/tmp/pitwork/_s.json', JSON.stringify(shots.slice(-6).map((s) => s.toString('base64'))));
  require('child_process').execSync(`python3 -c "
import json,base64,io
from PIL import Image
L=json.load(open('/tmp/pitwork/_s.json')); ims=[Image.open(io.BytesIO(base64.b64decode(s))) for s in L]
o=Image.new('RGB',(sum(i.width for i in ims)+10*len(ims),ims[0].height),(20,20,20)); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width+10
o.save('${out}',quality=80)"`);
  await b.close();
})();
