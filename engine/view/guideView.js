// The painted guide, the frozen game's (groove/maze/src/guide.js, robert Dec 25-27): watch-dial numbers painted beside the holes in
// the order of the way to the goal, small, white paint on the wood; and on the first levels only, as a tutorial, one thin flowing
// white line from the start to the end hole (robert Dec 29: "we are missing the numbers on the boards and the line painted (first
// few levels only as tutorial)"; "painted numbers in order for each hole... the numbers should be small").
// Drawn once per board into a board-space canvas; the floor's material mixes it into the wood colour, so the paint takes the
// board's light and shadows. level.guide: 'line' (line and numbers), 'numbers' (default on bare wood), 'none'.
import * as THREE from 'three'; import { DIGITS, DIGIT_W } from './guideDigits.js'; import { route } from '../rules/route.js';
const K = 16, LINE = 0.42, GAP = 0.6, NUM = 5.4; // px per mm; stroke mm; clear wood kept round holes, start and walls; digit cell mm (figures ~3 mm tall: 2 mm could not be read at phone size)
let img = null; const digits = () => img || (img = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = DIGITS; }));
function rdp(p, eps) { if (p.length < 3) return p.slice(); const [a, b] = [p[0], p[p.length - 1]]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; let dm = 0, im = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i][0] - a[0]) * dz - (p[i][1] - a[1]) * dx) / L; if (d > dm) { dm = d; im = i; } }
  return dm < eps ? [a, b] : rdp(p.slice(0, im + 1), eps).slice(0, -1).concat(rdp(p.slice(im), eps)); }
function chaikin(p, n) { for (let k = 0; k < n; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p[p.length - 1]); p = q; } return p; }


export function makeGuideView(mat, board) {
  const mode = board.level.guide || 'numbers'; if (mode === 'none' || board.level.cover || board.floorName === 'ice' || typeof document === 'undefined') return null;
  const W = board.W, H = board.H, cv = document.createElement('canvas'); cv.width = Math.ceil(W * K); cv.height = Math.ceil(H * K);
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.premultiplyAlpha = true; tex.anisotropy = 4; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.colorSpace = THREE.NoColorSpace;
  const U = { uGuide: { value: tex }, uGuideT: { value: 1.1 } }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGdP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGdP = (modelMatrix * vec4(transformed, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGdP; uniform sampler2D uGuide; uniform float uGuideT;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec4 gq = texture2D(uGuide, (vGdP + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)})); float gaw = max(fwidth(gq.a), 1e-3), gaS = mix(gq.a, clamp((gq.a - .38) / gaw + .5, 0., 1.), smoothstep(.35, .12, gaw)); /* the ink edge re-sharpened where the picture is magnified */
          float ga = gaS * (1. - smoothstep(uGuideT - .012, uGuideT, gq.r / max(gq.a, .02) * 1.02)); /* the colour holds the paint order: it can be painted in along its way */
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(2.1, 2.07, 1.98), ga); } /* white paint on the wood, lit and shaded like it. Above 1 because sunlit birch already sits near white */`); };
  mat.customProgramCacheKey = () => key + '|guide'; mat.needsUpdate = true;
  const o = { W, H, drawLine: mode === 'line', holes: board.holes, walls: board.walls.filter((w) => !w.outer).map((w) => [w.x0, w.x1, w.z0, w.z1]), start: [board.start.x, board.start.z], R: board.ball.r,
    line: (board.level.line && board.level.line.map((p) => [p[0], p[1] * board.zs])) || route(board) };
  digits().then((im) => { const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(K, 0, 0, K, W / 2 * K, H / 2 * K); // board mm, x right, z down the screen
  const pts = o.line ? chaikin(rdp(o.line, 2.5), 5) : []; 
  g.strokeStyle = '#fff'; g.lineWidth = LINE; g.lineCap = 'round'; g.lineJoin = 'round';
  /* the colour holds the paint order (0 at the start, 1 at the end), so the shader can paint the guide in stroke by stroke at level start */
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const LEN = cum[cum.length - 1] || 1, ord = t => { const v = Math.round(Math.min(1, t) * 250); return `rgb(${v},${v},${v})`; };
  if (o.drawLine) for (let i = 1; i < pts.length; i++) { g.strokeStyle = ord(cum[i] / LEN); g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
  // numbers: holes in the order the line passes them, each on the side of its hole with the most room
  const near = h => { let b = 1e9, j = 0; pts.forEach(([x, z], i) => { const d = (x - h.x) ** 2 + (z - h.z) ** 2; if (d < b) { b = d; j = i; } }); return j; };
  // robert Dec 26: the numbers always count toward the goal. Order = walking distance to the end hole round the walls (farthest is 1), so a
  // hole the line never passes still gets its place in the run (nearest-point-on-the-line ordering looked random on L2)
  const GD = (() => { const nx = Math.ceil(W) + 1, nz = Math.ceil(H) + 1, D = new Float32Array(nx * nz).fill(1e9), bl = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = i - W / 2, z = j - H / 2; for (const w of o.walls) if (x > w[0] - 1 && x < w[1] + 1 && z > w[2] - 1 && z < w[3] + 1) bl[j * nx + i] = 1; }
    const e = o.holes.find(h => h.end) || o.holes[o.holes.length - 1], q = [], ci = i => Math.max(0, Math.min(nx - 1, Math.round(i + W / 2))), cj = j => Math.max(0, Math.min(nz - 1, Math.round(j + H / 2)));
    const s0 = cj(e.z) * nx + ci(e.x); D[s0] = 0; q.push(s0); const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    for (let k = 0; k < 6; k++) { let ch = false; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * nx + i; if (bl[p] && p !== s0) continue; let m = D[p]; for (const [a, b, c] of NB) { const ii = i - a, jj = j - b; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const v = D[jj * nx + ii] + c; if (v < m) m = v; } if (m < D[p]) { D[p] = m; ch = true; } }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const p = j * nx + i; if (bl[p] && p !== s0) continue; let m = D[p]; for (const [a, b, c] of NB) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const v = D[jj * nx + ii] + c; if (v < m) m = v; } if (m < D[p]) { D[p] = m; ch = true; } } if (!ch) break; }
    return h => D[cj(h.z) * nx + ci(h.x)]; })();
  const hs = o.holes.filter(h => !h.end).map(h => { const j = near(h), d = pts.length ? Math.hypot(pts[j][0] - h.x, pts[j][1] - h.z) : 1e9; return [d < h.r + 24 ? cum[j] : LEN - GD(h), h]; }).sort((a, b) => a[0] - b[0]).map(e => e[1]); /* Mac 1238: on L6 the hole labelled 6 came right after 2. Holes the line passes go in the order you pass them; the others by walking distance to the goal */
  const wallD = (x, z) => Math.min(...o.walls.map(([x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0))), 1e3);
  const lineD = (x, z) => { let b = 1e9; for (const [px, pz] of pts) b = Math.min(b, Math.hypot(px - x, pz - z)); return b; };
  hs.forEach((h, n) => {
    const s = String(n + 1), Rn = h.r + GAP + NUM * 0.4; let best = null;
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, dx = Math.sin(a), dz = -Math.cos(a), x = h.x + dx * Rn, z = h.z + dz * Rn;
      if (Math.abs(x) > W / 2 - 3.4 || Math.abs(z) > H / 2 - 3.4 || /* Mac on 1915: figures crowded the frame on L8 and L12 */ wallD(x, z) < GAP + NUM * .4) continue;
      const dh = Math.min(...o.holes.filter(q => q !== h).map(q => Math.hypot(q.x - x, q.z - z) - q.r), 1e3); if (dh < GAP + NUM * .4) continue;
      const sc = Math.min(lineD(x, z), 7.5) + Math.min(dh, 6); if (!best || sc > best[0] + 1e-6) best = [sc, a, x, z]; }
    if (!best) return; const [, a, x, z] = best, ws = [...s].map(c => DIGIT_W[+c] * NUM + .25), tw = ws.reduce((p, q) => p + q, 0);
    const tn = Math.min(1, cum[near(h)] / LEN + 0.02); g.save(); g.translate(x, z); /* Mac 1238: figures stand upright now (turned toward their hole, a 6 read as a 9) */ let cx = -tw / 2; // the figure's foot faces its hole, its head points away
    for (let i = 0; i < s.length; i++) { const d = +s[i]; g.drawImage(im, d * 128, 0, 128, 128, cx + ws[i] / 2 - NUM / 2, -NUM * .44, NUM, NUM); cx += ws[i]; } /* robert Dec 26: the five-times bold stroke smudged the figures; one clean stroke again */
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = ord(tn); g.fillRect(-tw, -NUM, tw * 2, NUM * 2); g.globalCompositeOperation = 'source-over'; /* the figure takes its hole's turn in the order */
    g.restore(); });
  // keep the paint on the wood: clear round every hole, under the ball's start, and along the walls
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (const h of o.holes) { g.beginPath(); g.arc(h.x, h.z, h.r + GAP, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.arc(o.start[0], o.start[1], o.R + GAP, 0, Math.PI * 2); g.fill();
  for (const [x0, x1, z0, z1] of o.walls) g.fillRect(x0 - GAP, z0 - GAP, x1 - x0 + 2 * GAP, z1 - z0 + 2 * GAP);
  g.globalCompositeOperation = 'source-over'; tex.needsUpdate = true;
  });
  return { paintIn(t) { U.uGuideT.value = t; }, clear() { tex.dispose(); } };
}
