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
// Hand track 3, the dense one (robert, Dec 30: 'a much more compact footprint so you don't endlessly run but instead stay packed like a dense roller coaster'):
// lobes of a figure eight stacked under each other, 45 m of track on about 4 x 6.5 m of table. Each lobe: [turn (1 right, -1 left), radius, straight, slope,
// slope of its straights, banked?, pieces before it]. A banked lobe has a tall wall on its outside, and that wall runs on through the first half of the next lobe,
// so a ball still high on it is not dropped onto a low edge. Low edges cannot hold a fast ball in a tight bend, so the open lobes come after a rise and are the
// places where the hand works; the banked ones are the fast ride.
export const dense = (lobes, tail, lead) => { const out = [['set', { respawn: 'gate', offTime: 1.5, keep: 0.7, calm: 0.7, bot: { outer: true, look: 0.9 } }], ['s', 900, 10], ['edges', 55], ['s', 1000, 40], ...(lead || [])]; let prev = null;
  for (const [sg, R, L, sl, sl2, bk, pre] of lobes) { if (pre) out.push(...pre); const mine = bk ? (sg > 0 ? 'L' : 'R') : null, side = (keep) => ['sides', mine === 'L' || keep === 'L' ? 'tall' : null, mine === 'R' || keep === 'R' ? 'tall' : null];
    out.push(side(prev), ['t', sg * 180, R, sl]); if (L) out.push(['s', L, sl2 ?? sl]); out.push(side(null), ['t', sg * 180, R, sl]); if (L) out.push(['s', L, sl2 ?? sl]); out.push(['gate']); prev = mine; }
  out.push(['sides', prev === 'L' ? 'tall' : null, prev === 'R' ? 'tall' : null], ['s', 700, 6], ['sides', null, null], ['s', tail || 900, 6]); return out; };
export const G3 = dense([[1, 800, 0, 18, 0, 1], [-1, 800, 0, 18, 0, 1], [1, 1100, 400, 7, 7, 0, [['s', 900, -16]]], [-1, 700, 500, 16, 22, 1, [['s', 600, 30]]], [1, 1100, 0, 8, 0, 0, [['s', 900, -16]]], [-1, 650, 0, 20, 0, 1, [['s', 600, 30]]], [1, 650, 0, 20, 0, 1]]);
// Hand track 4: the dense track with the three things robert said yes to on Dec 30 ('ok to jump, bridge, looping'; his picture: a wooden marble tower with
// loops, bowls and stacked rails). A vertical loop straight after the opening dive, a bridge with no edges on the dive after the first open lobe, and a jump
// over a gap after the second. The gate before the jump returns a fallen ball at 2.4 m/s at least, enough to clear it.
const BRIDGE = [['sides', 'none', 'none'], ['s', 800, 22]], JUMP = [['gate', 2400], ['s', 500, 30], ['s', 300, -8], ['gap', 380, 26], ['s', 350, 10]];
export const G4 = [...dense([[1, 800, 0, 18, 0, 1], [-1, 800, 0, 18, 0, 1], [1, 1100, 400, 7, 7, 0, [['s', 900, -16]]], [-1, 700, 500, 16, 22, 1, BRIDGE], [1, 1100, 0, 8, 0, 0, [['s', 900, -16]]], [-1, 650, 0, 20, 0, 1, JUMP], [1, 650, 0, 20, 0, 1]], 900, [['s', 900, 45], ['s', 500, 4], ['loop', 400, 950, 4], ['s', 400, 6], ['gate']])];
export const TRACKS = { 1: G1, 2: G2, 3: G3, 4: G4 };
