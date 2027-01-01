// node tools/slope.mjs OUT.png : top-down slope map of the ridden ground (fills included) at 12 cm: red = flatter than 6%, with rings every 5 m
import * as W from '../world.js';
import fs from 'fs'; import { execSync } from 'child_process';
const n = 700, h = 42, st = 2 * h / n, o = {}, Y = new Float32Array(n * n);
let t0 = Date.now();
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { W.sampleAt(-h + i * st, -h + j * st, 2, o); Y[j * n + i] = o.edge ? NaN : o.y; }
console.log('sampleAt L2 us', (Date.now() - t0) * 1000 / n / n);
const out = Buffer.alloc(n * n * 3); let flat = 0, all = 0; const ring = new Float64Array(9), ringN = new Float64Array(9);
for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, q = k * 3; if (isNaN(Y[k]) || isNaN(Y[k + 1]) || isNaN(Y[k - 1]) || isNaN(Y[k + n]) || isNaN(Y[k - n])) { out[q] = 10; out[q + 1] = 12; out[q + 2] = 25; continue; }
  const gx = (Y[k + 1] - Y[k - 1]) / (2 * st), gz = (Y[k + n] - Y[k - n]) / (2 * st), s = Math.hypot(gx, gz); all++; const r = Math.hypot(-h + i * st, -h + j * st), ri = Math.min(8, Math.floor(r / 5)); ringN[ri]++;
  if (s < 0.06) { flat++; ring[ri]++; out[q] = 255; out[q + 1] = 40; out[q + 2] = 40; } else if (s < 0.12) { out[q] = 255; out[q + 1] = 180; out[q + 2] = 60; } else { const v = Math.min(255, 60 + s * 250); out[q] = v * 0.6; out[q + 1] = v * 0.7; out[q + 2] = v; } }
console.log('flat <6%:', (100 * flat / all).toFixed(1) + '%', 'by 5 m ring:', Array.from(ring).map((v, i) => (100 * v / Math.max(1, ringN[i])).toFixed(0)).join(' '));
fs.writeFileSync('/tmp/pitwork/s.rgb', out);
execSync(`python3 -I -c "
from PIL import Image, ImageDraw; import math
im=Image.frombytes('RGB',(${n},${n}),open('/tmp/pitwork/s.rgb','rb').read()); d=ImageDraw.Draw(im)
a=${W.EXIT.a}
for r in range(5,45,5): d.ellipse([${n/2}-r/${st},${n/2}-r/${st},${n/2}+r/${st},${n/2}+r/${st}],outline=(90,90,90))
x=${n/2}+math.sin(a)*${W.RL}/${st}; y=${n/2}-math.cos(a)*${W.RL}/${st}; d.ellipse([x-5,y-5,x+5,y+5],outline=(0,255,0),width=2)
im.save('${process.argv[2]}')"`);
