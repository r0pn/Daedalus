// NOFILL=1 node map2.mjs OUT.png : top-down map of the mountain at L1 (10 cm), walls, chute, lip
import * as W from '/home/user/daedalus/pit/fall/world.js';
import fs from 'fs'; import { execSync } from 'child_process';
const n = 840, h = 42, st = 2 * h / n, o = {}, Y = new Float32Array(n * n), M = new Uint8Array(n * n);
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { W.sampleAt(-h + i * st, -h + j * st, 1, o); Y[j * n + i] = o.edge ? NaN : o.y; M[j * n + i] = o.mat; }
const out = Buffer.alloc(n * n * 3);
for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, q = k * 3; if (isNaN(Y[k])) { out[q] = 10; out[q + 1] = 12; out[q + 2] = 25; continue; }
  const gx = (Y[k + 1] - Y[k - 1]) / (2 * st), gz = (Y[k + n] - Y[k - n]) / (2 * st); const l = Math.hypot(gx, 1, gz); const d = Math.max(0, (gx * 0.62 + 0.45 + gz * 0.62) / (l * 1.0)); const sh = 0.3 + 0.7 * d;
  const m = M[k]; const c = m == 0 ? [230, 235, 245] : m == 1 ? [120, 105, 95] : m == 2 ? [150, 210, 240] : [245, 200, 120];
  out[q] = c[0] * sh; out[q + 1] = c[1] * sh; out[q + 2] = c[2] * sh; }
fs.writeFileSync('/tmp/pitwork/m.rgb', out);
execSync(`python3 -c "
from PIL import Image, ImageDraw; import math
im=Image.frombytes('RGB',(${n},${n}),open('/tmp/pitwork/m.rgb','rb').read()); d=ImageDraw.Draw(im)
a=${W.EXIT.a}; 
for r in range(0,44,4):
  x=${n/2}+math.sin(a)*r/${st}; y=${n/2}-math.cos(a)*r/${st}; d.ellipse([x-2,y-2,x+2,y+2],fill=(255,0,0))
im.save('${process.argv[2]}')"`);
