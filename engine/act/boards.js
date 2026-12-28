// Test boards for the act slot and live size: one verb per board, so each can be kept or killed by hand.
// Same format as levels/boards.js plus `acts` (act/acts.js). Millimetres on the 65 x 141.3 design box, x right, z down the screen.
const base = { floor: 'birch', weather: 'dawn', sun: 50 };
export const ACT_BOARDS = [
  { ...base, id: 'act-plug', name: 'Plugs pop',
    // an S road; the shortcut across each bend runs over an old dowel. Come near and it knocks, then drops out
    start: [-20, -58], end: [20, 56, 6.3], walls: [[-32.5, 12, -30, -26], [-12, 32.5, 14, 18]], holes: [[26, 0, 6.3], [-26, 46, 6.3]],
    acts: [{ kind: 'open', hole: [2, -8, 6.3], when: { zone: [-4, -55, 10] } }, { kind: 'open', hole: [-2, 36, 6.3], when: { zone: [-8, -6, 13] } }] },
  { ...base, id: 'act-gate', name: 'Gate rises',
    // two lanes: the left one is open and fast, the right one slaloms past holes. Commit to the left and the maze shuts it
    start: [0, -58], end: [0, 58, 6.3], walls: [[-2, 2, -40, 40]], holes: [[25.5, -10, 6.3], [8.5, 22, 6.3]],
    acts: [{ kind: 'gate', wall: [-32.5, -2, 30, 34], up: true, when: { zone: [-17, -34, 11] } }] },
  { ...base, id: 'act-lean', name: 'Board leans',
    // straight down the middle between two rows of holes; twice the knobs turn by themselves and lean the board toward a row
    start: [0, -58], end: [0, 58, 6.3], walls: [], holes: [[22, -30, 6.3], [22, 2, 6.3], [22, 34, 6.3], [-22, -14, 6.3], [-22, 18, 6.3], [-22, 50, 6.3]],
    acts: [{ kind: 'lean', deg: [2.5, 0], hold: 1.2, when: { zone: [0, -28, 10] } }, { kind: 'lean', deg: [-2.5, 0], hold: 1.2, when: { zone: [0, 10, 10] } }] },
  { ...base, id: 'act-learn', name: 'Maze learns your line',
    // a block in the middle, a lane each side. From the second try on, the lane you took last time is gated shut at the start
    start: [0, -58], end: [0, 58, 6.3], walls: [[-8, 8, -30, 30]], holes: [[-27, 18, 5.5], [27, -18, 5.5], [-21, 54, 6.3], [21, 54, 6.3]],
    acts: [{ kind: 'learn', lanes: [[-32.5, -8, -2, 2], [8, 32.5, -2, 2]] }] },
  { ...base, id: 'act-shrink', name: 'Shrink token',
    // the straight line meets a wall with a mouse hole too small for the ball. The token in front of it shrinks you to fit;
    // past the wall a second token gives your size back. The long way round, at full size, goes through the gap on the right
    start: [0, -58], end: [0, 58, 6.3], walls: [[-32.5, -4, -2, 2], [4, 12.5, -2, 2]], holes: [[-20, 30, 6.3], [20, 38, 6.3], [-24, -36, 6.3]],
    acts: [{ kind: 'size', at: [0, -18], r: 2.8 }, { kind: 'size', at: [0, 14], r: 5.6 }] },
  { ...base, id: 'act-tiny', name: 'Tiny (10x)',
    // the frozen game's shrink malus: one token, ten times smaller, in a field of holes that a full ball rolls over the gaps of
    start: [0, -58], end: [0, 58, 6.3], walls: [], holes: [[-14, -10, 6.3], [14, -10, 6.3], [0, 8, 6.3], [-16, 26, 6.3], [16, 26, 6.3], [0, 42, 6.3]],
    acts: [{ kind: 'size', at: [0, -40], r: 0.56 }] },
  { ...base, id: 'act-all', name: 'All at once', weather: 'noon',
    // one road with every verb: a dowel on the first bend, the maze's memory at the fork, a shrink token you can steer
    // round, and a gate that drops open a shortcut for whoever took the right lane (the maze letting you have one)
    start: [-20, -60], end: [22, 58, 6.3], walls: [[-32.5, 8, -40, -36], [-6, 6, -14, 24], [-10, 14, 38, 42]], holes: [[24, -54, 6.3], [-27.5, -2, 5], [-24, 54, 6.3]],
    acts: [{ kind: 'open', hole: [14, -22, 6.3], when: { zone: [6, -54, 10] } }, { kind: 'learn', lanes: [[-32.5, -6, 4, 8], [6, 32.5, 4, 8]] },
      { kind: 'gate', wall: [14, 32.5, 38, 42], up: false, when: { zone: [19, 26, 10] } }, { kind: 'size', at: [-27, 30], r: 4.2 }] },
];
