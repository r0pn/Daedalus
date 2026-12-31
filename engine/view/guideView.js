// The painted guide, the frozen game's (groove/maze/src/guide.js, robert Dec 25-27): watch-dial numbers painted beside the holes in
// the order of the way to the goal, small, white paint on the wood; and on the first levels only, as a tutorial, one thin flowing
// white line from the start to the end hole (robert Dec 29: "we are missing the numbers on the boards and the line painted (first
// few levels only as tutorial)"; "painted numbers in order for each hole... the numbers should be small").
// Drawn once per board into a board-space canvas; the floor's material mixes it into the wood colour, so the paint takes the
// board's light and shadows. level.guide: 'line' (line and numbers), 'numbers' (default on bare wood), 'none'.
import * as THREE from 'three'; import { DIGITS, DIGIT_W } from './guideDigits.js'; import { route } from '../rules/route.js';
const K = 16, LINE = 0.85, GAP = 0.6, NUM0 = 5.4, SHY = 3.2; /* SHY: the line stops this far before every hole's edge (robert Dec 29: 'it should end before the holes') */ // px per mm; stroke mm; clear wood kept round holes, start and walls; digit cell mm (figures ~3 mm tall: 2 mm could not be read at phone size)
let img = null; const digits = () => img || (img = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = DIGITS; }));
function rdp(p, eps) { if (p.length < 3) return p.slice(); const [a, b] = [p[0], p[p.length - 1]]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; let dm = 0, im = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i][0] - a[0]) * dz - (p[i][1] - a[1]) * dx) / L; if (d > dm) { dm = d; im = i; } }
  return dm < eps ? [a, b] : rdp(p.slice(0, im + 1), eps).slice(0, -1).concat(rdp(p.slice(im), eps)); }
function chaikin(p, n) { for (let k = 0; k < n; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p[p.length - 1]); p = q; } return p; }


// wear (optional, the damage sandbox): { uniforms, head } where head declares `float gdWorn(vec2 boardMm, float fine)`: how much of the paint is gone there, 0..1
export function makeGuideView(mat, board, wear) {
  const mode = board.level.guide || 'numbers'; if (mode === 'none' || board.level.cover || board.floorName === 'ice' || typeof document === 'undefined') return null;
  const W = board.W, H = board.H, cv = document.createElement('canvas'); cv.width = Math.ceil(W * K); cv.height = Math.ceil(H * K);
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.premultiplyAlpha = true; tex.anisotropy = 4; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.colorSpace = THREE.NoColorSpace;
  const U = { uGuide: { value: tex }, uGuideT: { value: 1.1 }, ...(wear ? wear.uniforms : {}) }, before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGdP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGdP = (modelMatrix * vec4(transformed, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGdP; uniform sampler2D uGuide; uniform float uGuideT; float gGd = 0.; float gdN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }' + (wear ? '\n' + wear.head : ''))
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec4 gq = texture2D(uGuide, (vGdP + vec2(${(W / 2).toFixed(3)}, ${(H / 2).toFixed(3)})) / vec2(${W.toFixed(3)}, ${H.toFixed(3)})); float gaw = max(fwidth(gq.a), 1e-3), gaS = mix(gq.a, clamp((gq.a - .38) / gaw + .5, 0., 1.), smoothstep(.35, .12, gaw)); /* the ink edge re-sharpened where the picture is magnified */
          float ga = gaS * (1. - smoothstep(uGuideT - .012, uGuideT, gq.r / max(gq.a, .02) * 1.02)); /* the colour holds the paint order: it can be painted in along its way */
          ga *= .9 + .1 * gdN(vGdP * 3.); ${wear ? 'float gw = gdWorn(vGdP, gdN(vGdP * .35));' : 'float gw = 0.;'} ga *= 1. - smoothstep(.82, 1., gw); gGd = ga; /* worn by the ball: the paint fades lighter and lighter and only then goes (robert Dec 30: 'should not directly disappear but the color get more and more light before disappearing'); no flakes or patches */ diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2, .1, .05) * (.8 + .45 * gdN(vGdP * 1.7)) + vec3(.09, .1, .115) * smoothstep(.3, .75, gdN(vGdP * 1.2 + 7.)) * (.6 + .4 * gdN(vGdP * 7.)), vec3(.56, .42, .29) * (.92 + .1 * gdN(vGdP * 1.7)), .92 * smoothstep(0., .85, gw)), ga); } /* Mac on 1929: read as flat near-black marker with no glint. Seen from straight above, enamel mirrors only a few percent of the sky, so the shine is painted in: a pale sky sheen lying on the brown in patches, broken by brush drag, and gone where the paint sank dull. Being colour, it falls into shadow with the wood */ /* dark brown enamel, hand painted (robert Dec 29: 'dark brown glossy paint (with defects in the reflections)'; it was white). As a colour of the wood's own material it is lit and shaded like the board */`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, clamp(.1 + .5 * smoothstep(.45, .8, gdN(vGdP * 2.3)) + .25 * gdN(vGdP * 9.), .08, .9), gGd); /* glossy, with flaws: dull patches where the paint sank into the grain, fine brush drag */'); };
  mat.customProgramCacheKey = () => key + '|guide' + (wear ? 'w' : ''); mat.needsUpdate = true;
  const o = { W, H, drawLine: mode === 'line', holes: board.holes, walls: board.walls.filter((w) => !w.outer).map((w) => [w.x0, w.x1, w.z0, w.z1]), start: [board.start.x, board.start.z], R: board.ball.r,
    line: (board.level.line && board.level.line.map((p) => [p[0], p[1] * board.zs])) || route(board) };
  const NUM = NUM0 * Math.max(.55, Math.min(1, Math.pow(board.ball.r / 5.6, .6))); /* robert Dec 29: 'the numbers should scale down as well': with the ball, but never under 3 mm a figure cell (about 1.7 mm tall): smaller could not be read on the phone */
  digits().then((im) => { const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(K, 0, 0, K, W / 2 * K, H / 2 * K); // board mm, x right, z down the screen
  const pts = o.line ? chaikin(rdp(o.line, 2.5), 5) : []; 
  g.strokeStyle = '#fff'; g.lineWidth = LINE; g.lineCap = 'round'; g.lineJoin = 'round';
  /* the colour holds the paint order (0 at the start, 1 at the end), so the shader can paint the guide in stroke by stroke at level start */
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const LEN = cum[cum.length - 1] || 1, ord = t => { const v = Math.round(Math.min(1, t) * 250); return `rgb(${v},${v},${v})`; };
  if (o.drawLine) { /* robert Dec 29 7:28 PM: hand painted, dashed, a little wider, dark brown glossy paint. Dashes of uneven length, each a brush stroke: loaded and wide where the brush lands, thinner as it runs dry, never quite straight */
    let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, at = (d) => { let i = 1; while (i < pts.length - 1 && cum[i] < d) i++; const u = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i], nx = -(b[1] - a[1]), nz = b[0] - a[0], l = Math.hypot(nx, nz) || 1; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, nx / l, nz / l]; };
    for (let d = 2.5; d < LEN - 2;) { const len = 4.2 + 2.2 * rn(), wob = (rn() - .5) * .5, w0 = LINE * (.85 + .4 * rn()), n = Math.max(2, Math.ceil(len / .5)); g.strokeStyle = ord((d + len / 2) / LEN);
      for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, A = at(d + len * u0), B = at(d + len * u1), o0 = wob * Math.sin(u0 * 3.1) , o1 = wob * Math.sin(u1 * 3.1); if (o.holes.some((h) => Math.hypot(A[0] - h.x, A[1] - h.z) < h.r + SHY || Math.hypot(B[0] - h.x, B[1] - h.z) < h.r + SHY)) continue; g.lineWidth = w0 * (1.08 - .5 * u0 * u0) * (.9 + .2 * rn()); g.beginPath(); g.moveTo(A[0] + A[2] * o0, A[1] + A[3] * o0); g.lineTo(B[0] + B[2] * o1, B[1] + B[3] * o1); g.stroke(); }
      d += len + 2.4 + 1.2 * rn(); } }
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
  const put = []; /* where figures already stand: a later one keeps clear (Mac on 2143: '24' and '23' ran together as '2423') */
  (mode === 'none' ? [] : hs).forEach((h, n) => { /* a level that asks for no guide still gets its finish ring */
    const s = String(n + 1), tw0 = [...s].reduce((p, c) => p + DIGIT_W[+c] * NUM + .25, 0), Rn = h.r + GAP + NUM * 0.4 + 0.9; /* Mac on 1929: figures crowded their holes on L12 */ let best = null;
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, dx = Math.sin(a), dz = -Math.cos(a), x = h.x + dx * Rn, z = h.z + dz * Rn;
      if (Math.abs(x) > W / 2 - 4.4 || Math.abs(z) > H / 2 - 4.4 || /* Mac on 1915: figures crowded the frame on L8 and L12 */ wallD(x, z) < GAP + NUM * .4) continue;
      const dh = Math.min(...o.holes.filter(q => q !== h).map(q => Math.hypot(q.x - x, q.z - z) - q.r), 1e3); if (dh < GAP + NUM * .4) continue;
      if (put.some((q) => Math.abs(q[0] - x) < (q[2] + tw0) / 2 + .5 && Math.abs(q[1] - z) < NUM * .7)) continue;
      const sc = Math.min(lineD(x, z), 7.5) + Math.min(dh, 6); if (!best || sc > best[0] + 1e-6) best = [sc, a, x, z]; }
    if (!best) return; const [, a, x, z] = best; put.push([x, z, tw0]); const ws = [...s].map(c => DIGIT_W[+c] * NUM + .25), tw = ws.reduce((p, q) => p + q, 0);
    const tn = Math.min(1, cum[near(h)] / LEN + 0.02); g.save(); g.translate(x, z); /* Mac 1238: figures stand upright now (turned toward their hole, a 6 read as a 9) */ let cx = -tw / 2; // the figure's foot faces its hole, its head points away
    for (let i = 0; i < s.length; i++) { const d = +s[i]; g.drawImage(im, d * 128, 0, 128, 128, cx + ws[i] / 2 - NUM / 2, -NUM * .44, NUM, NUM); cx += ws[i]; } /* robert Dec 26: the five-times bold stroke smudged the figures; one clean stroke again */
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = ord(tn); g.fillRect(-tw, -NUM, tw * 2, NUM * 2); g.globalCompositeOperation = 'source-over'; /* the figure takes its hole's turn in the order */
    g.restore(); });
  // The finish ring: the same paint and the same brush as the line, in dashes round the end hole (robert Dec 30: 'circle around the end hole
  // should be the same dotted paint than on the board. it should never intersect with the wall'). A dash that would come near a wall, another
  // hole or the box side is not painted at all, so the ring is left open there, as a hand would leave it.
  { const e = o.holes.find((h) => h.end); if (e) { let sd = 11; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rs = Math.max(.28, Math.min(1, e.r / 6.3)), rad = e.r + Math.max(.55, 2.3 * rs) /* robert Dec 31: 'distance of dotted line to the hole should reduce as the hole diam reduces': the gap, the dashes and their spacing all go by the hole's own radius now (they went by the ball and stopped shrinking at 40%, so a 1.9 mm hole wore its ring half a hole away) */, lw = LINE * Math.max(.5, rs), keep = GAP * Math.max(.5, rs) + lw * .7;
    const near = (x, z) => Math.abs(x) > W / 2 - keep || Math.abs(z) > H / 2 - keep || o.walls.some(([x0, x1, z0, z1]) => x > x0 - keep && x < x1 + keep && z > z0 - keep && z < z1 + keep) || o.holes.some((h) => h !== e && Math.hypot(x - h.x, z - h.z) < h.r + keep);
    g.strokeStyle = ord(1); g.lineCap = 'round'; const dash = 3.4 * rs, gap = 1.9 * rs, nd = Math.max(5, Math.round(2 * Math.PI * rad / (dash + gap))), da = 2 * Math.PI / nd, a0 = rn() * 6.28;
    for (let k = 0; k < nd; k++) { const aa = a0 + k * da + (rn() - .5) * .06, span = da * dash / (dash + gap) * (.9 + .2 * rn()), n = Math.max(3, Math.ceil(span * rad / .4)), w0 = lw * (.85 + .4 * rn()), wob = (rn() - .5) * .35 * rs; let bad = false; const P = [];
      for (let i = 0; i <= n; i++) { const u = i / n, a = aa + span * u, rr = rad + wob * Math.sin(u * 3.1), x = e.x + Math.cos(a) * rr, z = e.z + Math.sin(a) * rr; if (near(x, z)) { bad = true; break; } P.push([x, z]); }
      if (bad) continue; for (let i = 0; i < n; i++) { const u = i / n; g.lineWidth = w0 * (1.08 - .5 * u * u) * (.9 + .2 * rn()); g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[i + 1][0], P[i + 1][1]); g.stroke(); } } } }
  // keep the paint on the wood: clear round every hole, under the ball's start, and along the walls
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (const h of o.holes) { g.beginPath(); g.arc(h.x, h.z, h.r + GAP, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.arc(o.start[0], o.start[1], o.R + GAP, 0, Math.PI * 2); g.fill();
  for (const [x0, x1, z0, z1] of o.walls) g.fillRect(x0 - GAP, z0 - GAP, x1 - x0 + 2 * GAP, z1 - z0 + 2 * GAP);
  g.globalCompositeOperation = 'source-over'; tex.needsUpdate = true;
  });
  return { paintIn(t) { U.uGuideT.value = t; }, clear() { tex.dispose(); } };
}
