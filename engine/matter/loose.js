// Sand, snow and mud as a real layer lying on the board. These are the frozen game's own rules and numbers
// (groove/maze loose.js at maze-1227-1527, the work robert approved), moved over whole; only the drawing was split off
// into view/looseView.js, and its dice are now its own (seeded), so the same run always falls the same way.
// One grid over the whole board. The ball sinks into the layer and packs a floor under it (K), the matter above its lower
// surface is pushed into a ring that follows its velocity, and wherever a pile is steeper than its angle of rest it slides
// back. Mud oozes flat over time, snow keeps falling and fills the hollows first, sand pours into the holes over their
// rims. Physics and picture read the same grid. Units: mm, board frame (x across, z along, y up), the board's centre at 0.
import { MAT } from '../core/materials.js';
const OLDBANK = false;

// one rule, three materials (dry-base W.MATS, scaled to the 11.2 mm maze ball). Only these numbers change:
//   depth mm poured; film mm the ball can never push away; sink share of R the ball sinks into fresh matter;
//   crumble how fast a rut's rim sags to its neighbours' level as the ball passes (0 = a clean cut);
//   compact share of the scraped matter that packs instead of being pushed aside; repose deg; firm extra deg where packed;
//   ooze mm2/s flattening; fall mm/s snowfall
export const LOOSE_MATS = [
  { name: 'snow', crumble: 0.15, depth: 3.0, film: 0.15, sink: 0.3, compact: 0.6, repose: 42, firm: 18, ooze: 0, fall: 0.05, /* robert Dec 25: the fall visibly refills the grooves you carved */ blow: 0.6, col: [.93, .95, .98], pk: [.80, .85, .92], ch: [.90, .92, .96], rough: [.86, .62, .9] }, /* packed snow .45 -> .62: at .45 a track mirrored the sky like ice or water on the phone (robert on 1508) */
  { name: 'mud', crumble: 0.25, depth: 2.2, film: 0.3, sink: 0.38, compact: 0.25, repose: 30, firm: 10, ooze: 0.15, /* robert Dec 26: no carvings visible in the mud. Deeper press (.25 -> .38) and slower ooze (0.9 -> 0.15 mm2/s: a rut lasts about a minute, was ~10 s) */ fall: 0, col: [.52, .45, .37], pk: [.40, .325, .25], ch: [.58, .50, .41], /* robert Dec 27 (item 42): too grey, the trail looked like the top: warmer earth brown (not chocolate), the trail darker, wetter and smoother */ grey: { col: [.50, .48, .45], pk: [.45, .43, .405], ch: [.57, .56, .53] }, rough: [.72, .45, .88], old: { col: [.53, .52, .465], pk: [.50, .475, .415] /* .56 .535 .47 read lighter than the mud and silvery on a real graphics card (Mac check of 1233) */ /* Dec 28 robert: 'i don't like the carved trails that dark in comparison to the top'. Measured on level 19: the trail showed at 48% of the top's screen brightness, because the top is lifted by his mud texture and the flat pressed trail is not. Tuned by eye beside the old build: clearly a trail, a shade under the top, never a dark band (was .44 .43 .385) */, ch: [.56, .55, .49], rough: [.6, .3, .8] } /* bluish on paper: the box's warm sun turns it into the reference's grey-brown on screen */ /* robert Dec 24 night: ruts too chocolate, use his reference (muddy-path mean .38/.33/.27): the track keeps the mud's colour, only a touch darker and wetter */ /* robert's mud references (muddy path, mud and water renders): grey-brown, matte crust, wet only in the ruts and pools; was red-brown and glossy = melted chocolate */ },
  { name: 'sand', crumble: 1, depth: 2.6, film: 0.08, sink: 0.16, /* Dec 26: shallower press = narrower rut (was .22) */ compact: 0.12, repose: 33, firm: 0, ooze: 0, fall: 0, drain: 2.5, /* Mac 1340: the pour ran (~7 mm3/s a hole) but too slowly to see anything change in 20 s; 5x now, a cone shows within seconds */ blow: 1, col: [.83, .71, .50], pk: [.70, .58, .40], ch: [.86, .75, .55], rough: [.92, .6, .95] },
  // wet paint (levels 13 to 15): a thin, stiff skin over the board that the ball carves down to a scraped film and shoves into sharp lips.
  // Its colour and its knife relief come from the level's paint bake (relief = extra depth in mm at the bake's highest stroke)
  { name: 'paint', depth: 0.35, relief: 1.0, film: 0.03, sink: 0.15, compact: 0.15, repose: 62, firm: 12, ooze: 0, fall: 0, col: [1, 1, 1], pk: [.86, .86, .86], ch: [1, 1, 1], rough: [.32, .16, .42] },
];
const KIND = { snow: 0, mud: 1, sand: 2, paintWet: 3 };
const hs = (i, j, s) => { let x = Math.imul(i * 374761393 + j * 668265263 + s * 1442695041, 1274126177); x ^= x >>> 13; x = Math.imul(x, 1103515245); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const vn = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return (hs(i, j, s) * (1 - ux) + hs(i + 1, j, s) * ux) * (1 - uz) + (hs(i, j + 1, s) * (1 - ux) + hs(i + 1, j + 1, s) * ux) * uz; };
const fbm = (x, z, s) => vn(x, z, s) * 0.55 + vn(x * 2.1, z * 2.1, s + 7) * 0.3 + vn(x * 4.3, z * 4.3, s + 13) * 0.15;

export const MUDNEW = false; /* the live game ran the first mud (the newer one stayed behind a switch) */
function makeGrid(W, H, R, seed) {
  let rs = (seed >>> 0) || 1; const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs / 4294967296; }; /* its own dice: the same run always falls the same way (records replay) */
  if (!MUDNEW && LOOSE_MATS[1].old) Object.assign(LOOSE_MATS[1], LOOSE_MATS[1].old);
  const h = 0.4, NX = Math.round(W / h), NZ = Math.round(H / h), NN = NX * NZ;
  const MB = new Float32Array(NN); // material, blurred over a few cells: the picture blends across a patch edge instead of stepping cell by cell
  const S = new Float32Array(NN), P = new Float32Array(NN), D = new Float32Array(NN), K = new Float32Array(NN), M = new Uint8Array(NN), X = new Uint8Array(NN); // X: no matter here (holes, under walls)
  const tdata = new Float32Array(NN * 4);
  const DU = new Float32Array(NN); /* the dunes alone, mm: the slow swells of the pour, kept apart so the ball can feel their slope without feeling its own rut or a hole's lip */
  const WX2 = NX * 2, WZ2 = NZ * 2, WT = new Uint8Array(WX2 * WZ2); /* the wet map: every raindrop darkens the sand where it lands (robert's old rain, demo2) */
  const O = { gx: 0, gz: 0, drained: [], on: false, NX, NZ, h, S, P, D, K, M, X, MB, WT, tdata, W, H, R, NN, WX2, WZ2, wDirty: false, upload() {}, build() {}, clear() {}, dirty: [NZ, -1], mesh: null, flakes: null, drift: null, fallJ: 0, oozeJ: 0, moved: 0, rims: [], flow: [], holeI: 0, rain: 0, wet: 0, wind: 0, windJ: 0, hits: 0, hot: [NX, -1, NZ, -1] /* the cells the ball's own press changed since the picture last looked (i0, i1, j0, j1): the picture redoes that patch at once and the rest at leisure (view/looseView.js) */ };
  const ci = (x) => (x + W / 2) / h - 0.5, cj = (z) => (z + H / 2) / h - 0.5;
  const mark = (j0, j1) => { O.dirty[0] = Math.min(O.dirty[0], j0); O.dirty[1] = Math.max(O.dirty[1], j1); };
  const mat = (q) => LOOSE_MATS[M[q]];
  /* the mud's puddles (robert Dec 24 night: rolling in water should feel like water): the same mask as the shader's lzPd, ported to JS */
  const F = Math.fround, fr = (v) => F(v - Math.floor(v)), h21 = (x, y) => { let px = fr(F(F(x) * F(123.34))), py = fr(F(F(y) * F(456.21))); const d = F(F(px * F(px + F(45.32))) + F(py * F(py + F(45.32)))); px = F(px + d); py = F(py + d); return fr(F(px * py)); }; /* float32 like the GPU: in doubles the hash lands elsewhere */
  const n2 = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1); return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy; };
  const fbm2 = (x, y) => { let a = .5, s = 0; for (let k = 0; k < 4; k++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 17.1; a *= .5; } return s; };
  const PDc = new Float32Array(NN).fill(-1); let pudH = [];
  const pud = (x, z) => { const hv = fbm2((-.5 * x + .87 * z) * .045 + 17, (-.87 * x - .5 * z) * .045 + 17) + .04 * n2(x * .8, z * .8); const t = Math.min(1, Math.max(0, (.38 - hv) / .07)); let rim = 9; for (const o of pudH) rim = Math.min(rim, Math.hypot(x - o.x, z - o.z) - o.r); const u = Math.min(1, Math.max(0, (rim - 2.5) / 2.5)); return t * t * (3 - 2 * t) * u * u * (3 - 2 * u); }; /* same hole margin as the picture */
  const pudQ = (q) => { if (MUDNEW || M[q] !== 1) return 0; if (PDc[q] < 0) { const i = q % NX, j = (q - i) / NX; PDc[q] = pud((i + .5) * h - W / 2, (j + .5) * h - H / 2); } return PDc[q]; };

  // the level: pour the base material, patches of another (zones: [x, z, r, 'mud'|'snow'|'sand']), keep holes and walls bare
  // the dunes' slope under a point (rise per mm, x and z), read 2 mm either side; nothing where the ball has packed the sand flat
  const duS = [0, 0]; O.dune = (x, z) => { const i = Math.round(ci(x)), j = Math.round(cj(z)); if (i < 6 || j < 6 || i >= NX - 6 || j >= NZ - 6) return null; const q = j * NX + i; if (M[q] !== 2 || X[q]) return null; duS[0] = (DU[q + 5] - DU[q - 5]) / (10 * h); duS[1] = (DU[q + 5 * NX] - DU[q - 5 * NX]) / (10 * h); return duS; };
  O.setup = (kind, zones, holes, walls, saved, hAt, opt = {}) => { PDc.fill(-1); pudH = (holes || []).slice();
    O.drop(); O.on = kind in KIND; if (!O.on) return; O.nh = holes.length;
    const sd = Math.abs(holes.reduce((t, o) => t + o.x * 7.3 + o.z * 3.1 + o.r * 11, 0) + walls.reduce((t, w) => t + w[0] * 1.7 + w[2] * 2.9, 0)) % 97;
    const k0 = KIND[kind]; O.cap = LOOSE_MATS[k0].depth * (k0 === 0 ? opt.depthK || 1 : 1) * 1.35;
    const kept = opt.pour && opt.pour.M.length === NN && opt.pour; /* a new try on the same board: the first pour is laid back as it fell, not poured again (pouring took 50 to 70 ms, a hitch at every retry) */
    if (kept) { S.set(kept.S); K.set(kept.K); M.set(kept.M); X.set(kept.X); MB.set(kept.MB); DU.set(kept.DU); if (kept.P) P.set(kept.P); else P.fill(0); D.fill(0); } else { DU.fill(0);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i, x = (i + 0.5) * h - W / 2, z = (j + 0.5) * h - H / 2; let k = k0;
      for (const zn of zones) if (zn.k in KIND && (x - zn.x) ** 2 + (z - zn.z) ** 2 < (zn.r * (0.85 + 0.3 * vn(x * 0.15 + 3, z * 0.15, 5))) ** 2) k = KIND[zn.k];
      M[q] = k; let x0 = 0; for (const o of holes) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r - 0.3) ** 2) x0 = 1; /* the cut itself is per pixel */ for (const w of walls) if (x > w[0] - 0.5 && x < w[1] + 0.5 && z > w[2] - 0.5 && z < w[3] + 0.5) x0 = 1;
      for (const zn of zones) if (!(zn.k in KIND) && (x - zn.x) ** 2 + (z - zn.z) ** 2 < zn.r * zn.r) x0 = 1; /* puddles and ice stay bare */ X[q] = x0;
      const m = LOOSE_MATS[k]; let drift = 1 + 0.6 * (fbm(x * 0.05 + 7, z * 0.03, 3) - 0.5) + 0.25 * (fbm(x * 0.22, z * 0.22, 9) - 0.5); /* poured unevenly: soft drifts and a fine tooth (robert Dec 24: thickness should be uneven) */
      let wdS = 99; if (k === 2 && !OLDBANK) { for (const w of walls) { const cx = Math.max(w[0], Math.min(w[1], x)), cz = Math.max(w[2], Math.min(w[3], z)); wdS = Math.min(wdS, Math.hypot(x - cx, z - cz)); } wdS = Math.min(wdS, W / 2 - Math.abs(x), H / 2 - Math.abs(z)); }
      if (k === 2) { const du = 0.1 * Math.sin((x * 0.45 + z) * 0.105 + 2 * fbm(x * 0.02 + 2, z * 0.02, 11)) * Math.min(1, Math.max(0, (wdS - 2) / 8)); drift += du; DU[q] = du * m.depth; } /* dunes: slow swells about 60 mm apart, a quarter of a mm up and down, lying across the board's length. The ball rides them: at their steepest they pull like 1.5 degrees of tilt, so a moderate tilt still climbs every one. Steeper ones (tried: 2.7 degrees) dragged the careful bot into holes on the sand boards (robert Dec 28: 'the dune oscillation should be higher and lower, and the ball should feel them') */
      if (k === 1) { let wd = 99; for (const w of walls) { const cx = Math.max(w[0], Math.min(w[1], x)), cz = Math.max(w[2], Math.min(w[3], z)); wd = Math.min(wd, Math.hypot(x - cx, z - cz)); } wd = Math.min(wd, W / 2 - Math.abs(x), H / 2 - Math.abs(z));
        const along = fbm(x * 0.07 + 31, z * 0.07 + 5, 13), reach = 2 + 5 * along; drift += (0.15 + 1.1 * along * along) * Math.max(0, 1 - wd / reach) ** 1.6; } /* mud lies banked against the walls and the rim, slumped: here a thick shoulder reaching 7 mm out, there almost nothing (robert Dec 28: 'mud at different height at the junction of floor and wall') */
      if (k === 2) drift += 0.12 * Math.sin(x * 2.1 + 1.7 * Math.sin(z * 0.13) + 2.4 * fbm(x * 0.08, z * 0.08, 4)) * (OLDBANK ? 1 : Math.min(1, Math.max(0, (wdS - 1.2) / 4.5)) ** 1.5); /* robert Dec 27 (sand banks 'can do better', 'the bottom wall edge is sharp'): the wind ripples die out in the lee of a wall (they met it as a row of scallops with a hard crease); the bank itself is a smooth concave sweep, taller and shorter along the wall in slow swells. ?oldbank = before */ /* sand: wind ripples, about 3 mm apart */
      if (k === 1 && !MUDNEW) drift += 0.22 * (fbm(x * 0.4 + 3, z * 0.4, 6) - 0.5); else if (k === 1) { drift += 0.36 * (fbm(x * 0.4 + 3, z * 0.4, 6) - 0.5) + 0.18 * (fbm(x * 1.1, z * 1.1, 8) - 0.5) + 0.12 * Math.abs(fbm(x * 0.7 + 9, z * 0.5, 14) - 0.5); /* robert: gnarlier: knotted clods and ridges */ const ho = fbm(x * 0.11 + 5, z * 0.075, 13); drift -= 0.32 * Math.min(1, Math.max(0, (ho - 0.56) / 0.12)) ** 1.5 * (0.8 + 0.4 * vn(x * 0.5, z * 0.5, 2)); } /* mud: lumps, and trodden hollows that hold water (robert's mud refs) */
      if (k === 0 || k === 2) { let wd = 99; for (const w of walls) { const cx = Math.max(w[0], Math.min(w[1], x)), cz = Math.max(w[2], Math.min(w[3], z)); wd = Math.min(wd, Math.hypot(x - cx, z - cz)); } wd = Math.min(wd, W / 2 - Math.abs(x), H / 2 - Math.abs(z)); drift += k === 2 ? (OLDBANK ? 1.1 * Math.max(0, 1 - wd / 7) ** 1.6 * (0.45 + 1.1 * vn(x * 0.15, z * 0.15, 11)) : (0.5 + 1.5 * vn(x * 0.07, z * 0.07, 11)) * Math.max(0, 1 - wd / (5 + 6 * vn(x * 0.05 + 3, z * 0.05, 23))) ** 2.2) : 0.45 * Math.max(0, 1 - wd / 4) ** 2 * (0.6 + 0.8 * vn(x * 0.2, z * 0.2, 11)); } /* robert Dec 26: sand banks up against the walls, as if it has lain there a long time (up to ~2x depth, 7 mm out, uneven along the wall) */ /* drifts pile up against the walls */
      if (k <= 2 && !OLDBANK) { /* robert Dec 29 (red lines along the whole rim and into every corner of the mud board): 'for snow, sand and mud, i want some accumulation of the material in the corners and more height different randomized at start'. Three things, all real matter the ball has to push through: slow swells over the whole board, a fuller bank along every wall and the rim, and a pile where two of them meet. The pattern comes from the board's own holes and walls (sd), so each level has its own and a new try starts on the same ground */
        let d1 = Math.min(W / 2 - Math.abs(x), 99), d2 = Math.min(H / 2 - Math.abs(z), 99); if (d2 < d1) { const t = d1; d1 = d2; d2 = t; } for (const w of walls) { const cx = Math.max(w[0], Math.min(w[1], x)), cz = Math.max(w[2], Math.min(w[3], z)), dd = Math.hypot(x - cx, z - cz); if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd; }
        const along = vn(x * 0.06 + sd, z * 0.06 + sd * 0.7, 31), bank = Math.max(0, 1 - d1 / (5 + 7 * along)) ** 1.8, corner = Math.max(0, 1 - d1 / 15) * Math.max(0, 1 - d2 / 15);
        drift += [0.5, 0.45, 0.25][k] * (fbm(x * 0.033 + sd, z * 0.033 - sd, 21) - 0.5) * 2 * Math.min(1, d1 / 6 + 0.4) + [0.55, 0.5, 0.35][k] * bank * (0.25 + 1.5 * along) + [0.9, 0.85, 0.55][k] * corner ** 1.3 * (0.5 + vn(x * 0.11 - sd, z * 0.11 + sd, 37)); }
      let tp = 1; for (const zn of zones) if (!(zn.k in KIND)) { const e = Math.hypot(x - zn.x, z - zn.z) - zn.r; tp = Math.min(tp, Math.max(0, Math.min(1, e / 9))); } /* matter thins to nothing over 9 mm (was 6: low tilt stalled at the L21 ice edge, Mac QA 0009) at a puddle or ice edge, so the ball can roll out (a 1.5 mm step trapped it) */
      S[q] = (m.relief && hAt ? m.depth + m.relief * hAt(x, z) : m.depth * (k === 0 ? opt.depthK || 1 : 1) * drift) * tp * tp * (3 - 2 * tp); /* kept under holes and walls too, for the picture only (a drop to 0 there drew stepped slopes round the rims); X keeps it out of the physics */ K[q] = Math.max(m.film, S[q] - m.sink * R); P[q] = 0; D[q] = 0; }
    { /* the packed floor runs smooth across a change of material (snow 3 mm over mud 2.2 mm left a 0.5 mm step at the patch edge that the ball could not climb) */
      const T = new Float32Array(NN), r = Math.round(R / h); for (let pass = 0; pass < 2; pass++) { const A = pass ? T : K, Bo = pass ? K : T;
        for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let sum = 0, c = 0; for (let o = -r; o <= r; o += 2) { const ii = pass ? i : Math.max(0, Math.min(NX - 1, i + o)), jj = pass ? Math.max(0, Math.min(NZ - 1, j + o)) : j; sum += A[jj * NX + ii]; c++; } Bo[j * NX + i] = sum / c; } }
      for (let q = 0; q < NN; q++) K[q] = Math.min(S[q], Math.max(LOOSE_MATS[M[q]].film, K[q])); }
    { const r = 3; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let sum = 0, c = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const ii = Math.max(0, Math.min(NX - 1, i + a)), jj = Math.max(0, Math.min(NZ - 1, j + b)); sum += M[jj * NX + ii]; c++; } MB[j * NX + i] = sum / c; } }
    for (const o of holes) if (o.end) { /* the finish on a covered board (robert Dec 29: 'a fine ring carved in each material, like someone took a stick and circled the hole'). A real groove in the layer, drawn once round by hand: the circle wanders a little, the stick digs deeper here and lighter there, pushes a small lip up on both sides, and ends beside where it began instead of meeting it */
      const sc = Math.max(0.45, Math.min(1, R / 5.6)), R0 = o.r + 2.6 * sc, wd = 0.5 * Math.max(0.8, sc), ph = sd * 0.37, reach = R0 + 2.5;
      for (let j = Math.floor(cj(o.z - reach)); j <= Math.ceil(cj(o.z + reach)); j++) for (let i = Math.floor(ci(o.x - reach)); i <= Math.ceil(ci(o.x + reach)); i++) { if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1) continue; const q = j * NX + i; if (X[q]) continue;
        const x = (i + 0.5) * h - W / 2, z = (j + 0.5) * h - H / 2, d = Math.hypot(x - o.x, z - o.z), an = Math.atan2(z - o.z, x - o.x) + ph, u = ((an / 6.2832) % 1 + 1) % 1;
        const rr = R0 + 0.22 * sc * Math.sin(an * 2 + 1.3) + 0.1 * sc * Math.sin(an * 5 + 0.4) + 0.55 * sc * (u - 0.5), e = (d - rr) / wd, dig = Math.exp(-e * e) * (0.7 + 0.3 * Math.sin(an * 3 + 2)), lip = Math.exp(-(Math.abs(e) - 1.9) * (Math.abs(e) - 1.9) * 2.2) * 0.22;
        const mud = M[q] === 1, cut = Math.min(S[q] * (mud ? 0.96 : 0.75), (mud ? 3 : 1.25) * Math.max(0.7, sc)) * Math.min(1, dig * (mud ? 1.5 : 1)); /* in mud the stick scrapes down to the wood, which shows pale in the dark mud (Mac on 2310: still barely visible) */ /* Mac on 2258: clear on sand, subtle on snow, invisible on mud: the stick went deeper */ S[q] = Math.max(0.05, S[q] - cut + lip * 0.5 * cut / Math.max(dig, 0.2)); P[q] = Math.max(P[q], Math.min(1, 1.2 * dig)); K[q] = Math.min(K[q], S[q]); } }
    if (opt.keep) opt.keep({ S: S.slice(), K: K.slice(), M: M.slice(), X: X.slice(), MB: MB.slice(), DU: DU.slice(), P: P.slice() /* the finish ring's pressed floor */ }); }
    if (saved) O.decode(saved);
    O.rims = holes.map((o, n) => { const L = [], r0 = o.r - 0.3, r1 = o.r + 0.9; if (o.end) return L; /* the end hole stays clean: the goal never swallows the board */
      for (let j = Math.floor(cj(o.z - r1)); j <= Math.ceil(cj(o.z + r1)); j++) for (let i = Math.floor(ci(o.x - r1)); i <= Math.ceil(ci(o.x + r1)); i++) { if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1) continue; const q = j * NX + i; if (X[q]) continue;
        const x = (i + 0.5) * h - W / 2, z = (j + 0.5) * h - H / 2, d = Math.hypot(x - o.x, z - o.z); if (d >= r0 && d < r1) L.push(q, Math.floor(((Math.atan2(z - o.z, x - o.x) / 6.2832) + 0.5) * 16) & 15); } return L; });
    O.flow = holes.map(() => new Float32Array(16)); O.drained = holes.map(() => 0); O.holesL = holes.slice(); /* a copy: the Mac harness empties lvl.holes to clear a level */ O.wet = 0; O.hits = 0; WT.fill(0); O.wDirty = true;
    O.windy = !!opt.windy; O.full = true; O.gpu = false; O.dirty = [0, NZ - 1]; O.upload(); O.build(); };
  O.drop = () => { O.on = false; O.clear(); O.rims = []; O.rain = 0; O.wind = 0; };

  // save: depth in 1/40 mm and packing as bytes, run-length free (the board is small: about 115 KB in base64)
  O.encode = () => { let s = ''; for (let q = 0; q < NN; q++) s += String.fromCharCode(Math.min(255, Math.round(S[q] * 40)), Math.round(P[q] * 255)); return btoa(s); };
  O.decode = (b) => { try { const s = atob(b); if (s.length !== NN * 2) return; for (let q = 0; q < NN; q++) { if (X[q]) continue; S[q] = s.charCodeAt(q * 2) / 40; K[q] = Math.min(K[q], S[q] + 0.4); P[q] = s.charCodeAt(q * 2 + 1) / 255; } } catch (e) {} };

  // angle of rest (dry-base relax): matter higher than its neighbour by more than tan(angle) x distance slides down. Packed matter stands steeper
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  /* Dec 28 (rules took 6 to 11 ms a frame on robert's warm phone, two thirds of it here): the same sums in the same order, so every run comes out as before, but the tangent is
     worked out once per material instead of once per cell (only packed cells need their own), cells with nothing free to slide are left before any of it, and the eight neighbours are flat lists */
  const NBO = new Int32Array(8), NBX = new Float64Array(8), NBZ = new Float64Array(8), NBD = new Float64Array(8), NBT = new Float64Array(8), TN0 = new Float64Array(LOOSE_MATS.length); NB.forEach((v, n) => { NBO[n] = v[1] * NX + v[0]; NBX[n] = v[0]; NBZ[n] = v[1]; NBD[n] = v[2]; });
  function relax(i0, i1, j0, j1, it) { i0 = Math.max(1, i0); j0 = Math.max(1, j0); i1 = Math.min(NX - 2, i1); j1 = Math.min(NZ - 2, j1); let moved = 0, lp = -1, lm = -1, lt = 0; const rk = O.rk || 1, C = O.rkC || null;
    for (let n = 0; n < 8; n++) NBT[n] = (O.gx * NBX[n] + O.gz * NBZ[n]) * h; /* tilt: the box's slope adds to the pile's own (tilt trick 1: sand slides toward the low side and into the holes) */ for (let k = 0; k < LOOSE_MATS.length; k++) TN0[k] = Math.tan((LOOSE_MATS[k].repose * rk + LOOSE_MATS[k].firm * 0) * Math.PI / 180) * h;
    for (let k = 0; k < it; k++) { const flip = k & 1; for (let jj = j0; jj <= j1; jj++) { const j = flip ? j1 - (jj - j0) : jj; for (let ii = i0; ii <= i1; ii++) { const i = flip ? i1 - (ii - i0) : ii, q = j * NX + i; let s = S[q]; if (s <= 1e-4 || X[q]) continue;
          const pq = P[q], free = s - Math.min(s, K[q]) * pq; if (free <= 1e-4) continue; /* a packed floor does not slide */ const mk = M[q], m = LOOSE_MATS[mk], tn = pq === 0 || m.firm === 0 ? TN0[mk] : pq === lp && mk === lm ? lt : (lp = pq, lm = mk, lt = Math.tan((m.repose * rk + m.firm * pq) * Math.PI / 180) * h); /* packed cells mostly share a few values of packing: the last one's tangent is kept */
          let tq = tn; if (C) { const dc = Math.hypot(i - C[0], j - C[1]), w = Math.min(1, Math.max(0, (dc - C[2]) / (C[3] - C[2]))); if (w >= 1) continue; tq = tn * (1 + (Math.tan(m.repose * Math.PI / 180) / Math.tan(m.repose * rk * Math.PI / 180) - 1) * w * w * (3 - 2 * w)); }
          for (let n = 0; n < 8; n++) { const p = q + NBO[n]; if (X[p]) continue; const dh = s - S[p] + NBT[n], lim = tq * NBD[n]; if (dh > lim) { const mv = Math.min(free, (dh - lim) * 0.2); if (mv > 1e-4) { S[p] += mv; s -= mv; D[p] = Math.min(1, D[p] + mv * 0.6); moved += mv; } } }
          S[q] = s; } } }
    if (moved > 0) mark(j0, j1); return moved; }

  // where the ball's centre rests at (x, z): on the packed floor; the loose matter above it is scraped away
  O.puddle = (x, z) => { const i = Math.round(ci(x)), j = Math.round(cj(z)); if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0; return pudQ(j * NX + i); };
  O.top = (x, z) => { const i = Math.max(0, Math.min(NX - 1, Math.round(ci(x)))), j = Math.max(0, Math.min(NZ - 1, Math.round(cj(z)))); return S[j * NX + i]; }; /* the layer's surface height at a point (for markers that sit on it) */
  O.support = (x, z) => { const c0 = ci(x), c1 = cj(z), rc = R / h, i0 = Math.max(0, Math.floor(c0 - rc)), i1 = Math.min(NX - 1, Math.ceil(c0 + rc)), j0 = Math.max(0, Math.floor(c1 - rc)), j1 = Math.min(NZ - 1, Math.ceil(c1 + rc)); let y = R;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i - c0) * h, dz = (j - c1) * h, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const q = j * NX + i; if (X[q]) continue; const hard = Math.min(S[q], K[q]); if (hard <= 0) continue; const c = hard + Math.sqrt(R * R - d2); if (c > y) y = c; }
    return y; };
  // the scrape (dry-base): matter above the ball's lower surface goes into a ring ahead and to the sides; some packs under it
  O.last = null;
  O.scrapeTo = (x, z, yC, vx, vz) => { const l = O.last; let vol = 0; if (l) { const d = Math.hypot(x - l[0], z - l[1]), n = Math.min(8, Math.ceil(d / 0.8)); if (d < 6) { for (let k = 1; k < n; k++) { const t = k / n; vol += O.scrape(l[0] + (x - l[0]) * t, l[1] + (z - l[1]) * t, l[2] + (yC - l[2]) * t, vx, vz); } } } vol += O.scrape(x, z, yC, vx, vz); O.last = [x, z, yC]; return vol; };
  O.scrape = (x, z, yC, vx, vz) => { const RB = O.rB || R; /* robert Dec 27 (L20 tiny ball): the rut is cut by the ball's own radius, not always the standard ball's */ const c0 = ci(x), c1 = cj(z), rc = RB / h, ro = rc * 1.7 + 2; let vol = 0, cmp = 0, n = 0; /* robert Dec 26: the trail looked twice as wide as the marks on the ball: the pushed-aside berm now hugs the rut (spread 2.1R -> 1.7R, falloff .42R -> .28R) */
    const i0 = Math.max(1, Math.floor(c0 - ro)), i1 = Math.min(NX - 2, Math.ceil(c0 + ro)), j0 = Math.max(1, Math.floor(c1 - ro)), j1 = Math.min(NZ - 2, Math.ceil(c1 + ro)); if (i0 > i1 || j0 > j1) return 0;
    const sp = Math.hypot(vx, vz), ux = sp > 1e-4 ? vx / sp : 0, uz = sp > 1e-4 ? vz / sp : 0, mv = Math.min(1, sp / (2 * RB) / 1.5);
    let sRef = 0, sN = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i - c0) * h, dz = (j - c1) * h, d2 = dx * dx + dz * dz; if (d2 >= RB * RB) continue; const q = j * NX + i; if (!X[q] && yC - Math.sqrt(RB * RB - d2) < S[q] + 0.3) { sRef += S[q]; sN++; } } sRef = sN ? sRef / sN : -99; /* the level the ball is pressing on, without the wind ripples: the packed mark is then a clean band, not a toothed one that follows every ripple crest */
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i - c0) * h, dz = (j - c1) * h, d2 = dx * dx + dz * dz; if (d2 >= RB * RB) continue; const q = j * NX + i; if (X[q] || pudQ(q) > .5) continue; /* water: no carving under it */ const low = yC - Math.sqrt(RB * RB - d2) - (O.lump ? O.lump(dx, dz, d2, RB) : 0) /* what is stuck on the ball cuts too (robert Dec 29: 'if your ball accumulate things, the things should also adjust the carve outline and add randomness'): the lump under this cell, as the ball is turned right now */, keep = Math.min(S[q], K[q]);
      const fl = Math.max(low, keep); if (S[q] > fl) { const r = S[q] - fl; S[q] -= r; vol += r; cmp += r * mat(q).compact; n++; }
      if (low < Math.min(S[q], sRef) + 0.3) P[q] = Math.min(1, P[q] + 0.5); }
    if (vol <= 0) return 0; const put = O.flowK ? vol : vol - cmp; /* where the sand is the puzzle (cover.flow) none of it packs away: there is only so much on the board */ let wsum = 0; const Wt = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i; if (X[q] || pudQ(q) > .5) continue; const dx = (i - c0) * h, dz = (j - c1) * h, d = Math.hypot(dx, dz); if (d < RB || d > ro * h) continue; const nx = dx / d, nz = dz / d, a = nx * ux + nz * uz;
      const sa = Math.min(1, Math.max(0, (a + 0.6) / 0.5)), w = (1 - mv) * 0.5 + mv * (Math.max(0, a) + 0.45 * (1 - Math.abs(a)) * sa * sa * (3 - 2 * sa)), u = (d - RB) / (0.28 * RB), f = w * Math.exp(-u * u) * (1 - Math.min(1, (d - RB) / (ro * h - RB)));
      if (f > 1e-4) { Wt.push(q, f); wsum += f; } }
    if (wsum > 0) for (let k = 0; k < Wt.length; k += 2) { const q = Wt[k], m = put * Wt[k + 1] / wsum; S[q] += m; D[q] = Math.min(1, D[q] + m * 0.5); P[q] = Math.max(0, P[q] - m * (M[q] === 1 ? 0.12 : 1)); } /* mud shoved onto an old trail is as wet as the trail: it does not lay a pale strip of 'upper mud' across it (robert Dec 28: 'that looks fake') */
    { /* the rim of a rut crumbles: the ground within 2 mm outside the cut sags toward its neighbours' level, so wind ripples taper into the rut
         instead of ending in a row of teeth (robert's dislike: stair-stepped trail edges; the frozen game had them too). Granular matter only */
      const rim = mat((c1 | 0) * NX + (c0 | 0)).crumble; if (rim > 0) { const e0 = RB - 1.2, e1 = RB + 3, w = i1 - i0 + 1, T = O.rimT && O.rimT.length >= w * (j1 - j0 + 1) ? O.rimT : (O.rimT = new Float32Array(w * (j1 - j0 + 1)));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i, d = Math.hypot((i - c0) * h, (j - c1) * h); let v = S[q]; if (d > e0 && d < e1 && !X[q]) { let m = 0, c = 0; for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { const q2 = q + b2 * NX + a2; if (!X[q2]) { m += S[q2]; c++; } } const u = (d - e0) / (e1 - e0), k = Math.min(1, rim * 4 * u * (1 - u)); v += (m / c - v) * k; } T[(j - j0) * w + i - i0] = v; }
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i; if (!X[q]) S[q] = Math.max(Math.min(S[q], K[q]), T[(j - j0) * w + i - i0]); } } }
    O.moved += vol; relax(i0 - 6, i1 + 6, j0 - 6, j1 + 6, 2); mark(j0 - 6, j1 + 6); { const t = O.hot; if (i0 - 6 < t[0]) t[0] = i0 - 6; if (i1 + 6 > t[1]) t[1] = i1 + 6; if (j0 - 6 < t[2]) t[2] = j0 - 6; if (j1 + 6 > t[3]) t[3] = j1 + 6; } return vol; };

  { /* where the sand is the puzzle (cover.flow) the scrape must not lose or make any: what the rut's crumbling rim and the packing took is put back on the ring the ball pushed up */
    const raw = O.scrape; O.scrape = (x, z, yC, vx, vz) => { if (!O.flowK) return raw(x, z, yC, vx, vz); const RB = O.rB || R, c0 = ci(x), c1 = cj(z), ro = RB / h * 1.7 + 10, i0 = Math.max(0, Math.floor(c0 - ro)), i1 = Math.min(NX - 1, Math.ceil(c0 + ro)), j0 = Math.max(0, Math.floor(c1 - ro)), j1 = Math.min(NZ - 1, Math.ceil(c1 + ro));
      const sum = () => { let t = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i; if (!X[q]) t += S[q]; } return t; }, before = sum(), v = raw(x, z, yC, vx, vz), lost = before - sum();
      if (Math.abs(lost) > 1e-7) { const cells = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NX + i; if (X[q]) continue; const d = Math.hypot(i - c0, j - c1) * h; if (d > RB && d < RB * 1.7 && (lost > 0 || S[q] > 0.3)) cells.push(q); } if (cells.length) { const e = lost / cells.length; for (const q of cells) S[q] = Math.max(0, S[q] + e); } }
      return v; }; }

  // over time: snow falls (more into hollows: snowfall lab, a uniform fall never fills a trough), mud oozes flat. A band of rows per frame
  O.clumps = [];
  O.tick = (dt) => { if (!O.on) return; const B = 24; if (O.flowK) flowStep(dt);
    if (!O.sim && O.clumps.length < 8 && O.rims.length && rnd() < dt * 0.6) { const n = Math.floor(rnd() * O.rims.length), L = O.rims[n]; if (L.length) { const k = Math.floor(rnd() * L.length / 2) * 2, q = L[k]; if (M[q] === 1 && !X[q] && S[q] > 0.8) { const i = q % NX, j = (q - i) / NX, x = (i + 0.5) * h - W / 2, z = (j + 0.5) * h - H / 2, o = O.holesL[n], a = 0.5 + rnd() * 0.4; for (const e of [0, 1, -1, NX, -NX]) S[q + e] = Math.max(0.3, S[q + e] - a * (e ? 0.5 : 1)); K[q] = Math.min(K[q], S[q]); mark(j - 1, j + 1); O.clumps.push({ x, z, y: S[q], cx: o.x, cz: o.z, r: o.r, s: 0.35 + 0.35 * rnd() }); } } } /* robert: packets of mud fall into the holes now and then, off the lip */
    for (let b = 0; b < B; b++) { const j = O.fallJ = (O.fallJ + 1) % NZ; if (j < 7 || j >= NZ - 7) continue; let ch = false;
      for (let i = 7; i < NX - 7; i++) { const q = j * NX + i; if (X[q]) continue; const m = mat(q), dtb = dt * NZ / B;
        if (m.fall > 0 && S[q] < O.cap) { /* Mac 1341: the fall rose for ever; it stops a little over the poured depth (hollows still fill to it) */ const ring = (S[q - 6] + S[q + 6] + S[q - 6 * NX] + S[q + 6 * NX]) * 0.25, hol = Math.max(0, Math.min(1, (ring - S[q]) / 1.2)), add = m.fall * dtb * (0.5 + 2.5 * hol) * (0.8 + 0.4 * hs(i, j, Math.floor(O.moved) & 7));
          S[q] += add; P[q] = Math.max(0, P[q] - add / 2.4); /* Mac 1341: packing was gone in ~10 s of retry */ D[q] = Math.max(0, D[q] - add / 0.4); ch = true; }
        if (m.ooze > 0) { const k = Math.min(0.2, m.ooze * dtb / (h * h)), lap = (X[q - 1] ? 0 : S[q - 1] - S[q]) + (X[q + 1] ? 0 : S[q + 1] - S[q]) + (X[q - NX] ? 0 : S[q - NX] - S[q]) + (X[q + NX] ? 0 : S[q + NX] - S[q]); S[q] = Math.max(K[q] * P[q], S[q] + k * 0.25 * lap); D[q] *= 1 - 0.3 * k; ch = true; } }
      if (ch) mark(j - 1, j + 1); }
    // sand pours into the holes over their rims (brief level 21: crumbling rims, the board changes mid-run). One hole per frame
    if (O.rims.length) { const n = O.holeI = (O.holeI + 1) % O.rims.length, L = O.rims[n], o = O.holesL[n], F = O.flow[n], dth = dt * O.rims.length;
      for (let b = 0; b < 16; b++) F[b] *= Math.exp(-dth / 0.6);
      let any = false; for (let k = 0; k < L.length; k += 2) { const q = L[k], m = mat(q); if (!m.drain) continue; const ex = S[q] - m.film; if (ex <= 0.02) continue;
        const qi = q % NX, qj = (q - qi) / NX, rx = o.x - ((qi + 0.5) * h - W / 2), rz = o.z - ((qj + 0.5) * h - H / 2), rl = Math.hypot(rx, rz) || 1, tf = Math.min(1.6, Math.max(0, 14 * (rx * O.gx + rz * O.gz) / rl)); /* Mac 2236: flat = no pour at all (it used to drain for ever); only the tilt sends sand over a rim */ /* robert: paced by the inclination: sand pours over the part of the rim the tilt drives it to, a trickle when flat */ const d = Math.min(ex, m.drain * (O.drainK || 1) * dth * (0.4 + ex) * tf); S[q] -= d; O.drained[n] = (O.drained[n] || 0) + d * h * h; /* mm3 into the tunnel: the heap below grows by exactly what the board lost */ if (d <= 1e-6) continue; /* nothing went over the rim here: nothing slumps. The slump below used to run round every hole all the time, flat board or not, and wore the ripples away inside its window: pale smooth squares round the holes (Mac on 1747, robert: 'can you find a way around') */ K[q] = Math.min(K[q], S[q]); P[q] *= 0.9; F[L[k + 1]] += d * 6; any = true; }
      if (any) { const RW = 6, /* Mac 1513: a 14 mm slump window flattened the ripples into pale hard-edged discs that reached the walls */ i0 = Math.floor(ci(o.x - o.r - RW)), i1 = Math.ceil(ci(o.x + o.r + RW)), j0 = Math.floor(cj(o.z - o.r - RW)), j1 = Math.ceil(cj(o.z + o.r + RW)); O.rk = 0.5; O.rkC = [ci(o.x), cj(o.z), (o.r + 1.5) / h, (o.r + RW) / h]; relax(i0, i1, j0, j1, O.drainK > 1 ? 3 : 2); O.rk = 1; O.rkC = null; /* the slump is round and dies away with distance from the hole: full within 1.5 mm of the rim, none at the window's edge (it was the whole square, which showed) */ /* Mac 1412: the stream thinned out by 8 s: the sand round the hole had settled at its 33 deg rest. Sand running into a hole slumps (moving grains rest lower), so it keeps sliding in from further out */ /* robert Dec 26: the sand round a hole stopped moving after a while: only 5 mm round the lip slid in. Now 14 mm, twice per pass, so a cone of sand keeps drawing down toward the hole */ for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) { const q = j * NX + i; if (K[q] > S[q]) K[q] = S[q]; } mark(j0, j1); } }
    // rain on loose ground: each drop knocks a small pit and throws a ring; the ground darkens as it soaks
    if (O.rain > 0) O.wet = Math.min(1.5, O.wet + dt * O.rain / 25); /* soak: about 25 s to darken the whole board, puddles in the low spots after about 30 s; the drops themselves land through O.drop1 */
    // wind lifts grains from the crests and drops them downwind (x): slow drifting, ruts soften on the windward side. A band of rows per frame
    if (Math.abs(O.wind) > 0.05) { const dir = O.wind > 0 ? 1 : -1, g = Math.min(1, Math.abs(O.wind)); for (let b = 0; b < 12; b++) { const j = O.windJ = (O.windJ + 1) % NZ; if (j < 2 || j >= NZ - 2) continue; let ch = false;
        for (let i = 2; i < NX - 2; i++) { const q = j * NX + i, p = q + dir; if (X[q] || X[p]) continue; const m = mat(q); if (!m.blow || P[q] > 0.5) continue; const up = S[q - dir], ex = S[q] - Math.max(up, S[p]) + 0.15; if (ex <= 0) continue; const mv = Math.min(S[q] - m.film, ex * 0.04 * g * m.blow * (1 - 0.7 * O.wet)); if (mv > 1e-4) { S[q] -= mv; S[p] += mv; ch = true; } }
        if (ch) mark(j - 1, j + 1); } }
  };
  // matter carried on the ball and left on the ground: mud rubbed off in smears where the ball rolls out of the mud (robert Dec 24)
  O.deposit = (x, z, kind, amt) => { const r = 1.5, i0 = Math.floor(ci(x - r)), i1 = Math.ceil(ci(x + r)), j0 = Math.floor(cj(z - r)), j1 = Math.ceil(cj(z + r));
    for (let j = Math.max(1, j0); j <= Math.min(NZ - 2, j1); j++) for (let i = Math.max(1, i0); i <= Math.min(NX - 2, i1); i++) { const q = j * NX + i; if (X[q]) continue;
      const px = (i + 0.5) * h - W / 2, pz = (j + 0.5) * h - H / 2, d = Math.hypot(px - x, pz - z) / r; if (d >= 1) continue; const w = (1 - d * d) * (0.6 + 0.8 * hs(i, j, 21)); if (w < 0.35) continue;
      S[q] += amt * w; K[q] = Math.min(K[q] + amt * w, S[q]); if (M[q] !== kind) { MB[q] += (kind - MB[q]) * Math.min(1, w * 1.2); if (w > 0.7) M[q] = kind; } }
    mark(j0, j1); };
  // L23 hourglass (Kenji's plan, robert Dec 25 yes): sand rises over the whole board, and a pile grows under the stream
  O.addBand = (amt, j0, j1) => { j0 = Math.max(3, j0); j1 = Math.min(NZ - 4, j1); const v = (p, q) => X[p] ? S[q] : S[p];
    for (let q = j0 * NX; q < (j1 + 1) * NX; q++) { if (X[q]) { S[q] += amt * .9; continue; } /* Mac 1940: the hidden sand under walls must rise too, or the mesh dips at the wall edge (dark dashes) */ const ring = (v(q - 3, q) + v(q + 3, q) + v(q - 3 * NX, q) + v(q + 3 * NX, q)) * .25, hol = Math.max(0, Math.min(1, (ring - S[q]) / .15)); S[q] += amt * (.35 + 1.9 * hol); }
    relax(1, NX - 2, j0 - 1, j1 + 1, 1); mark(j0 - 1, j1 + 1); }; /* Mac 1929: the rise fills the ripple troughs first, so the ripples drown. Mac 1936: done a band of rows per frame (the whole board at once cost 26-30 ms), and wall/hole cells count as level ground (the serrated edge along the walls) */
  // SAND THAT MOVES (run 6 Sand, studio Jan 1: 'the sand is yours to move'; robert: 'go on sand'). Off unless the level asks (cover.flow).
  // Tilt makes the free sand creep to the low side, cell to cell, and nothing is lost on the way: it banks up against walls (a berm),
  // runs through gaps, and what goes over a hole's edge is counted into that hole. A hole that has taken its fill is floor from then on;
  // a buried finish opens when the sand over it is moved off. opt: { k speed, heaps [[x, z, r, height mm]], fill mm (a hole takes
  // this depth of sand over its own area; 0 = bottomless), bury mm (the finish starts under sand and opens when less than this lies on it) }
  const HI = new Int16Array(NN).fill(-1), BS = new Float32Array(NN); /* BS: sand that lies still for good (the plug of a filled hole) */ O.HI = HI; O.capH = 99; O.flowK = 0; O.shut = []; O.cap2 = [];
  const holeCells = (n, f) => { const o = O.holesL[n], r1 = o.r - 0.3; for (let j = Math.max(0, Math.floor(cj(o.z - o.r))); j <= Math.min(NZ - 1, Math.ceil(cj(o.z + o.r))); j++) for (let i = Math.max(0, Math.floor(ci(o.x - o.r))); i <= Math.min(NX - 1, Math.ceil(ci(o.x + o.r))); i++) { const x = (i + 0.5) * h - W / 2, z = (j + 0.5) * h - H / 2; if ((x - o.x) ** 2 + (z - o.z) ** 2 < r1 * r1) f(j * NX + i, j); } };
  const cover = (n, level, plug) => { let j0 = NZ, j1 = 0; holeCells(n, (q, j) => { X[q] = 0; HI[q] = -1; M[q] = 2; S[q] = level; K[q] = plug ? level : Math.max(0.05, level - 0.3); BS[q] = plug ? level : 0; /* a filled hole is packed sand: it stays where it is and the ball rolls on it; only what lands on top moves on */ P[q] = 0.6; D[q] = 0; j0 = Math.min(j0, j); j1 = Math.max(j1, j); }); O.rims[n] = []; O.shut[n] = 1; if (j1 >= j0) mark(j0 - 1, j1 + 1); };
  const ringLevel = (n) => { const o = O.holesL[n]; let sum = 0, c = 0; for (let a = 0; a < 24; a++) { const i = Math.round(ci(o.x + Math.cos(a * 0.2618) * (o.r + 1.2))), j = Math.round(cj(o.z + Math.sin(a * 0.2618) * (o.r + 1.2))); if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const q = j * NX + i; if (!X[q]) { sum += S[q]; c++; } } return c ? sum / c : 0; };
  O.flowSetup = (opt) => { HI.fill(-1); BS.fill(0); O.capH = opt && opt.capH > 0 ? opt.capH : 99; O.shut = O.holesL.map(() => 0); O.flowK = 0; O.hole = null; if (!opt || !O.on) return; const m2 = LOOSE_MATS[2];
    for (const [x0, z0, r, ht] of opt.heaps || []) for (let j = Math.max(1, Math.floor(cj(z0 - r))); j <= Math.min(NZ - 2, Math.ceil(cj(z0 + r))); j++) for (let i = Math.max(1, Math.floor(ci(x0 - r))); i <= Math.min(NX - 2, Math.ceil(ci(x0 + r))); i++) { const q = j * NX + i; if (X[q]) continue;
      const d = Math.hypot((i + 0.5) * h - W / 2 - x0, (j + 0.5) * h - H / 2 - z0) / r; if (d >= 1) continue; const add = ht * (1 - d * d) * (1 - d * d); S[q] += add; K[q] = Math.max(m2.film, S[q] - m2.sink * R); } /* a heap: a smooth mound of loose sand on top of the pour */
    O.holesL.forEach((o, n) => holeCells(n, (q) => { HI[q] = n; }));
    O.cap2 = O.holesL.map((o) => o.end || !(opt.fill > 0) ? 0 : Math.PI * o.r * o.r * opt.fill); O.bury = opt.bury > 0 ? opt.bury : 0; O.flowK = opt.k === undefined ? 1 : opt.k;
    if (O.bury) O.holesL.forEach((o, n) => { if (o.end) cover(n, Math.max(O.bury + 0.8, ringLevel(n))); }); /* the finish starts under the sand */
    O.dirty = [0, NZ - 1]; };
  // how much sand there is, mm3: on the board and down the holes. It never changes while the sand moves.
  O.amount = () => { let s = 0; for (let q = 0; q < NN; q++) if (!X[q]) s += S[q]; s *= h * h; for (const d of O.drained) s += d; return s; };
  function flowStep(dt) { const m2 = LOOSE_MATS[2], film = m2.film, sinkR = m2.sink * R, beta = 0.4, c = O.flowK * 125 * dt / h; /* at 5 degrees the sheet slides about 9 mm a second */ let any = false, j0 = NZ, j1 = 0;
    if (Math.hypot(O.gx, O.gz) >= 0.017) for (let ax = 0; ax < 2; ax++) { const g = ax ? O.gz : O.gx, a = Math.abs(g); if (a < 0.004) continue; const sg = g > 0 ? 1 : -1, off = ax ? sg * NX : sg, f = Math.min(0.5, c * Math.max(0, a - 0.012)), lim = a * h / beta; if (f <= 0) continue; /* under a degree of tilt nothing creeps: a level board is calm */
      for (let jj = 0; jj < NZ; jj++) { const j = ax === 1 && sg > 0 ? NZ - 1 - jj : jj, nj = ax ? j + sg : j; if (nj < 0 || nj >= NZ) continue; let row = false;
        for (let ii = 0; ii < NX; ii++) { const i = ax === 0 && sg > 0 ? NX - 1 - ii : ii, ni = ax ? i : i + sg; if (ni < 0 || ni >= NX) continue; const q = j * NX + i; if (X[q] || M[q] !== 2) continue; const free = S[q] - (BS[q] > film ? BS[q] : film); if (free <= 0.01) continue; /* downstream cells first: a grain moves one cell a step */
          const p = q + off; let amt;
          if (X[p]) { const n = HI[p]; if (n < 0 || O.holesL[n].end) continue; /* a wall, or the finish: the sand banks up against it */ amt = free * f; S[q] -= amt; O.drained[n] += amt * h * h; }
          else { amt = Math.min(free * f, lim - (S[p] - S[q]), O.capH - S[p] /* a bank never stands higher than the wall it leans on: the sand backs up behind it instead */); /* the cell ahead has already passed its own sand on, so a level sheet slides as one; it stops where the sand ahead stands higher than this tilt can push it (a berm against a wall holds about twice that slope at most) */ if (amt < 1e-5) continue; S[q] -= amt; S[p] += amt; if (K[p] < S[p] - sinkR) K[p] = S[p] - sinkR; P[p] *= 0.97; }
          if (K[q] > S[q]) K[q] = S[q]; P[q] *= 0.97; row = true; }
        if (row) { any = true; if (j < j0) j0 = j; if (j > j1) j1 = j; } } }
    if (any) mark(Math.max(0, j0 - 1), Math.min(NZ - 1, j1 + 1));
    for (let n = 0; n < O.holesL.length; n++) { const o = O.holesL[n];
      if (!O.shut[n] && O.cap2[n] > 0 && O.drained[n] >= O.cap2[n]) { const lv = Math.max(1, Math.min(m2.depth, ringLevel(n))); let cells = 0; holeCells(n, () => cells++); cover(n, lv, true); O.drained[n] -= cells * lv * h * h; /* full: the sand that went in is the sand that now lies in it */ O.hole = O.hole || []; O.hole.push([n, 'full']); }
      else if (O.shut[n] && o.end && O.bury) { let sum = 0, cn = 0; holeCells(n, (q) => { sum += S[q]; cn++; }); if (cn && sum / cn < O.bury) { let j0b = NZ, j1b = 0; holeCells(n, (q, j) => { O.drained[n] += S[q] * h * h; X[q] = 1; HI[q] = n; j0b = Math.min(j0b, j); j1b = Math.max(j1b, j); }); O.shut[n] = 0; mark(j0b - 1, j1b + 1); O.hole = O.hole || []; O.hole.push([n, 'open']); } } } /* dug out: the little sand left on it falls in */
    return any; }
  O.flowStep = flowStep;
  O.relaxAt = (x, z, r, it) => relax(Math.floor(ci(x - r)), Math.ceil(ci(x + r)), Math.floor(cj(z - r)), Math.ceil(cj(z + r)), it);
  // the material under the ball, and whether its own earlier track packed it (the fast lane)
  O.matAt = (x, z) => { const i = Math.round(ci(x)), j = Math.round(cj(z)); if (i < 0 || j < 0 || i >= NX || j >= NZ) return null; const q = j * NX + i; return { kind: M[q], packed: P[q] > 0.5 && S[q] <= K[q] + 0.4 }; };
  return O;
}

// The engine's side of the layer: what the board, the ball, the water and the run ask of it.
const NAMES = ['snow', 'mud', 'sand'], LANE = NAMES.map((n) => ({ ...MAT[n], dragQ: 0, ...MAT[MAT[n].packed] })), EASE = { snow: [0.7, 0.5], mud: [0.95, 0.9], sand: [1, 1] }, OLD_LANE = NAMES.map((n, i) => ({ ...LANE[i], roll: LANE[i].roll * EASE[n][0], drag: LANE[i].drag * EASE[n][1] })), /* an old lane: roll and drag eased by matter. Snow packs to a hard fast track (strongest memory), mud keeps a slick rut, sand barely firms up */ R0 = 5.6; /* LANE: a pressed trail is the same matter, rolling easier */ // the layer is tuned to the standard ball
export function makeLoose(board, cover) {
  const O = makeGrid(board.W, board.H, R0, 20261227);
  const key = cover.mat + '/' + (cover.depth || '') + '/' + (cover.bury || ''), had = board.pour && board.pour.key === key ? board.pour : null; /* the board keeps its first pour for the next tries */
  O.setup(cover.mat, [], board.holes, board.walls.filter((w) => !w.outer).map((w) => [w.x0, w.x1, w.z0, w.z1]), null, null, { pour: had, keep: had ? null : (p) => { p.key = key; board.pour = p; } });
  const FL = cover.mat === 'sand' && cover.flow ? { k: cover.flow === true ? 1 : +cover.flow, heaps: cover.heaps, fill: cover.fill === undefined ? 5 : cover.fill, bury: cover.bury, capH: Math.min(...board.walls.map((w) => w.h)) - 1.5 } : cover.heaps ? { k: 0, heaps: cover.heaps } : null; /* run 6 Sand: sand that the tilt moves (cover.flow), starting heaps (cover.heaps), holes that fill (cover.fill mm), a buried finish (cover.bury mm) */
  for (const hh of board.holes) hh.shut = false; O.flowSetup(FL); O.shut.forEach((v, n) => { board.holes[n].shut = !!v; });
  O.holeNews = () => { const e = O.hole; O.hole = null; if (e) for (const [n, what] of e) board.holes[n].shut = what === 'full'; return e; }; /* holes that filled up or were dug out since the last call: [[hole number, 'full' | 'open']] */
  let n = 0;
  O.supportAt = (x, z) => O.support(x, z) - R0;       // the ground's height under a ball here (it rests on the packed floor)
  O.depthAt = O.topAt = (x, z) => O.top(x, z);         // the surface's height
  // A lane packed before the ball got here (an earlier pass, or the last try) rolls easier than ground the ball is packing as it goes.
  // The ball always presses its own footprint, so the lane is looked for just ahead of it, on ground this pass has not touched.
  O.matAt2 = O.matAt; O.matAt = (x, z, ball) => { const c = O.matAt2(x, z); if (!c || c.kind > 2) return null;
    if (ball) { const sp = Math.hypot(ball.v.x, ball.v.z); if (sp > 3) { const d = ball.r * 0.9 + 0.6, a = O.matAt2(x + ball.v.x / sp * d, z + ball.v.z / sp * d); if (a && a.packed && a.kind === c.kind) return OLD_LANE[c.kind]; } }
    return c.packed ? LANE[c.kind] : MAT[NAMES[c.kind]]; };
  O.kindAt = (x, z) => { const c = O.matAt2(x, z); return c ? NAMES[c.kind] : null; };
  O.vol = 0; /* what the last press moved, mm3: the ball's coat grows by it (rules/life.js) */
  O.press = (ball) => { O.vol = n++ % 4 === 0 ? O.scrapeTo(ball.p.x, ball.p.z, ball.p.y - (ball.r - R0), ball.v.x, ball.v.z) || 0 : 0; }; // 60 times a second, as it was tuned
  O.step = (dt, tx, tz) => { O.gx = tx; O.gz = tz; O.tick(dt); }; // the tilt paces the pour: sand runs over the part of a hole's rim the tilt drives it to
  O.volume = () => { let s = 0; for (let q = 0; q < O.NN; q++) s += O.S[q]; return s * O.h * O.h; };
  // Ground memory (robert Dec 27: what the ball displaced "will influence the ball's roll on next try, more or less depending on sand mud or snow").
  // get() is the ground as the last try left it; set() lays it under a new try, each matter keeping its own share:
  // snow packs hard and keeps everything; mud keeps its ruts, a little oozed; sand slumps and the wind works on it, so a third is gone.
  const fresh = { S: O.S.slice(), P: O.P.slice(), D: O.D.slice(), K: O.K.slice() }, KEEP = { snow: 1, mud: 0.85, sand: 0.7 };
  O.get = () => ({ S: O.S.slice(), P: O.P.slice(), D: O.D.slice(), K: O.K.slice() });
  O.set = (m) => { if (!m || m.S.length !== O.NN || O.flowK) return; /* sand that moves is a puzzle: every try starts on the first pour */ const k = KEEP[cover.mat] == null ? 0.5 : KEEP[cover.mat];
    for (const f of ['S', 'P', 'D', 'K']) { const a = O[f], b = m[f], c = fresh[f]; for (let q = 0; q < O.NN; q++) a[q] = c[q] + (b[q] - c[q]) * k; }
    O.full = true; O.dirty = [0, O.NZ - 1]; };
  return O;
}
