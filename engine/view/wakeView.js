// The water the ball stirs: bow wave, the V of the wake, and the foam it leaves. Picture only: no rule reads it.
// Moved over from the pond of the painted demo (groove/demo2/src/ground.js, robert Dec 17: "curious if shaders should help";
// the Half-Life Alyx bottle lesson: the eye wants the surface, the depth and the foam, not the physics).
// A sheet of heights on the water's own 1 mm grid, run as a wave: each cell is pulled toward its four neighbours, so a push
// travels, meets a wall or a dry shore and comes back. The ball pushes the water down where it is and lets it rise where it
// was: that alone gives the bow wave and the V behind. Where it goes fast it leaves foam, which thins into bubbles and pops.
import * as THREE from 'three';
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function half(v) { f32[0] = v; const x = u32[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 0xff) - 112, m = x & 0x7fffff; if (e <= 0) return e < -10 ? s : s | ((m | 0x800000) >> (14 - e)); return e >= 31 ? s | 0x7c00 : s | (e << 10) | (m >> 13); } // a number as 16 bits: phones filter these textures, not always the 32 bit ones
const K = 0.16, DAMP = 0.975, FOAM_LIFE = 2.2; // wave speed about 24 mm a second a step (two steps a frame: slower than a rolling ball, so the waves fold into a V); a wave dies in about a second; foam lasts about two
export function makeWake(WAT) { const NX = WAT.NX, NZ = WAT.NZ, N = NX * NZ, h = new Float32Array(N), vel = new Float32Array(N), foam = new Float32Array(N), wet = new Uint8Array(N);
  const data = new Uint16Array(N * 2), tex = new THREE.DataTexture(data, NX, NZ, THREE.RGFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  let live = 0, had = false, lx = 0, lz = 0, clean = true;
  const cellOf = (x, z) => [(x - WAT.X(0)) / (WAT.X(1) - WAT.X(0)), (z - WAT.Z(0)) / (WAT.Z(1) - WAT.Z(0))];
  function dab(x, z, rad, amt, fm) { const [ci, cj] = cellOf(x, z), r = Math.max(2.2, rad), i0 = Math.max(1, Math.floor(ci - r)), i1 = Math.min(NX - 2, Math.ceil(ci + r)), j0 = Math.max(1, Math.floor(cj - r)), j1 = Math.min(NZ - 2, Math.ceil(cj + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i - ci, j - cj) / r, k = j * NX + i; if (d >= 1 || WAT.D[k] < .1) continue; const w = (1 - d * d) * (1 - d * d); h[k] += w * amt; if (fm) foam[k] = Math.min(1, foam[k] + w * fm); } live = 3; }
  function step() { for (let k = 0; k < N; k++) wet[k] = WAT.D[k] > .1 ? 1 : 0;
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (!wet[k]) { vel[k] = 0; h[k] *= .8; continue; } const c = h[k];
      const a = wet[k - 1] ? h[k - 1] : c, b = wet[k + 1] ? h[k + 1] : c, e = wet[k - NX] ? h[k - NX] : c, f = wet[k + NX] ? h[k + NX] : c, lap = a + b + e + f - 4 * c; // a dry neighbour is a wall: the wave comes back
      vel[k] = (vel[k] + K * lap) * (WAT.D[k] < .3 ? .93 : DAMP); h[k] = c + .03 * lap; } // the small share of smoothing kills the cell-sized checkerboard a grid likes to ring with; waves die in the shallows
    for (let k = 0; k < N; k++) h[k] += vel[k]; }
  return { tex, h, foam,
    // the ball: where it is (mm), how fast (mm/s), its radius, the water's depth under it
    ball(x, z, vx, vz, r, depth, contact) { if (depth < .12 || !contact) { had = false; return; } const sp = Math.hypot(vx, vz), rad = Math.min(r * .8, 2 + r * .45);
      if (!had) { had = true; lx = x; lz = z; dab(x, z, rad * 1.4, -.25 * Math.min(1, depth), .25); return; } // it enters: the water is knocked down and springs back as a ring
      const d = Math.hypot(x - lx, z - lz); if (d > .25) { const a = Math.min(.5, .12 + .0035 * sp) * Math.min(1, .3 + depth * .7); dab(x, z, rad, -a, 0); dab(lx, lz, rad, a * .92, Math.max(0, sp - 35) * .004); lx = x; lz = z; } }, // foam only behind a ball that hurries
    tick(dt) { if (live <= 0) { if (!clean) { h.fill(0); vel.fill(0); foam.fill(0); data.fill(0); tex.needsUpdate = true; clean = true; } return; } clean = false; live -= dt; step(); step(); const fk = Math.exp(-dt / FOAM_LIFE); let en = 0;
      for (let k = 0; k < N; k++) { const fo = foam[k] *= fk; if (fo > .02 || Math.abs(h[k]) > .004) en = 1; data[k * 2] = half(h[k]); data[k * 2 + 1] = half(fo); } if (en) live = Math.max(live, .5); tex.needsUpdate = true; },
    clear() { tex.dispose(); } };
}
