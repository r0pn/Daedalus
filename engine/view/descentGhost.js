// The player's best run on a board, rolling along with them in a race: the same ball, thin as breath. path: x, z in tenths of a mm, 30 a second,
// from the ball's first roll. No shadow, no mark on the board, and it never touches the real ball.
import * as THREE from 'three';
export function makeGhost(scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; void main() { float e = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(1., .78, .45, .09 + .55 * e * e); }' })); m.name = 'ghost'; m.frustumCulled = false; scene.add(m); let path = null, size = 1;
  const G = { set(p, r) { path = p && p.length > 3 ? p : null; size = r; m.scale.setScalar(path ? r : 1e-4); G.at(0); }, // never hidden, only too small to see: its shader is then built with the first board
    at(t) { if (!path) { m.position.set(0, -500, 0); return; } const n = path.length / 2, f = Math.min(n - 1.001, t * 30), i = Math.floor(f), k = f - i; if (t * 30 >= n + 6) { m.position.set(0, -500, 0); return; } m.position.set((path[2 * i] * (1 - k) + path[2 * i + 2] * k) / 10, size, (path[2 * i + 1] * (1 - k) + path[2 * i + 3] * k) / 10); } };
  G.set(null, 1); return G;
}
