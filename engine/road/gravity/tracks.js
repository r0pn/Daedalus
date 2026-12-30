// Tracks of the gravity run. ['s', length, slope], ['t', degrees (>0 right), radius, slope], ['gate']. slope = mm of drop per 100 mm (negative climbs).
// Track 1 (second shape, Dec 29): a calm start where the lean shows, a dive, sweepers with wall rides, humps, a spiral down, a climb, a last dive.
export const G1 = [
  ['s', 1300, 10],                                  // calm: the ball rolls off slowly, lean it and see it move
  ['s', 1200, 58], ['s', 500, 8],                   // the dive
  ['t', 100, 1300, 10], ['s', 500, 12], ['t', -140, 1200, 11],
  ['s', 800, 36], ['s', 500, -10], ['s', 600, 32], ['s', 600, -4], ['gate'],   // two humps
  ['t', 200, 1400, 10], ['s', 500, 14], ['t', -60, 1800, 12], ['t', 60, 1800, 12],
  ['s', 1500, 52], ['s', 1000, -12], ['s', 500, 4], ['gate'],                  // the big drop and a rise that takes some speed back
  ['t', -400, 1200, 9],                                                        // spiral down, more than once round
  ['s', 600, 12], ['t', 110, 1000, 8], ['s', 500, 22], ['t', -150, 900, 8], ['s', 400, 12], ['t', 150, 900, 8],
  ['s', 1300, 52], ['s', 600, 0], ['t', 120, 1600, 5], ['s', 800, -10], ['s', 900, 2],
];
// Track 2: a short look at the side shapes: a tall half pipe through a fast bend, then flat boards on a straight and through a bend.
export const G2 = [
  ['s', 1300, 10], ['s', 1200, 55], ['s', 400, 8],
  ['sides', 'tall', 'tall'], ['t', 170, 1100, 10], ['sides', null, null], ['s', 700, 12], ['gate'],
  ['sides', 'flat', 'flat'], ['s', 1200, 25], ['t', -90, 1300, 8], ['sides', null, null], ['s', 600, 10], ['gate'],
  ['sides', null, 'flat'], ['t', 120, 1000, 8], ['sides', 'tall', null], ['t', -200, 1000, 9], ['sides', null, null], ['s', 900, 30], ['s', 700, -8], ['s', 900, 2],
];
export const TRACKS = { 1: G1, 2: G2 };
