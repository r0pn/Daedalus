#!/usr/bin/env python3
# Puddle shapes from picture pairs. For each N: assets/puddles-src/N-col.(jpg|png) = the dry carved hollow from straight above,
# N-h.(jpg|png) = its height (white = board surface, black = deepest), same framing. Writes assets/puddle-N-col.jpg and
# assets/puddle-N-h.jpg (512 px, for the picture) and matter/puddleShapes.js (64 x 64 heights, for the rules: no image is read there).
import base64, glob, os, re, sys
from PIL import Image, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = os.path.join(D, 'assets', 'puddles-src'); out = []
ns = sorted({int(m.group(1)) for f in glob.glob(os.path.join(src, '*-col.*')) if (m := re.match(r'(\d+)-col\.', os.path.basename(f)))})
for n in ns:
    col = Image.open(glob.glob(os.path.join(src, f'{n}-col.*'))[0]).convert('RGB').resize((512, 512), Image.LANCZOS)
    h = Image.open(glob.glob(os.path.join(src, f'{n}-h.*'))[0]).convert('L').resize((512, 512), Image.LANCZOS)
    lo, hi = h.getextrema(); h = h.point(lambda v: 255 if hi <= lo else max(0, min(255, round((v - lo) * 255 / (hi - lo)))))  # full range: surface 255, deepest 0
    col.save(os.path.join(D, 'assets', f'puddle-{n}-col.jpg'), quality=88); h.save(os.path.join(D, 'assets', f'puddle-{n}-h.jpg'), quality=92)
    s = h.filter(ImageFilter.GaussianBlur(3)).resize((64, 64), Image.LANCZOS); px = bytearray(s.tobytes())
    for i in range(64):  # the border is board surface, whatever the picture says there
        for j in (0, 63): px[j * 64 + i] = 255; px[i * 64 + j] = 255
    out.append((n, base64.b64encode(bytes(px)).decode()))
with open(os.path.join(D, 'matter', 'puddleShapes.js'), 'w') as f:
    f.write('// Made by tools/puddles.py from the height maps in assets/puddles-src: do not edit. 64 x 64 heights per shape, 255 = board surface, 0 = deepest.\n')
    f.write('const B = {' + ', '.join(f"{n}: '{b}'" for n, b in out) + '};\n')
    f.write("const dec = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };\n")
    f.write('export const SHAPES = {}; for (const k of Object.keys(B)) SHAPES[k] = dec(B[k]);\n')
    f.write('// how deep the shape is at (u, v) in its square (0..1 each way): 0 at the surface, 1 at the deepest point\n')
    f.write('export function shapeDepth(k, u, v) { const a = SHAPES[k]; if (!a || u <= 0 || v <= 0 || u >= 1 || v >= 1) return 0; const x = u * 63, y = v * 63, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, g = (p, q) => a[Math.min(63, q) * 64 + Math.min(63, p)]; return 1 - ((g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy) / 255; }\n')
print('shapes', ns)
