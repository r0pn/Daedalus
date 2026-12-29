// One-time import from the frozen game (maze-1227-1527): the 23 boards' geometry and robert's texture pictures.
// Run: node tools/import-old.mjs /path/to/groove/maze/src . Nothing else is ever read from the old code.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const src = process.argv[2], here = path.dirname(new URL(import.meta.url).pathname), root = path.join(here, '..');
const save = (name, dataUrl) => fs.writeFileSync(path.join(root, 'assets', name), Buffer.from(dataUrl.split(',')[1], 'base64'));
const imp = (f) => import(pathToFileURL(path.join(src, f)).href);
const sky = await imp('sky-maps.js'); for (const k of Object.keys(sky.SKYMAPS)) save('sky-' + k + '.jpg', sky.SKYMAPS[k]);
const bi = await imp('tex-birch.js'); save('birch-col.jpg', bi.BIRCH_COL); save('birch-bump.jpg', bi.BIRCH_BMP);
const br = await imp('tex-bronze.js'); save('bronze-col.jpg', br.BRONZE_COL); save('bronze-bump.jpg', br.BRONZE_BMP); save('bronze-rough.jpg', br.BRONZE_RGH);
for (const k of ['sand', 'snow', 'mud']) { const m = await imp('tex-' + k + '.js'); save(k + '-col.jpg', m[k.toUpperCase() + '_COL']); }
const { LEVELS } = await imp('levels.js'), n = LEVELS.filter((l) => !l.bonus).length;
// 'snowed' is left out: its ball starts shut in a box and gets out by turning the phone over, an act the new engine gets in step 6
// The old game shrank every hole to 0.9 of its written radius when it loaded a level (a hidden step). Here the data is the truth: the radius is written as played.
const hr = (h) => [h[0], h[1], +(h[2] * 0.9).toFixed(2)];
// One day across the game: the frozen game moved the sun level by level, from the upper left at dawn round to the upper right at dusk. Measured in the running game (degrees, 0 = from the top of the screen, + = from the left).
const SUN = {"l1": 50, "l2": 48.3, "l3": 46.5, "l4": 44.8, "l5": 43, "l6": 41.3, "l7": 39.6, "l8": 37.8, "l9": 36.1, "l10": 29.8, "l11": 23.3, "l12": 16.8, "l13": 10.2, "l14": 3.7, "l15": -2.9, "l16": -9.5, "l17": -16.1, "l18": -29.4, "l19": -35, "l20": -40.1, "l21": -45.2, "l22": -48.7, "l23": -52};
const out = LEVELS.filter((L) => L.id !== 'snowed').map((L, i) => {
  const f = i / (n - 1), weather = L.rain ? 'rain' : (L.floor === 'snow' || L.id === 'snowed') ? 'snow' : L.floor === 'sand' ? 'sand' : f < 0.3 ? 'dawn' : f < 0.6 ? 'noon' : 'dusk';
  const loose = ['sand', 'snow', 'mud'].includes(L.floor); // in the old data a loose ground was the floor itself; here it is a cover lying on a birch floor
  const o = { id: L.id, name: L.name, floor: loose ? 'birch' : L.floor, ...(loose ? { cover: { mat: L.floor } } : {}), weather, sun: SUN[L.id], start: L.start, end: hr(L.end), walls: L.walls || [], holes: (L.holes || []).map(hr) };
  if (L.medals) o.medals = L.medals; return o; });
fs.writeFileSync(path.join(root, 'levels', 'boards.js'), '// The boards of the frozen game, geometry only (imported once by tools/import-old.mjs). Format: levels/check.js\nexport const BOARDS = [\n' + out.map((o) => '  ' + JSON.stringify(o)).join(',\n') + ',\n];\n');
console.log('imported', out.length, 'boards;', [...new Set(LEVELS.map((l) => l.floor))].join(' '));
