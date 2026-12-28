// LAB COPY of view/stage.js for the act lab (structure doc: a lab swaps in the one file under study). The only change:
// st.frame(up, eye) blends the window camera to a low camera behind a tiny ball (act/eye.js). Merge into view/stage.js and
// delete this file once the engine owner accepts it.
// The stage: renderer, the window camera and the one light path. Every board in every weather is lit by this file
// and nothing else: one sun with a soft shadow, the sky's own light, and the sky reflected in the metal.
import * as THREE from 'three';
import { BOX } from '../core/board.js';
import { WEATHER, GROUND_LIGHT } from '../matter/weather.js';
import { SKY, loadImage } from '../view/assets.js';
import { makeRayLight } from '../view/rayLight.js';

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
  const sky = new THREE.HemisphereLight(0xffffff, 0x000000, 1); scene.add(sun, sun.target, sky); { const table = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x8c7457, roughness: 0.85 })); table.rotation.x = -Math.PI / 2; table.position.y = -BOX.depth - 4.01; table.receiveShadow = true; scene.add(table); } /* the table the box stands on, as in the frozen game: never in view, but the ball mirrors it at its rim */
  let skyTex = null;
  // what the polished ball mirrors: the real box around it and the sky above, seen from the ball's own place (a small cube picture, redrawn every third frame)
  const cubeRT = new THREE.WebGLCubeRenderTarget(96, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cubeCam = new THREE.CubeCamera(1, 3000, cubeRT); scene.add(cubeCam); let frameN = 0; const jump = new THREE.Vector3();
  const light = makeRayLight(renderer), sunC = new THREE.Vector3(), sunD = new THREE.Vector3(); scene.userData.light = light; light.U.uSky = { value: new THREE.Vector3(1, 1, 1) }; const bounce = scene.userData.bounce = { value: new THREE.Vector3() }; scene.userData.eye = camera.position; scene.userData.stage = { renderer, camera, sun, cubeRT }; /* the ball's skin bakes its scratches with the renderer and lights itself from the sun (view/ballView.js) */ camera.layers.enable(1); /* layer 1 = what only the player's eye sees: the water sheet, falling rain and flakes. The ball's mirror picture leaves them out: drawing the water six more times every third frame gave a stutter in that beat on mud in the rain (Mac check of build 2257) */ scene.userData.pixels = () => renderer.domElement.height; /* what the sand pour needs to light and size itself (view/pourView.js) */ /* the ground's light: view/rayLight.js */
  const st = { renderer, scene, camera, sun, W: BOX.w, H: BOX.h, px: 1 }; const eyeCam = new THREE.PerspectiveCamera(90, 1, 0.02, 3000), eyeT = new THREE.Vector3(), eyeU = new THREE.Vector3(), eyeU2 = new THREE.Vector3();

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
    st.weather = name;
  };

  // up: the world's up seen from the box (from the run). The eye and the sun stay in the room while the box tilts.
  st.frame = (up, eye) => {
    const D = EYE, hw = st.W / 2, hh = st.H / 2, n = 2, ex = up.x / up.y * D * LEAN, ez = up.z / up.y * D * LEAN, y = BOX.wallH;
    camera.position.set(ex, y + D, ez); camera.up.set(0, 0, -1); camera.lookAt(ex, 0, ez); camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective((-hw - ex) * n / D, (hw - ex) * n / D, (ez + hh) * n / D, (ez - hh) * n / D, n, 4000);
    if (eye && eye.k > 0) { /* the frozen game's shrink camera: move down behind the ball while still looking at the board, blend the lens */
      const e = eye.k, P0 = camera.projectionMatrix.clone(), c0 = camera.position.clone(); eyeCam.fov = eye.fov || 90; eyeCam.aspect = st.aspect ? 1 / st.aspect : 0.46; eyeCam.near = 0.02; eyeCam.far = 3000; eyeCam.updateProjectionMatrix();
      camera.position.set(c0.x + (eye.pos[0] - c0.x) * e, c0.y + (eye.pos[1] - c0.y) * e, c0.z + (eye.pos[2] - c0.z) * e);
      eyeT.set(c0.x + (eye.look[0] - c0.x) * e, eye.look[1] * e, c0.z + (eye.look[2] - c0.z) * e); eyeU.set(0, 0, -1).lerp(eyeU2.set(0, 1, 0), e).normalize(); camera.up.copy(eyeU); camera.lookAt(eyeT); camera.up.set(0, 0, -1); camera.updateMatrixWorld();
      const a = P0.elements, b = eyeCam.projectionMatrix.elements; for (let i = 0; i < 16; i++) camera.projectionMatrix.elements[i] = a[i] + (b[i] - a[i]) * e; }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // the sun keeps its place in the room: seen from the box it swings against the tilt
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(up.x, up.y, up.z).normalize());
    sun.position.copy(SUN).applyQuaternion(q).multiplyScalar(400); sun.target.position.set(0, 0, 0);
    sunD.copy(sun.position).normalize(); sunC.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); light.frame(sunD, sunC); light.U.uSky.value.set(sky.color.r, sky.color.g, sky.color.b).multiplyScalar(sky.intensity); { const fa = scene.userData.floorBounce || [.36, .31, .25], kS = sun.intensity * Math.max(.25, SUN.y) * .55, kH = sky.intensity * .5, wb = 1.8 * (st.weather === 'rain' ? .7 : 1); bounce.value.set(fa[0] * (sun.color.r * kS + sky.color.r * kH), fa[1] * (sun.color.g * kS + sky.color.g * kH), fa[2] * (sun.color.b * kS + sky.color.b * kH)).multiplyScalar(wb); } /* the light the floor throws back up onto the wall faces, in the floor's own colour (the frozen game's wall bounce) */
    const sh = scene.userData.shiny; /* { mesh, material }: the ball. It is hidden while its own mirror picture is drawn */
    if (sh && skyTex) { /* one side of the mirror picture each frame, the whole of it every six: all six sides in one frame gave a slow frame in that beat on mud in the rain (Mac check of build 2321) */
      const bg = scene.background, face = frameN % 6, first = !scene.userData.cubeTex || sh.mesh.getWorldPosition(jump).distanceToSquared(cubeCam.position) > 6400; /* 80 mm: more than the fastest roll covers in the six frames between two pictures (a lower mark redrew all six sides every sixth frame of a fast roll: the slow-frame beat of build 1228-0007 on the Mac) */ /* a ball that was put somewhere else (new try, new board) gets a whole new picture at once, not six frames of the old place */ sh.mesh.visible = false; scene.background = skyTex; scene.backgroundIntensity = st.skyGain;
      if (first) { sh.mesh.getWorldPosition(cubeCam.position); cubeCam.update(renderer, scene); } /* the first picture is drawn whole */
      else { if (face === 0) sh.mesh.getWorldPosition(cubeCam.position); cubeCam.updateMatrixWorld(); const mip = cubeRT.texture.generateMipmaps; cubeRT.texture.generateMipmaps = mip && face === 5; renderer.setRenderTarget(cubeRT, face); renderer.render(scene, cubeCam.children[face]); renderer.setRenderTarget(null); cubeRT.texture.generateMipmaps = mip; }
      frameN++; scene.background = bg; scene.backgroundIntensity = 1; sh.mesh.visible = true; for (const m of [sh.material, ...(sh.also || [])]) if (m.envMap !== cubeRT.texture) { m.envMap = cubeRT.texture; m.needsUpdate = true; }
      if (first || face === 5) cubeRT.texture.needsPMREMUpdate = true; scene.userData.cubeTex = cubeRT.texture; /* water mirrors the same picture */ }
    const bg0 = scene.background; if (eye && eye.k > 0.3 && skyTex) { scene.background = skyTex; scene.backgroundIntensity = st.skyGain; } /* from the tiny ball's eye you see over the walls: the room's sky, not black (robert Dec 27, frozen game) */
    renderer.render(scene, camera); scene.background = bg0; scene.backgroundIntensity = 1;
  };

  return st;
}
