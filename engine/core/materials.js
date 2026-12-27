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
  // loose matter lying on a floor (step 4 gives these depth and flow; until then they are plain slow floors)
  sand: { density: 1.6e-6, roll: 0.016, rest: 0.016, drag: 6.5, slide: 0.6, bounce: 0.05, hard: 1, wear: 0, repose: 33 },
  snow: { density: 0.2e-6, roll: 0.016, rest: 0.016, drag: 6.0, slide: 0.1, bounce: 0.05, hard: 0.2, wear: 0, repose: 45 },
  mud: { density: 1.8e-6, roll: 0.018, rest: 0.018, drag: 7.0, slide: 0.5, bounce: 0.02, hard: 0.3, wear: 0, repose: 20 },
  // walls
  birchWall: { density: 0.65e-6, bounce: 0.42, slide: 0.12, hard: 26, wear: 6e-4 }, // bronze 0.9 x 0.42 = 0.38 (old)
};
export const G = 9810; // mm/s2
export function mat(name) { const m = MAT[name]; if (!m) throw new Error('unknown material: ' + name); return m; }
