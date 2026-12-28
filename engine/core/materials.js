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
export const MAT = {
  // ball materials
  bronze: { density: 8.8e-6, bounce: 0.9, hard: 900, wear: 2e-5, slide: 0.25 },
  // floors
  birch: { density: 0.65e-6, roll: 0.0015, rest: 0.003, drag: 0, slide: 0.3, bounce: 0.42, hard: 26, wear: 6e-4 },
  maple: { density: 0.70e-6, roll: 0.0010, rest: 0.003, drag: 0, slide: 0.25, bounce: 0.45, hard: 48, wear: 4e-4 },
  oak: { density: 0.75e-6, roll: 0.0025, rest: 0.003, drag: 0, slide: 0.35, bounce: 0.42, hard: 37, wear: 5e-4 },
  // loose matter lying on a floor as a real layer (matter/loose.js). One rule for all; only these numbers change (old):
  //   depth mm poured by default; film mm the ball can never push away; sink share of the ball's radius a bronze
  //   11 mm ball sinks into fresh matter (lighter balls sink less, by their pressure); compact share of the scraped
  //   matter that packs down instead of being pushed aside; repose deg; firm extra deg where packed; ooze mm2/s
  //   flattening; push / brake: the steepest slope its ruts and banks can steer / slow a rolling ball with;
  //   dragQ slowing that grows with the square of speed; packed: the row a pressed trail turns into
  sand: { density: 1.6e-6, roll: 0.0215, rest: 0.0215, drag: 0, dragQ: 0.032, slide: 0.6, bounce: 0.05, hard: 1, wear: 0, depth: 2.6, film: 0.08, sink: 0.16, compact: 0.12, repose: 33, firm: 0, ooze: 0, push: 0.012, brake: 0.003, packed: 'sandPacked' },
  snow: { density: 0.2e-6, roll: 0.0215, rest: 0.0215, drag: 0, dragQ: 0.032, slide: 0.1, bounce: 0.05, hard: 0.2, wear: 0, depth: 3.0, film: 0.15, sink: 0.3, compact: 0.6, repose: 42, firm: 18, ooze: 0, push: 0.012, brake: 0.003, packed: 'snowPacked' },
  mud: { density: 1.8e-6, roll: 0.0215, rest: 0.0215, drag: 0, dragQ: 0.032, slide: 0.5, bounce: 0.02, hard: 0.3, wear: 0, depth: 2.2, film: 0.3, sink: 0.38, compact: 0.25, repose: 30, firm: 10, ooze: 0.15, push: 0.012, brake: 0.003, packed: 'mudRut' },
  // a pressed trail rolls easier than fresh matter (a second pass in your own rut is faster)
  sandPacked: { roll: 0.013, rest: 0.013, dragQ: 0.032 }, snowPacked: { roll: 0.011, rest: 0.011, dragQ: 0.032 }, mudRut: { roll: 0.013, rest: 0.013, dragQ: 0.032 },
  // water standing on a floor (matter/water.js): wade = slowing that grows with the square of speed, for a ball standing 1 mm deep in it
  water: { density: 1.0e-6, wade: 0.012 },
  // walls
  birchWall: { density: 0.65e-6, bounce: 0.42, slide: 0.12, hard: 26, wear: 6e-4 }, // bronze 0.9 x 0.42 = 0.38 (old)
};
export const G = 9810; // mm/s2
export function mat(name) { const m = MAT[name]; if (!m) throw new Error('unknown material: ' + name); return m; }
