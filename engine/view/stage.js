// The stage: renderer, the window camera and the one light path. Every board in every weather is lit by this file
// and nothing else: one sun with a soft shadow, the sky's own light, and the sky reflected in the metal.
import * as THREE from 'three';
import { BOX } from '../core/board.js';
import { WEATHER, GROUND_LIGHT } from '../matter/weather.js';
import { SKY, loadImage } from './assets.js';
import { makeRayLight } from './rayLight.js';

const SUN_AZ = 50; // degrees: where the sun stands round the board when the board does not say (upper left); how high is the weather's own (el)
const SUN = new THREE.Vector3(0, 1, 0);
const EYE = 145, LEAN = 2.6; // eye height above the rim (mm); the eye leans more than the board, so the walls read

export function makeStage(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // plain depth compare with a soft radius: every solid thing casts and receives, holes included
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0906);
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.25; sun.shadow.intensity = 0.86;
  const sky = new THREE.HemisphereLight(0xffffff, 0x000000, 1); scene.add(sun, sun.target, sky);
  let skyTex = null;
  // what the polished ball mirrors: the real box around it and the sky above, seen from the ball's own place (a small cube picture, redrawn every third frame)
  const cubeRT = new THREE.WebGLCubeRenderTarget(96, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cubeCam = new THREE.CubeCamera(1, 3000, cubeRT); scene.add(cubeCam); let frameN = 0;
  const light = makeRayLight(renderer), sunC = new THREE.Vector3(), sunD = new THREE.Vector3(); scene.userData.light = light; light.U.uSky = { value: new THREE.Vector3(1, 1, 1) }; scene.userData.eye = camera.position; scene.userData.pixels = () => renderer.domElement.height; /* what the sand pour needs to light and size itself (view/pourView.js) */ /* the ground's light: view/rayLight.js */
  const st = { renderer, scene, camera, sun, W: BOX.w, H: BOX.h, px: 1, skyColor: new THREE.Color(0.5, 0.5, 0.5) };

  // The box rim is the screen edge: the box follows the real screen, the camera looks straight down through it.
  st.resize = () => {
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; st.px = Math.min(devicePixelRatio || 1, 3);
    renderer.setPixelRatio(st.px); renderer.setSize(w, h, false); st.aspect = h / w; st.H = st.W * Math.max(1.6, st.aspect);
    const s = sun.shadow.camera, r = Math.hypot(st.W, st.H) / 2 + 12; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 10; s.far = 900; s.updateProjectionMatrix();
    return st.aspect;
  };

  // One weather recipe sets all the light; the board may say where the sun stands round it (the time of day).
  st.setWeather = async (name, sunAz = SUN_AZ) => {
    const w = WEATHER[name]; if (!w) throw new Error('unknown weather: ' + name);
    sun.color.setRGB(w.sun[0], w.sun[1], w.sun[2]); sun.intensity = w.sunPower; sun.shadow.radius = w.soft; const el = w.el * Math.PI / 180, az = sunAz * Math.PI / 180; SUN.set(-Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    sky.color.setRGB(w.skyCol[0], w.skyCol[1], w.skyCol[2]); renderer.toneMappingExposure = w.expo; sky.groundColor.setRGB(GROUND_LIGHT[0], GROUND_LIGHT[1], GROUND_LIGHT[2]); sky.intensity = w.skyPower;
    // the sky as a picture all round: the ball's mirror picture and the water's mirror see it
    const img = await loadImage(SKY[name]), c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 1024, 256); g.fillStyle = '#1c120b'; g.fillRect(0, 256, 1024, 256); /* the sky picture is the half above the horizon; below it is the dark room (the box itself is drawn for real) */
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; st.skyGain = w.skyGain || 1; if (skyTex) skyTex.dispose(); skyTex = tex; scene.environment = null; frameN = 0;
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
    sunD.copy(sun.position).normalize(); sunC.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); light.frame(sunD, sunC); light.U.uSky.value.set(sky.color.r, sky.color.g, sky.color.b).multiplyScalar(sky.intensity);
    const sh = scene.userData.shiny; /* { mesh, material }: the ball. It is hidden while its own mirror picture is drawn */
    if (sh && skyTex && frameN++ % 3 === 0) { const bg = scene.background; sh.mesh.visible = false; scene.background = skyTex; scene.backgroundIntensity = st.skyGain; sh.mesh.getWorldPosition(cubeCam.position); cubeCam.update(renderer, scene); scene.background = bg; scene.backgroundIntensity = 1; sh.mesh.visible = true; for (const m of [sh.material, ...(sh.also || [])]) if (m.envMap !== cubeRT.texture) { m.envMap = cubeRT.texture; m.needsUpdate = true; } cubeRT.texture.needsPMREMUpdate = true; }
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
