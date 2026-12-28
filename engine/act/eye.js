// Where the eye goes when the ball is tiny: from the window over the box it eases down behind the ball, low and wide,
// over its right shoulder (the frozen game's shrink camera, robert Dec 25-26). Pure numbers: the stage draws it once
// view/stage.js takes an eye (hook asked for Dec 28); until then the page passes it and the stage ignores it.
const SMALL = 1.5;       // radius in mm under which the eye goes down behind the ball
const EASE = 1 / 90;     // share of the move per frame (about 1.5 s at 60 frames a second)

export function eyeFor(run, k) {
  const b = run.ball, small = b.r < SMALL && run.state === 'play';
  k = small ? Math.min(1, k + EASE) : run.state === "play" ? Math.max(0, k - 2 * EASE) : 0; const e = k * k * (3 - 2 * k); // growing back, the eye rises over 0.75 s (it snapped up in one frame: Mac check of act-1228-0228)
  const H = run.eyeH || (run.eyeH = { x: 0, z: -1 }), sp = Math.hypot(b.v.x, b.v.z);
  if (sp > 0.2 * b.r) { const ux = b.v.x / sp, uz = b.v.z / sp, f = Math.min(1, sp / (2 * b.r)) * 0.07; H.x += (ux - H.x) * f; H.z += (uz - H.z) * f; const n = Math.hypot(H.x, H.z) || 1; H.x /= n; H.z /= n; }
  const r = b.r, B0 = 4.6 * r, up = 1.5 * r, ahead = 12 * r, W = run.board.W / 2, Hh = run.board.H / 2, walls = run.board.walls;
  const inWall = (x, z) => Math.abs(x) > W - 0.3 || Math.abs(z) > Hh - 0.3 || walls.some((w) => !w.outer && x > w.x0 - 0.3 && x < w.x1 + 0.3 && z > w.z0 - 0.3 && z < w.z1 + 0.3);
  let back = B0; for (let d = 0.25 * r; d <= B0; d += 0.125 * r) if (inWall(b.p.x - H.x * d, b.p.z - H.z * d)) { back = Math.max(0.25 * r, d - 0.3); break; } // never behind a wall
  let side = 0.6 * r; { const cx = b.p.x - H.x * back, cz = b.p.z - H.z * back; if (inWall(cx - H.z * side, cz + H.x * side)) side = inWall(cx + H.z * side, cz - H.x * side) ? 0 : -side; } // over the right shoulder, the left one by a wall
  const pos = [b.p.x - H.x * back - H.z * side, b.p.y - r + up, b.p.z - H.z * back + H.x * side];
  const look = [b.p.x + H.x * ahead - H.z * side * 0.3, b.p.y - r + 0.1 * r, b.p.z + H.z * ahead + H.x * side * 0.3];
  return { k: e, raw: k, pos, look, fov: 90,
    turn(tx, tz) { const bx = tx * -H.z - tz * H.x, bz = tx * H.x - tz * H.z, f = Math.min(1, e * 1.5); return [tx + (bx - tx) * f, tz + (bz - tz) * f]; } };
}
