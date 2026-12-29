// The first gravity test track (Dec 29): a big drop, a steep start, flatter stretches and rises that only momentum carries, bends
// that lift the ball up the wall by themselves, one full turn of a descending spiral that passes under itself.
// Slopes are mm of drop per 100 mm (negative = a rise). Tuned with gravity/test.mjs, which prints speed and climb at every bend.
export const G1 = [
  ['s', 600, 45], ['s', 400, 8],
  ['t', 80, 800, 7], ['s', 300, 5], ['t', -120, 850, 6],
  ['s', 800, 30], ['s', 900, -6], ['gate'],
  ['t', 180, 950, 5], ['s', 400, 9], ['t', -50, 1100, 7], ['t', 50, 1100, 7],
  ['s', 1000, 40], ['s', 1000, -9], ['s', 500, 1], ['gate'],
  ['t', -360, 850, 5], ['s', 500, 9],
  ['t', 90, 950, 4], ['s', 600, 2],
  ['t', -150, 800, 6], ['s', 400, 8], ['t', 150, 800, 6],
  ['s', 900, 42], ['s', 400, 0], ['t', 120, 820, 4], ['s', 500, 10], ['t', -100, 760, 4], ['s', 600, -8], ['s', 800, 3],
];
export const TRACKS = { 1: G1 };
