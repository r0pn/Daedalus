// One material table for everything that touches: ball, floor, walls, loose matter.
// Units: mm, s, kg. Values marked (old) are the numbers the frozen game (maze-1227-1527) was tuned to by hand.
//   density  kg/mm3. With the ball's volume it gives weight: how hard it hits, how deep it sinks, how much it wears.
//   roll     rolling resistance of a ball on this floor, as a share of g
//   rest     share of g the pull must beat to start a resting ball (stops slow drift on a level board)
//   drag     slowing that grows with speed, per second (loose or wet ground)
//   slide    sliding friction against this surface (used by wear and by wall scrub)
//   bounce   share of speed kept in a square hit; a pair bounces with the product of both
//   hard     hardness, N/mm2 (Brinell-like). The softer of two bodies takes the mark.
//   wear     Archard wear rate (dimensionless k). Worn volume = wear x force x slid distance / hard.
//   repose   loose matter only: angle of rest, degrees
//   glide    floors only: 0 the ball rolls, 1 it slides (ice)
export const MAT = {
  // ball materials
  bronze: { density: 8.8e-6, bounce: 0.9, hard: 900, wear: 2e-5, slide: 0.25 },
  // floors
  birch: { density: 0.65e-6, roll: 0.0015, rest: 0.003, drag: 0, slide: 0.3, bounce: 0.42, hard: 26, wear: 6e-4 },
  maple: { density: 0.70e-6, roll: 0.0010, rest: 0.003, drag: 0, slide: 0.25, bounce: 0.45, hard: 48, wear: 4e-4 },
  oak: { density: 0.75e-6, roll: 0.0025, rest: 0.003, drag: 0, slide: 0.35, bounce: 0.42, hard: 37, wear: 5e-4 },
  // a sheet of ice on the board (matter/ice.js). glide: how much of the way from rolling to pure sliding the ball goes (0 rolls, 1 slides:
  // a sliding ball takes the whole pull of the slope, a rolling one 5/7 of it). Almost nothing slows it and nothing holds it still.
  ice: { density: 0.92e-6, roll: 0.0003, rest: 0.0004, drag: 0, slide: 0.03, bounce: 0.5, hard: 4, wear: 1e-3, glide: 0.8 },
  // loose matter lying on a floor as a real layer. How it rolls is here (the frozen game's friction rows); how the layer
  // itself behaves (depth, sink, compact, repose, ooze, fall) is in matter/loose.js LOOSE_MATS, also the frozen game's.
  //   depth mm poured by default; film mm the ball can never push away; sink share of the ball's radius a bronze
  //   11 mm ball sinks into fresh matter (lighter balls sink less, by their pressure); compact share of the scraped
  //   matter that packs down instead of being pushed aside; repose deg; firm extra deg where packed; ooze mm2/s
  //   flattening; push / brake: the steepest slope its ruts and banks can steer / slow a rolling ball with;
  //   dragQ slowing that grows with the square of speed; packed: the row a pressed trail turns into
  sand: { density: 1.6e-6, roll: 0.016, rest: 0.0215, drag: 6.5, dragQ: 0.17, slide: 0.6, bounce: 0.05, hard: 1, wear: 0, packed: 'sandPacked' },
  snow: { density: 0.2e-6, roll: 0.016, /* robert Dec 28 evening on 1635: 'slippery of snow', a little more grip, only a little. The grip is in the drag (6.0 -> 6.8), which brakes a moving ball; the roll number decides at what lean the ball starts and stays as it was (Mac on 1921: at .019 the ball nearly stuck at 1.4 degrees) */ rest: 0.010, /* robert Dec 28 'ease it': the ball sat still on snow until the board leaned 1.2 degrees (a lot of phone); now 0.6 */ drag: 6.8, dragQ: 0.17, slide: 0.1, bounce: 0.05, hard: 0.2, wear: 0, packed: 'snowPacked' },
  mud: { sinks: 1, density: 1.8e-6, roll: 0.018, rest: 0.0215, drag: 7.0, dragQ: 0.2, slide: 0.5, bounce: 0.02, hard: 0.3, wear: 0, packed: 'mudRut' },
  // a pressed trail rolls easier than fresh matter (a second pass in your own rut is faster); the frozen game's rows
  sandPacked: { roll: 0.009, rest: 0.0215, drag: 4.0 }, snowPacked: { roll: 0.006, rest: 0.008, drag: 2.3 } /* a little more grip, in the drag only (was 1.8) */ /* Dec 28: snow glides (robert: 'ease it', and sand, snow, mud must feel different): the ball coasts on its packed lane where sand stops it and mud grabs it */, mudRut: { sinks: 1, roll: 0.010, rest: 0.0215, drag: 5.0 },
  // a floor under more than 0.15 mm of water (matter/water.js): the frozen game's row. It rolls easy and drags a little
  water: { density: 1.0e-6, roll: 0.003, drag: 0.9 },
  // walls
  birchWall: { density: 0.65e-6, bounce: 0.5, /* robert Dec 28 evening on 1635: the bounce is too lively, most on bare wood (.62 since the morning; the frozen game had .42) */ slide: 0.04, hard: 26, wear: 6e-4 }, // bronze 0.9 x 0.62 = 0.56. The frozen game had 0.42 (0.38 as a pair) and slide 0.12: robert Dec 28 'i don't like the friction from the wall, that feels too much and makes the game easier. touching a wall should be a malus ... the bounce might be it': a wall now throws the ball back livelier and brakes it less
  // an impact bag (core/ball.js): stuffed leather padding a wall. The ball sinks into it against a spring and is handed back gently;
  // give: how far in it can go (mm), spring and damp: the push back per mm sunk and per mm/s of sinking (about 0.3 of the speed returns)
  leatherBag: { density: 0.9e-6, bounce: 0.3, slide: 0.15, hard: 2, wear: 0, give: 5, spring: 1300, damp: 36 },
};
export const G = 9810; // mm/s2
export function mat(name) { const m = MAT[name]; if (!m) throw new Error('unknown material: ' + name); return m; }
