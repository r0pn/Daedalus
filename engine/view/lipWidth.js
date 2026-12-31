// How far the floor is cut back round each hole for the wear round (view/lipView.js). Pure numbers: the checks import it too.
export const LIP = 3.2;
export const LIP_MIN = 0.35; // narrower than this the hole keeps its sharp edge: no ring
// How much wider the floor is cut round each hole: LIP, or less where another hole or a wall is near, so two cuts never meet
// (robert Dec 31: holes half covered by floor on run 2 boards 14, 15, 19, 21: cuts 3.2 mm round holes 2-5 mm apart overlapped and broke the floor).
export function lipWidths(board) { const H = board.holes, out = H.map((h, i) => { let w = Math.min(LIP, 0.5 * h.r); /* the cut scales with the hole: half its radius, at most 3.2 mm (generator thread Dec 31: a fixed 3.2 mm doubled a 3.2 mm hole) */
  for (let j = 0; j < H.length; j++) if (j !== i) w = Math.min(w, 0.45 * (Math.hypot(h.x - H[j].x, h.z - H[j].z) - h.r - H[j].r));
  for (const wl of board.walls || []) { const d = wl.round ? Math.hypot(h.x - wl.cx, h.z - wl.cz) - wl.round : Math.hypot(Math.max(wl.x0 - h.x, 0, h.x - wl.x1), Math.max(wl.z0 - h.z, 0, h.z - wl.z1)); w = Math.min(w, 0.9 * (d - h.r)); }
  w = Math.min(w, 0.9 * (board.W / 2 - Math.abs(h.x) - h.r), 0.9 * (board.H / 2 - Math.abs(h.z) - h.r)); return Math.max(0, w); }); return out; }
