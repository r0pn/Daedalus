// Backrooms (the designers' last run, Dec 30, and robert Dec 31: 'a good animation of the ball falling in a hole and jumping out of another hole.
// the speedier you fall the higher you get ejected. perhaps holes are drilled at an angle? and you can jump over walled sections with the right speed').
// Data only. Millimetres on the 65 x 141.3 design box (z is squeezed by 0.736 on the played board).
export const BACKROOMS = [
  { id: 'backrooms-1', name: 'Board 24', floor: 'birch', weather: 'fluoro', guide: 'none', fall: 'abyss',
    // three rooms, two walls from side to side: the only way down is through the holes
    start: [-22, -62.5],
    walls: [[-32.5, 32.5, -19.02, -12.91], [-32.5, 32.5, 24.46, 30.57]],
    // roll hard into the top room's hole and the angled hole in the middle room throws you over the next wall; too slow and you land in the middle room,
    // where a second pair of holes takes you back to the top for another run at it
    portals: [
      { in: [20, -32.61, 6.3], out: [-18, 0, 6.3], dir: 72, lean: 55, kick: 3.3 },
      { in: [20, 10.87, 6.3], out: [20, -59.78, 6.3], dir: 200, lean: 65, kick: 1.2 }, /* out in the top room's far corner, off the start's straight roll (Mac on 1943: the start sat right above it) */
    ],
    holes: [[2, 10.87, 6.3]],
    end: [12, 54.35, 6.3] },
];
