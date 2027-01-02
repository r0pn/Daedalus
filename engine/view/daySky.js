// The sky that moves (matter/day.js): a dome only the ball's mirror picture sees. Two neighbouring sky pictures of the six are blended by
// the clock, both turned so their glow stays under the real sun; the clouds drift, each picture at its own pace; the sun (or the moon) is
// drawn on top where the light really comes from. The pictures hold no sun of their own (tools/day-skies.py).
import * as THREE from 'three'; import { loadImage } from './assets.js';
import morning from '../assets/day-morning.jpg'; import noon from '../assets/day-noon.jpg'; import golden from '../assets/day-golden.jpg';
import sunset from '../assets/day-sunset.jpg'; import dusk from '../assets/day-dusk.jpg'; import night from '../assets/day-night.jpg';
const PICS = [morning, noon, golden, sunset, dusk, night], SUNX = 313 / 1024; // the column of every picture that lies under its sun
const DRIFT = 0.0012; // turns a second

export async function makeDaySky(scene, renderer) {
  const tex = await Promise.all(PICS.map(async (p) => { const t = new THREE.Texture(await loadImage(p)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }));
  for (const t of tex) renderer.initTexture(t); /* all six on the graphics side now, not when the hour first reaches them */
  const U = { a: { value: tex[0] }, b: { value: tex[1] }, t: { value: 0 }, turn: { value: 0 }, gain: { value: 1 }, sun: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Color() }, drift: { value: new THREE.Vector2() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D a, b; uniform float t, turn, gain; uniform vec3 sun, col; uniform vec2 drift; varying vec3 d;
      vec3 at(sampler2D s, vec3 n, float o) { float y = asin(clamp(n.y, 0., 1.)) / 1.5707963; /* the last degrees overhead are one colour: a picture's top row is a single point of sky */ float u = atan(n.z, n.x) / 6.2831853 + turn + o * (1. - y); return texture2D(s, vec2(u, min(y, .985))).rgb; }
      void main() { vec3 n = normalize(d), c = mix(at(a, n, drift.x), at(b, n, drift.y), t) * gain; float k = dot(n, sun);
        c += col * (smoothstep(.9986, .9994, k) * 6. + .5 * pow(max(k, 0.), 300.) + .08 * pow(max(k, 0.), 24.)) * step(0., n.y);
        gl_FragColor = vec4(mix(vec3(.011, .006, .003), c, smoothstep(-.02, .01, n.y)), 1.); }` }); /* under the horizon is the dark room, as in the still pictures */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24), mat); dome.frustumCulled = false; dome.renderOrder = -10; dome.visible = false; dome.castShadow = dome.receiveShadow = false; dome.name = 'day sky'; scene.add(dome);
  return { dome,
    // o: matter/day.js day(T). sunDir: where the light stands over the level board
    set(o, sunDir, now) { U.a.value = tex[o.i]; U.b.value = tex[o.i + 1]; U.t.value = o.t; U.gain.value = o.gain; U.sun.value.copy(sunDir).normalize(); U.col.value.setRGB(o.sun[0], o.sun[1], o.sun[2]).multiplyScalar(o.disc);
      const az = o.glow * Math.PI / 180; U.turn.value = SUNX - Math.atan2(-Math.cos(az), -Math.sin(az)) / (2 * Math.PI); U.drift.value.set((now * DRIFT * (1 + 0.35 * (o.i % 2))) % 1, (now * DRIFT * (1 + 0.35 * ((o.i + 1) % 2))) % 1); } };
}
