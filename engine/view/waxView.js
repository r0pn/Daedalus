// What a waxed ball leaves on the wood (matter/wax.js `left`): one narrow soft smear along its way, strong right after the patch, thinner and
// fainter as the ball comes clean; over an older smear it adds nothing (the thicker of the two stays). They are drawn into the guide's picture as blue without paint (view/guideView.js reads blue over red as wax).
import * as THREE from 'three'; const NP = 64;
// the two small shaders, one pair for the whole descent
const flat = { depthTest: false, depthWrite: false, toneMapped: false };
const COPY = new THREE.ShaderMaterial({ ...flat, blending: THREE.NoBlending, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = texture2D(t, u); }' });
const PRINT = new THREE.ShaderMaterial({ ...flat, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { s: { value: new THREE.Vector2() }, e: { value: 1 } },
  vertexShader: 'attribute vec4 a; attribute vec3 b; uniform vec2 s; uniform float e; varying vec2 q, p; varying float k; void main() { q = position.xy; vec2 o = vec2(position.x * b.y, position.y * b.z); p = a.xy + o.x * a.zw + o.y * vec2(-a.w, a.z); k = b.x; gl_Position = vec4(p * s, 0., 1.); }',
  fragmentShader: `varying vec2 q, p; varying float k; uniform float e;
    float h(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main() { float a = abs(q.y), c = exp(-a * a * 4.5) * smoothstep(1., .75, a) * smoothstep(1., .7, abs(q.x)) * (.82 + .18 * n(p * e)); /* a soft line, no flecks */
      gl_FragColor = vec4(0., 0., c * .5 * smoothstep(0., .9, k), 0.); }` });
// a page that will meet wax builds them at its start, not at a drop
export function warmWax(renderer) { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; const r = makeResidue(1, 1, t, () => {}); r.ready(); r.sync(renderer, { n: 0, left: [] }); r.clear(); t.dispose(); }
export function makeResidue(W, H, tex, use) {
  const rt = new THREE.WebGLRenderTarget(tex.image.width, tex.image.height, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2);
  const copy = new THREE.Mesh(quad, COPY);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad.attributes.position); g.setIndex(quad.index); const A = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3); g.setAttribute('a', A); g.setAttribute('b', B);
  const mat = PRINT; COPY.uniforms.t.value = tex; mat.uniforms.s.value.set(2 / W, 2 / H);
  const prints = new THREE.Mesh(g, mat); prints.frustumCulled = copy.frustumCulled = false; const s1 = new THREE.Scene(), s2 = new THREE.Scene(); s1.add(copy); s2.add(prints); let fresh = false, seen = 0, of = null, first = true;
  return { ready() { fresh = true; },
    sync(renderer, X) { if (!fresh || !X) return; if (X !== of) { of = X; seen = 0; } const k = Math.min(NP, X.n - seen, X.left.length); if (!first && !k) return; const t0 = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
      for (let i = 0; i < k; i++) { const [x, z, dx, dz, th, mm] = X.left[X.left.length - k + i], r = mm / 0.1; A.setXYZW(i, x, z, dx, dz); B.setXYZ(i, th, mm * 2.2, Math.max(0.35, r * (0.1 + 0.24 * th))); mat.uniforms.e.value = 3.4 / Math.max(1, r * 0.5); } if (!k) B.setXYZ(0, 0, 0, 0); /* an empty print at load builds the shader there, not at the first wax */ g.instanceCount = Math.max(1, k); A.needsUpdate = B.needsUpdate = true;
      renderer.setRenderTarget(rt); if (first) { renderer.render(s1, cam); use(rt.texture); } renderer.render(s2, cam); first = false; seen = X.n; renderer.setRenderTarget(t0); renderer.autoClear = ac; },
    clear() { rt.dispose(); quad.dispose(); g.dispose(); } };
}
