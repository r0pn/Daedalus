// Test boards for sand that moves (run 6 Sand; engine test page only: ?set=sd). Not game boards: each shows one mechanic.
const base = { floor: 'birch', weather: 'noon', ball: { r: 5.6, mat: 'bronze' }, guide: 'none' };
export const SANDLAB = [
  { ...base, id: 'sd-1', name: 'Pour: fill the hole', start: [-18, -58], end: [18, 58, 6.3], holes: [[0, 0, 6.3]], walls: [], cover: { mat: 'sand', flow: true, fill: 5, heaps: [[0, -28, 12, 4]] } },
  { ...base, id: 'sd-2', name: 'Berm: bank it on the wall', start: [-18, -58], end: [18, 58, 6.3], holes: [[14, 26, 6.3]], walls: [[-32.5, 8, -3, 0]], cover: { mat: 'sand', flow: true, fill: 5 } },
  { ...base, id: 'sd-3', name: 'Dig: the finish is under the sand', start: [-18, -58], end: [0, 40, 6.3], holes: [[-16, 0, 6.3]], walls: [], cover: { mat: 'sand', flow: true, fill: 5, bury: 0.9 } },
  { ...base, id: 'sd-4', name: 'Hourglass: a gap lets it trickle', start: [-18, -58], end: [0, 52, 6.3], holes: [], walls: [[-32.5, -2, -3, 0], [2, 32.5, -3, 0]], cover: { mat: 'sand', flow: true, fill: 5, bury: 0.6, heaps: [[0, -30, 16, 4]] } },
  { ...base, id: 'sd-5', name: 'Bog: one firm line', start: [-18, -58], end: [18, 58, 6.3], holes: [[0, 10, 6.3]], walls: [], cover: { mat: 'mud', sink: true, deep: 0.6, firm: [[-24, -12, -66, 30], [-24, 24, 30, 42], [12, 24, 42, 66]] } },
  { ...base, id: 'sd-6', name: 'Mud: stall and lurch', start: [-18, -58], end: [18, 58, 6.3], holes: [[0, 10, 6.3]], walls: [], cover: { mat: 'mud', sink: true, keep: true } },
  { ...base, id: 'sd-7', name: 'The bog (generator r5-23, golden light)', weather: 'golden', ball: { r: 7, mat: 'bronze' }, start: [17.5, 50.27], end: [-20.08, -48.34, 7.42], walls: [[-32.5, 9.5, 8.15, 11.55], [-9.5, 32.5, -29.28, -25.88]], holes: [], cover: { mat: 'mud', sink: true, deep: 0.8, firm: [[-28, 26, 40.76, 59.78], [-28, -14, -8.15, 59.78], [-28, 28, -19.02, 0], [14, 28, -57.06, 0], [-28, 28, -57.06, -39.4]] } },
];
