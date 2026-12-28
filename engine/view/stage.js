// The stage: renderer, the window camera and the one light path. Every board in every weather is lit by this file
// and nothing else: one sun with a soft shadow, the sky's own light, and the sky reflected in the metal.
import * as THREE from 'three';
import { BOX } from '../core/board.js';
import { WEATHER } from '../matter/weather.js';
import { SKY, loadImage } from './assets.js';

const SUN_EL = 33 * Math.PI / 180, SUN_AZ = 45 * Math.PI / 180; // a low sun from the upper left of the screen
const SUN = new THREE.Vector3(-Math.cos(SUN_EL) * Math.sin(SUN_AZ), Math.sin(SUN_EL), -Math.cos(SUN_EL) * Math.cos(SUN_AZ));
const EYE = 145, LEAN = 2.6; // eye height above the rim (mm); the eye leans more than the board, so the walls read

export function makeStage(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // plain depth compare with a soft radius: every solid thing casts and receives, holes included
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0906);
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.25;
  const sky = new THREE.HemisphereLight(0xffffff, 0x000000, 1); scene.add(sun, sun.target, sky);
  const pmrem = new THREE.PMREMGenerator(renderer); let env = null;
  const st = { renderer, scene, camera, sun, W: BOX.w, H: BOX.h, px: 1, skyColor: new THREE.Color(0.5, 0.5, 0.5) };

  // The box rim is the screen edge: the box follows the real screen, the camera looks straight down through it.
  st.resize = () => {
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; st.px = Math.min(devicePixelRatio || 1, 3);
    renderer.setPixelRatio(st.px); renderer.setSize(w, h, false); st.aspect = h / w; st.H = st.W * Math.max(1.6, st.aspect);
    const s = sun.shadow.camera, r = Math.hypot(st.W, st.H) / 2 + 12; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 10; s.far = 900; s.updateProjectionMatrix();
    return st.aspect;
  };

  // One weather recipe sets all the light. floorColor tints the light bounced up from the board.
  st.setWeather = async (name, floorColor = [0.36, 0.31, 0.25]) => {
    const w = WEATHER[name]; if (!w) throw new Error('unknown weather: ' + name);
    sun.color.setRGB(w.sun[0], w.sun[1], w.sun[2]); sun.intensity = w.sunPower; sun.shadow.radius = w.soft * 0.35;
    sky.color.setRGB(w.skyCol[0], w.skyCol[1], w.skyCol[2]); renderer.toneMappingExposure = 0.82 * w.expo; sky.groundColor.setRGB(floorColor[0], floorColor[1], floorColor[2]); sky.intensity = w.skyPower;
    // the metal reflects the sky above and the board below
    const img = await loadImage(SKY[name]), c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 1024, 256); g.fillStyle = `rgb(${floorColor.map((v) => Math.round(255 * Math.pow(v, 1 / 2.2))).join(',')})`; g.fillRect(0, 256, 1024, 256);
    const grd = g.createLinearGradient(0, 236, 0, 276); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, 'rgba(40,28,18,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 236, 1024, 40); // the walls at the horizon
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
    if (env) env.dispose(); env = pmrem.fromEquirectangular(tex); tex.dispose(); scene.environment = env.texture; scene.environmentIntensity = 0.35 + 0.25 * w.skyPower;
    st.skyColor = new THREE.Color(w.skyCol[0], w.skyCol[1], w.skyCol[2]).multiplyScalar(0.3 * w.skyPower); // what still water mirrors where nothing stands above it
    st.weather = name;
  };

  // up: the world's up seen from the box (from the run). The eye and the sun stay in the room while the box tilts.
  st.frame = (up) => {
    const D = EYE, hw = st.W / 2, hh = st.H / 2, n = 2, ex = up.x / up.y * D * LEAN, ez = up.z / up.y * D * LEAN, y = BOX.wallH;
    camera.position.set(ex, y + D, ez); camera.up.set(0, 0, -1); camera.lookAt(ex, 0, ez); camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective((-hw - ex) * n / D, (hw - ex) * n / D, (ez + hh) * n / D, (ez - hh) * n / D, n, 4000);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // the sun keeps its place in the room: seen from the box it swings against the tilt
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(up.x, up.y, up.z).normalize());
    sun.position.copy(SUN).applyQuaternion(q).multiplyScalar(400); sun.target.position.set(0, 0, 0);
    if (scene.userData.mirror) mirrorPass(scene.userData.mirror);
    renderer.render(scene, camera);
  };

  // Water mirrors what stands above it. When a board has water (scene.userData.mirror = { y, hide, uniforms }), the scene is
  // drawn once more at half size as seen in a mirror lying at the water's level: only what is above the water, under this
  // weather's sky. The water's own material then looks that picture up at each pixel. Same lights, same shadows: one light path.
  let rt = null; const cam2 = new THREE.PerspectiveCamera(), flip = new THREE.Matrix4(), size = new THREE.Vector2(), above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), dark = scene.background;
  cam2.matrixAutoUpdate = false; cam2.matrixWorldAutoUpdate = false;
  function mirrorPass(M) {
    renderer.getDrawingBufferSize(size); const w = Math.max(2, size.x >> 1), h = Math.max(2, size.y >> 1);
    if (!rt || rt.width !== w || rt.height !== h) { if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true }); }
    flip.set(1, 0, 0, 0, 0, -1, 0, 2 * M.y, 0, 0, 1, 0, 0, 0, 0, 1); // the world seen in a mirror lying at height y
    cam2.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, flip); cam2.matrixWorld.copy(cam2.matrixWorldInverse).invert();
    cam2.projectionMatrix.copy(camera.projectionMatrix); const e = cam2.projectionMatrix.elements; e[0] = -e[0]; e[4] = -e[4]; e[8] = -e[8]; e[12] = -e[12]; // drawn left-right swapped, so faces keep their winding; the water reads it swapped back
    cam2.projectionMatrixInverse.copy(cam2.projectionMatrix).invert();
    above.constant = -M.y; renderer.clippingPlanes = [above]; for (const o of M.hide) o.visible = false; scene.background = st.skyColor; const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.render(scene, cam2); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = auto; scene.background = dark; for (const o of M.hide) o.visible = true; renderer.clippingPlanes = [];
    M.uniforms.uRefl.value = rt.texture; M.uniforms.uRes.value.set(size.x, size.y);
  }
  return st;
}
