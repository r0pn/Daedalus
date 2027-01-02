// Beeswax (level.wax). robert Jan 1: 'wax should affect the ball steer for a bit then fade. we should see the wax covering the ball ... then
// the wax residue marks the wood as it disappears from the ball. the residue should be removed from the ball's circumference realistically'.
// The ball picks wax up where it touches a patch, place by place on its skin. Every place gives a share back to clean wood each time it comes
// round under the ball, so the marks follow the ball's turns and thin out with every one. b.wax (0..1) is how much the steering is dulled
// (core/ball.js waxGrip): up within a few mm of wax, down with the distance rolled, in the same measure as the skin empties.
export const FADE = 70; // mm of rolling on clean wood that take the wax down to a third, whatever the ball's size
export const SW = 64, SH = 32; const RR = 0.55, CR = Math.cos(RR); // the skin map (lat-long in the ball's own frame); the patch of skin that touches, in radians
const ROW = Array.from({ length: SH }, (_, j) => { const th = (j + 0.5) / SH * Math.PI; return [Math.cos(th), Math.sin(th)]; }), COL = Array.from({ length: SW }, (_, i) => { const ph = ((i + 0.5) / SW - 0.5) * 2 * Math.PI; return [Math.cos(ph), Math.sin(ph)]; });

export function makeWax(board) {
  const skin = new Float32Array(SW * SH), give = 2 * Math.PI / (FADE * RR * 1.1); // per mm under the ball: one turn then costs each place exactly what the steering wins back in that distance
  const X = { skin, rev: 0, left: [], n: 0, far: 0, any: false, // left: what came off onto the wood, [x, z, way x, way z, how thick 0..1, mm rolled]; n counts them all
    // once a step, after the ball moved. down: the room's down as the ball's skin sees it
    step(b, dt, down) { const sp = Math.hypot(b.v.x, b.v.z); if (!b.contact || b.hole) return; const on = board.waxAt(b.p.x, b.p.z); if (!on && !X.any) return;
      const ds = sp * dt; b.wax = on ? b.wax + (1 - b.wax) * (1 - Math.exp(-ds / (0.5 * b.r + 0.5))) : b.wax * Math.exp(-ds / FADE); if (b.wax < 0.01) b.wax = 0;
      X.far += ds; const st = 0.1 * b.r; if (X.far < st) return; const d = X.far, [lx, ly, lz] = down(); X.far = 0; X.rev++; let sum = 0, wt = 0;
      const t0 = Math.acos(Math.max(-1, Math.min(1, ly))), j0 = Math.max(0, Math.floor((t0 - RR) / Math.PI * SH)), j1 = Math.min(SH - 1, Math.ceil((t0 + RR) / Math.PI * SH));
      for (let j = j0; j <= j1; j++) for (let i = 0; i < SW; i++) { const c = ROW[j][1] * (COL[i][0] * lx + COL[i][1] * lz) + ROW[j][0] * ly; if (c < CR) continue; const n = j * SW + i, w = (c - CR) / (1 - CR);
        if (on) skin[n] += (1 - skin[n]) * Math.min(1, w * d / (0.3 * b.r)); else { sum += skin[n] * w; wt += w; skin[n] *= Math.exp(-give * d * Math.min(1, 1.5 * w)); } }
      if (on) X.any = true; else { const a = wt ? sum / wt : 0; const th = 0.55 * b.wax + 0.45 * a * b.wax + 0.1 * a; /* one smear that thins as the ball comes clean, a little heavier each time the thick of the patch comes round (robert Jan 2: 'a thinner trail and perhaps less spotty') */ if (th > 0.03 && sp > 1) { X.left.push([b.p.x, b.p.z, b.v.x / sp, b.v.z / sp, th, d]); X.n++; if (X.left.length > 256) X.left.shift(); } if (!b.wax) { let m = 0; for (const s of skin) if (s > m) m = s; if (m < 0.03) { skin.fill(0); X.any = false; } } } } };
  return X;
}
