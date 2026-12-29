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
export const TRACKS = { 1: G1 };
