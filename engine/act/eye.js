// Where the eye goes when the ball is tiny: from the window over the box it eases down behind the ball, low and wide,
// over its right shoulder (the frozen game's shrink camera, robert Dec 25-26). Pure numbers: the stage draws it once
// view/stage.js takes an eye (hook asked for Dec 28); until then the page passes it and the stage ignores it.
const SMALL = 1.5;       // radius in mm under which the eye goes down behind the ball
const EASE = 1 / 90;     // share of the move per frame (about 1.5 s at 60 frames a second)

export function eyeFor(run, k) {
  const b = run.ball, small = b.r < SMALL && run.state === 'play';
  k = small ? Math.min(1, k + EASE) : 0; const e = k * k * (3 - 2 * k);
  const H = run.eyeH || (run.eyeH = { x: 0, z: -1 }), sp = Math.hypot(b.v.x, b.v.z);
  if (sp > 0.2 * b.r) { const ux = b.v.x / sp, uz = b.v.z / sp, f = Math.min(1, sp / (2 * b.r)) * 0.07; H.x += (ux - H.x) * f; H.z += (uz - H.z) * f; const n = Math.hypot(H.x, H.z) || 1; H.x /= n; H.z /= n; }
  const r = b.r, back = 4.6 * r, side = 0.6 * r, up = 1.5 * r, ahead = 12 * r;
  const pos = [b.p.x - H.x * back - H.z * side, b.p.y - r + up, b.p.z - H.z * back + H.x * side];
  const look = [b.p.x + H.x * ahead - H.z * side * 0.3, b.p.y - r + 0.1 * r, b.p.z + H.z * ahead + H.x * side * 0.3];
  return { k: e, raw: k, pos, look, fov: 90,
    turn(tx, tz) { const bx = tx * -H.z - tz * H.x, bz = tx * H.x - tz * H.z, f = Math.min(1, e * 1.5); return [tx + (bx - tx) * f, tz + (bz - tz) * f]; } };
}
