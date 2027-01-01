// Fill the mountain's hollows (robert Dec 31 / Jan 1: the ball "gets total stuck"). Noise makes closed basins at every size; a real mountain
// drains. The big ones are found here, once, on a 96 mm copy of the whole mountain (gullies, crags, boulders, snow): Priority-Flood with a
// whisker of fall (Barnes 2014) gives each hollow the level its drift fills it to. Written to fill.js as the fill depth (it fades to nothing over one 96 mm cell at a hollow's rim, so no step) (the tiles fill the small hollows themselves). Run by build.sh when world.js has changed. Usage: NOFILL=1 node floodgen.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { MT, EDGE, sampleAt } from './world.js';
const GRAIN = 0.01, FS = +(process.env.FS || 0.048), N = Math.round(2 * EDGE / FS) + 1, BASE = MT.top - MT.H - 3;
if (!isMainThread) {
  const { j0, j1 } = workerData, out = new Float32Array((j1 - j0) * N), o = {};
  for (let j = j0; j < j1; j++) for (let i = 0; i < N; i++) { sampleAt(-EDGE + i * FS, -EDGE + j * FS, 2, o); out[(j - j0) * N + i] = o.edge ? -1e9 : o.y; }
  parentPort.postMessage(out, [out.buffer]);
} else {
  const t0 = Date.now(), W = 4, S = new Float32Array(N * N), band = Math.ceil(N / W);
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((res) => { const j0 = w * band, j1 = Math.min(N, j0 + band);
    const wk = new Worker(new URL(import.meta.url), { workerData: { j0, j1 } }); wk.once('message', (a) => { S.set(a, j0 * N); wk.terminate(); res(); }); })));
  { // the tiles pack every hollow narrower than ~19 cm to its lips (a closing, world.js makeTile): do the same here first, or a narrow outlet
    // the tiles close seals a basin this flood thinks drains (Jan 1: balls held behind 5 cm lips)
    const R = Math.max(1, Math.round(0.096 / FS)), A = new Float32Array(N * N), B = new Float32Array(N * N);
    const pass = (src, dst, mx) => { const L = new Float32Array(N); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { let m = mx ? -1e9 : 1e9; for (let d = -R; d <= R; d++) { const x = i + d; if (x < 0 || x >= N) continue; const v = src[j * N + x]; if (mx ? v > m : v < m) m = v; } L[i] = m; } for (let i = 0; i < N; i++) dst[i * N + j] = L[i]; } };
    const KR = 0.052, RR = (k) => KR * Math.hypot(-EDGE + (k % N) * FS, -EDGE + Math.floor(k / N) * FS); /* tipped outward, as the tiles do */
    const T = new Float32Array(N * N); for (let k = 0; k < N * N; k++) T[k] = S[k] > -1e8 ? S[k] + RR(k) : -1e9;
    pass(T, A, true); pass(A, B, true); pass(B, A, false); pass(A, B, false);
    for (let k = 0; k < N * N; k++) if (S[k] > -1e8 && B[k] - RR(k) > S[k]) S[k] = B[k] - RR(k); }
  const H = S.slice(), done = new Uint8Array(N * N), EPS = FS * Math.tan(+(process.env.DEG || 2.5) * Math.PI / 180);
  let hk = new Int32Array(1 << 16), hn = 0; const push = (k) => { if (hn >= hk.length) { const b = new Int32Array(hk.length * 2); b.set(hk); hk = b; } let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (S[hk[p]] <= S[k]) break; hk[i] = hk[p]; i = p; } hk[i] = k; };
  const pop = () => { const top = hk[0], last = hk[--hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && S[hk[c + 1]] < S[hk[c]]) c++; if (S[hk[c]] >= S[last]) break; hk[i] = hk[c]; i = c; } hk[i] = last; return top; };

  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (S[k] > -1e8) continue; done[k] = 1;
    if ((i > 0 && S[k - 1] > -1e8) || (i < N - 1 && S[k + 1] > -1e8) || (j > 0 && S[k - N] > -1e8) || (j < N - 1 && S[k + N] > -1e8)) push(k); }
  const nb = [1, -1, N, -N];
  while (hn > 0) { const c = pop(); /* all through the heap: a FIFO pit queue with a fall on it climbed along contours and drowned whole slopes */
    for (let q = 0; q < 4; q++) { const k = c + nb[q]; if (k < 0 || k >= N * N || done[k]) continue; done[k] = 1;
      const lo = S[c] < -1e8 ? -1e9 : S[c] + EPS; if (S[k] < lo) S[k] = lo; push(k); } }
  // encode: filled surface in mm above BASE where filled by more than 2 mm, else 0; zero runs packed
  // keep the filled level where a node is filled, and carry it one node past the rim (so the level meets the slope instead of stopping short)
  const q = new Uint16Array(N * N); let nf = 0, big = 0; const filled = (k) => H[k] > -1e8 && S[k] - H[k] > 0.002;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (H[k] < -1e8) continue; let L = -1e9;
    if (filled(k)) { L = S[k]; nf++; if (S[k] - H[k] > 0.1) big++; } else for (const d of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) if (filled(k + d)) L = Math.max(L, S[k + d]);
    if (L > -1e8) q[k] = Math.max(1, Math.min(65535, Math.round((L + GRAIN - BASE) * 1000))); } // + the grain this grid can't see (a 6 mm bump on the spill point held balls)
  if (process.env.BANDS) { let ln = ''; for (let r = 0; r <= 40; r += 2) { const i = Math.round((MT.x + EDGE) / FS), j = Math.round((MT.z - r + EDGE) / FS), k = j * N + i; ln += (H[k] < -1e8 ? 'E' : (H[k] - MT.top).toFixed(2) + '/' + ((S[k] - H[k]) * 100).toFixed(0)) + ' '; } console.log(ln); const b = new Array(12).fill(0), t = new Array(12).fill(0); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (H[k] < -1e8) continue; const r = Math.hypot(-EDGE + i * FS - MT.x, -EDGE + j * FS - MT.z), bi = Math.min(11, Math.floor(r / 4)); t[bi]++; if (S[k] - H[k] > 0.1) b[bi]++; } console.log(b.map((v, i) => (i * 4) + 'm:' + Math.round(100 * v / (t[i] || 1)) + '%').join(' ')); }
  const runs = []; for (let k = 0; k < N * N;) { if (q[k] === 0) { let r = 0; while (k < N * N && q[k] === 0 && r < 65535) { r++; k++; } runs.push(0, r); } else { runs.push(q[k]); k++; } }
  const buf = Buffer.from(new Uint16Array(runs).buffer);
  writeFileSync(new URL('./fill.js', import.meta.url), `// written by floodgen.mjs: the level drifted snow fills each big hollow to (mm above ${BASE.toFixed(3)} m), carried one node past its rim, 96 mm grid, zero runs packed\nexport const FILL = { n: ${N}, s: ${FS}, base: ${BASE}, data: '${buf.toString('base64')}' };\n`);
  console.log(JSON.stringify({ n: N, filledPct: +(nf / (N * N) * 100).toFixed(1), deeper10cm: big, bytes: buf.length, secs: (Date.now() - t0) / 1000 }));
}
