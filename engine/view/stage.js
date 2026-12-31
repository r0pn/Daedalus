// The stage: renderer, the window camera and the one light path. Every board in every weather is lit by this file
// and nothing else: one sun with a soft shadow, the sky's own light, and the sky reflected in the metal.
import * as THREE from 'three';
import { BOX, SHAPE } from '../core/board.js';
import { WEATHER, GROUND_LIGHT } from '../matter/weather.js';
import { SKY, loadImage } from './assets.js';
import { makeRayLight } from './rayLight.js';
import { makeSky } from '../matter/sky.js';
import { installCloud, cloudFrame } from './cloudShade.js';

const SUN_AZ = 50; // degrees: where the sun stands round the board when the board does not say (upper left); how high is the weather's own (el)
const SUN = new THREE.Vector3(0, 1, 0);
const ROOM = { open: +(typeof location !== 'undefined' && new URLSearchParams(location.search).get('open') || 0.08), col: [0.78, 0.64, 0.48], gain: 0.5 }; // the room the box sits in: the share of the dome that is window, and the colour of its walls (?open= to try others while tuning)
const DOME = typeof location !== 'undefined' && new URLSearchParams(location.search).has('dome');
const MODEL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('sky') === 'model'; // the computed sky (matter/sky.js) instead of a sky photo and hand-set light numbers per weather. Switch added Dec 28 for the old-beside-new comparison; to become the only way, and the photos and numbers to go, once robert has judged it
const EYE = 145, LEAN = 2.6, FISH = 0.16; // eye height above the rim (mm); the eye leans more than the board, so the walls read

export function makeStage(el) {
  const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams(''), PXQ = +QS.get('px') || 0; /* measuring switches (Dec 28, the phone ran snow at 20 and mud at 15 frames a second): ?px=1.5 sets the pixels drawn per screen point, ?aa=0 turns edge smoothing off. To find what the graphics chip spends its time on; they go when the frame rate is settled */
  const renderer = new THREE.WebGLRenderer({ antialias: QS.get('aa') !== '0', powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; /* the shadow picture is drawn once a frame (st.frame asks for it); left to itself it was drawn again for the ball's mirror picture */ renderer.shadowMap.type = THREE.PCFShadowMap; // plain depth compare with a soft radius: every solid thing casts and receives, holes included
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d0906);
  const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true; camera.layers.enable(1); /* layer 1: fine detail the eye sees and the ball's small mirror picture does not need (hole lips: 53,000 triangles a side) */
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.25; sun.shadow.intensity = 0.86;
  const sky = new THREE.HemisphereLight(0xffffff, 0x000000, 1); scene.add(sun, sun.target, sky); { const table = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x8c7457, roughness: 0.85 })); table.rotation.x = -Math.PI / 2; table.position.y = -BOX.depth - 4.01; table.receiveShadow = true; scene.add(table); } /* the table the box stands on, as in the frozen game: never in view, but the ball mirrors it at its rim */
  let skyTex = null, halfN = 0, pmT = 0;
  // what the polished ball mirrors: the real box around it and the sky above, seen from the ball's own place (a small cube picture, redrawn every third frame)
  const cubeRT = new THREE.WebGLCubeRenderTarget(96, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cubeCam = new THREE.CubeCamera(1, 3000, cubeRT); scene.add(cubeCam); let frameN = 0; const jump = new THREE.Vector3();
  installCloud();
  const mirror = scene.userData.mirror = { uSkyP: { value: null }, uSkyG: { value: 1 } }; /* what wet ground mirrors: the weather's sky picture itself and how bright it shows. Seen from above, a wet floor's reflection goes up past the walls into the sky, so it reads the sky directly: steady whatever the ball does (the ball's own mirror picture goes dark while it falls down a hole) */
  const light = makeRayLight(renderer), sunC = new THREE.Vector3(), sunD = new THREE.Vector3(); scene.userData.light = light; light.U.uSky = { value: new THREE.Vector3(1, 1, 1) }; const bounce = scene.userData.bounce = { value: new THREE.Vector3() }; scene.userData.eye = camera.position; scene.userData.stage = { renderer, camera, sun, cubeRT }; /* the ball's skin bakes its scratches with the renderer and lights itself from the sun (view/ballView.js) */ camera.layers.enable(1); /* layer 1 = what only the player's eye sees: the water sheet, falling rain and flakes. The ball's mirror picture leaves them out: drawing the water six more times every third frame gave a stutter in that beat on mud in the rain (Mac check of build 2257) */ scene.userData.pixels = () => renderer.domElement.height; /* what the sand pour needs to light and size itself (view/pourView.js) */ /* the ground's light: view/rayLight.js */
  const st = { renderer, scene, camera, sun, W: BOX.w, H: BOX.h, px: 1 };
  /* lens trial (?cam=a|b): k = 0 the plain window onto the box, 1 the whole effect. b draws the board through a fisheye: the middle of each side stays where it is, the corners pull in and the centre swells */
  st.lens = { mode: '', k: 0 }; const glint = scene.userData.glint = { value: new THREE.Vector4() }, fishV = new THREE.Vector2(); let fishRT = null;
  const fishM = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 vUv; void main() { vec2 c = vUv * 2. - 1.; vec2 s = c * (1. - a + a * dot(c, c)) / (1. + a); gl_FragColor = texture2D(t, s * .5 + .5);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const fishS = new THREE.Scene(), fishC = new THREE.Camera(); { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fishM); q.frustumCulled = false; fishS.add(q); }

  // The box rim is the screen edge: the box follows the real screen, the camera looks straight down through it.
  // heavy: the board is under sand, snow, mud or water. Their sheet's shading costs several times bare wood per pixel, so those boards are
  // drawn as the frozen game drew everything: 2 screen pixels per point at most and a 1024 shadow picture (robert's phone, Dec 28: snow at
  // about 12 frames a second at 3 pixels per point). Bare wood keeps 3.
  st.pxFull = () => Math.min(devicePixelRatio || 1, st.heavy ? 2 : 3); st.setPx = (p) => { st.pxCap = p; st.px = PXQ || Math.min(st.pxFull(), p); renderer.setPixelRatio(st.px); renderer.setSize(el.clientWidth || innerWidth, el.clientHeight || innerHeight, false); }; /* the frame governor (view/governor.js) lowers and raises the pixels drawn per screen point */
  st.resize = (heavy = st.heavy) => { st.heavy = !!heavy;
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight; st.px = PXQ || Math.min(st.pxFull(), st.pxCap || 9); { const ms = heavy ? 1024 : 2048; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
    renderer.setPixelRatio(st.px); renderer.setSize(w, h, false); st.aspect = h / w; st.H = st.W * SHAPE; { const top = Math.min(h * 0.4, st.top || 0), a2 = (h - top) / w; st.VW = Math.max(st.W, st.H / a2); st.VH = st.VW * st.aspect; st.shift = top / h * st.VH / 2; } /* st.top: a strip of this many screen points at the top belongs to the page (its header): the board is fitted whole into the rest and centred there */ /* the board has one shape; the window shows all of it and whatever of the box and table the screen has room for */
    const s = sun.shadow.camera, r = Math.hypot(st.W, st.H) / 2 + 12; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 10; s.far = 900; s.updateProjectionMatrix();
    return st.aspect;
  };

  // One weather recipe sets all the light; the board may say where the sun stands round it (the time of day).
  st.setWeather = async (name, sunAz = SUN_AZ) => {
    const w = WEATHER[name]; if (!w) throw new Error('unknown weather: ' + name); st.gaps = w.gaps || null;
    sun.color.setRGB(w.sun[0], w.sun[1], w.sun[2]); sun.intensity = w.sunPower; sun.shadow.radius = w.soft; const el = w.el * Math.PI / 180, az = sunAz * Math.PI / 180; SUN.set(-Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    sky.color.setRGB(w.skyCol[0], w.skyCol[1], w.skyCol[2]); renderer.toneMappingExposure = w.expo; sky.groundColor.setRGB(GROUND_LIGHT[0], GROUND_LIGHT[1], GROUND_LIGHT[2]); sky.intensity = w.skyPower;
    // the sky as a picture all round: the ball's mirror picture and the water's mirror see it
    const img = await loadImage(SKY[w.pic || name]), c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 1024, 256); g.fillStyle = '#1c120b'; g.fillRect(0, 256, 1024, 256); /* the sky picture is the half above the horizon; below it is the dark room (the box itself is drawn for real) */
    const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace; st.skyGain = w.skyGain || 1; if (skyTex) skyTex.dispose(); skyTex = tex; scene.environment = null; frameN = 0; mirror.uSkyP.value = tex; mirror.uSkyG.value = st.skyGain;
    st.weather = name; st.sky = null;
    if (MODEL) { /* ?sky=model: the sun, the sky's light, the picture of the sky, the shadow edge and the eye all come from one computed sky (matter/sky.js) */
      const ground = scene.userData.groundCol || [0.26, 0.2, 0.14], m = makeSky({ el: w.el, az: sunAz, haze: w.haze, cloud: w.cloud, ground, room: ROOM, adapt: 0.6 }); st.sky = m;
      const sp = Math.max(m.sunPower, 1e-4); sun.color.setRGB(m.sun[0] / sp, m.sun[1] / sp, m.sun[2] / sp); sun.intensity = m.sunPower; sun.shadow.radius = m.soft;
      const kp = Math.max(...m.skyE); sky.color.setRGB(m.skyE[0] / kp, m.skyE[1] / kp, m.skyE[2] / kp); sky.intensity = kp; /* the light falling from the whole dome onto level ground */
      const gE = [0, 1, 2].map((i) => ground[i] * m.total[i]), gp = Math.max(...gE, 1e-4); sky.groundColor.setRGB(gE[0] / kp, gE[1] / kp, gE[2] / kp); /* from below: the ground far around throwing this same daylight back up, in its own colour */
      renderer.toneMappingExposure = m.expo;
      const SW = 256, SH = 128, px = new Uint16Array(SW * SH * 4), c3 = [0, 0, 0]; /* the sky as a picture all round, drawn from the model: what the ball and the water mirror. Row 0 is straight down (three's equirect layout) */
      for (let j = 0; j < SH; j++) { const th = (j + 0.5) / SH * Math.PI, dy = -Math.cos(th), sr = Math.sin(th); for (let i = 0; i < SW; i++) { const ph = (i + 0.5) / SW * 2 * Math.PI - Math.PI; m.radiance(sr * Math.cos(ph), dy, sr * Math.sin(ph), c3); const q = (j * SW + i) * 4; px[q] = THREE.DataUtils.toHalfFloat(Math.min(c3[0], 60)); px[q + 1] = THREE.DataUtils.toHalfFloat(Math.min(c3[1], 60)); px[q + 2] = THREE.DataUtils.toHalfFloat(Math.min(c3[2], 60)); px[q + 3] = THREE.DataUtils.toHalfFloat(1); } }
      const dt = new THREE.DataTexture(px, SW, SH, THREE.RGBAFormat, THREE.HalfFloatType); dt.mapping = THREE.EquirectangularReflectionMapping; dt.colorSpace = THREE.LinearSRGBColorSpace; dt.magFilter = dt.minFilter = THREE.LinearFilter; dt.wrapS = THREE.RepeatWrapping; dt.needsUpdate = true;
      if (DOME) { if (skyTex) skyTex.dispose(); skyTex = dt; st.skyGain = 1; frameN = 0; mirror.uSkyP.value = dt; mirror.uSkyG.value = 1; } else dt.dispose(); } /* robert Dec 28, shown both: 'the previous skies were better'. The sky photo stays what the ball and the water mirror; the computed dome is drawn only with ?sky=model&dome (kept for weather that changes while you play, where no photo exists for the in-between) */
  };

  // up: the world's up seen from the box (from the run). The eye and the sun stay in the room while the box tilts.
  const eyeP = new THREE.Vector3(), eyeL = new THREE.Vector3(), eyeM = new THREE.Matrix4(), eyeU = new THREE.Vector3();
  // up: the board's up as the player holds it. eye (optional, for acts such as the shrunk ball): { k: 0..1, pos: [x,y,z], look: [x,y,z], fov: degrees }.
  // At k = 0 the picture is the window onto the box; toward 1 the camera goes to pos, looks at look, stands upright and takes a plain lens.
  // Lightning (storm only): a flash at a random moment, never on a beat: one or two cold flickers of the whole picture, then thunder after the
  // sound has had time to travel. The page plays the thunder: it reads st.thunder (a strength, 0 when none) once a frame and sets it back to 0.
  const LT = { next: 0, t0: -9, n: 1, boom: 0, base: 1 }; st.thunder = 0;
  const lightning = (now) => { const w = WEATHER[st.weather]; if (!w || !w.lightning) { LT.next = 0; return 0; } if (!LT.next) LT.next = now + 6 + Math.random() * 9;
    if (now > LT.next) { LT.t0 = now; LT.n = Math.random() < 0.55 ? 2 : 1; LT.k = 0.6 + 0.7 * Math.random(); LT.boom = now + 0.5 + Math.random() * 2.4; LT.next = now + 7 + Math.random() * 16 + (Math.random() < 0.25 ? -5 : 0); }
    if (LT.boom && now > LT.boom) { st.thunder = Math.min(1, LT.k * (1.3 - 0.3 * (LT.boom - LT.t0))); LT.boom = 0; }
    const a = now - LT.t0; let f = a >= 0 && a < 0.07 ? 1 - a / 0.07 * 0.5 : 0; if (LT.n > 1 && a > 0.13 && a < 0.24) f = Math.max(f, 0.75 * (1 - (a - 0.13) / 0.11)); return f * LT.k; };
  // A fluorescent tube (weather field flicker): steady almost always; every 9 to 24 s it stutters, two to four quick dips of the whole light. The picture only (never the rules).
  const FL = { next: 0, t0: -9, n: 0, d: [] }; const flicker = (now) => { const w = WEATHER[st.weather]; if (!w || !w.flicker) { FL.next = 0; return 0; } if (!FL.next) FL.next = now + 4 + Math.random() * 6;
    if (now > FL.next) { FL.t0 = now; FL.d = []; let t = 0; for (let i = 0, n = 2 + (Math.random() * 3 | 0); i < n; i++) { t += 0.03 + Math.random() * 0.09; FL.d.push([t, 0.025 + Math.random() * 0.05, 0.25 + Math.random() * 0.4]); t += 0.05; } FL.next = now + 9 + Math.random() * 15; }
    const a = now - FL.t0; let f = 0; for (const [t, l, k] of FL.d) if (a > t && a < t + l) f = Math.max(f, k); return f; };
  st.frame = (up, eye) => { cloudFrame(st.gaps, performance.now() / 1000); { const now = performance.now() / 1000, f = lightning(now), fl = flicker(now), e0 = (WEATHER[st.weather] && WEATHER[st.weather].expo) || 1; if (f > 0 || fl > 0 || LT.lit) { renderer.toneMappingExposure = e0 * (1 + 1.5 * f) * (1 - fl); LT.lit = f > 0 || fl > 0; } }
    const lm = st.lens.mode, lk = lm ? st.lens.k : 0, mg = lm === 'b' ? 1 + FISH * lk : 1, LN = LEAN * (1 + (lm === 'b' ? .5 : .85) * lk) /* Mac on 2002: A at x1.35 looked like today's camera at every tilt */; /* the lens trial: the small ball's walls are a third as high, so the same lean shows a third of the sideways shift; the eye leans further to give it back */
    const D = EYE * (1 - (lm === 'b' ? .35 : .3) * lk), hw = st.VW / 2 * mg, hh = st.VH / 2 * mg, n = 2, ex = up.x / up.y * EYE * LN, ez = up.z / up.y * EYE * LN, y = BOX.wallH;
    glint.value.set(SUN.x * 30 + up.x / up.y * 600, SUN.z * 30 + up.z / up.y * 600, 34, lm ? lk : 0); /* the sun's sheen on the wood: it slides uphill as the board leans, as a real highlight does */
    camera.position.set(ex, y + D, ez); camera.up.set(0, 0, -1); camera.lookAt(ex, 0, ez); camera.updateMatrixWorld();
    { const sh = (st.shift || 0) * mg; camera.projectionMatrix.makePerspective((-hw - ex) * n / D, (hw - ex) * n / D, (ez + hh + sh) * n / D, (ez - hh + sh) * n / D, n, 4000); }
    if (eye && eye.k > 0) { const k = Math.min(1, eye.k); eyeP.set(eye.pos[0], eye.pos[1], eye.pos[2]); eyeL.set(eye.look[0], eye.look[1], eye.look[2]);
      camera.position.lerp(eyeP, k); eyeL.lerpVectors(eyeP.set(ex, 0, ez), eyeL, k); camera.up.copy(eyeU.set(0, 0, -1).lerp(eyeP.set(0, 1, 0), k).normalize()); camera.lookAt(eyeL); camera.updateMatrixWorld();
      const t = Math.tan((eye.fov || 50) * Math.PI / 360) * 0.5, as = st.VW / st.VH; eyeM.makePerspective(-t * as, t * as, t, -t, 0.5, 4000);
      const a = camera.projectionMatrix.elements, b = eyeM.elements; for (let i = 0; i < 16; i++) a[i] += (b[i] - a[i]) * k; }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // the sun keeps its place in the room: seen from the box it swings against the tilt
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(up.x, up.y, up.z).normalize());
    sun.position.copy(SUN).applyQuaternion(q).multiplyScalar(400); sun.target.position.set(0, 0, 0);
    sunD.copy(sun.position).normalize(); sunC.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); light.frame(sunD, sunC); light.U.uSky.value.set(sky.color.r, sky.color.g, sky.color.b).multiplyScalar(sky.intensity); { const fa = scene.userData.floorBounce || [.36, .31, .25], kS = sun.intensity * Math.max(.25, SUN.y) * .55, kH = sky.intensity * .5, wb = 1.8 * (st.weather === 'rain' ? .7 : 1); bounce.value.set(fa[0] * (sun.color.r * kS + sky.color.r * kH), fa[1] * (sun.color.g * kS + sky.color.g * kH), fa[2] * (sun.color.b * kS + sky.color.b * kH)).multiplyScalar(wb); } /* the light the floor throws back up onto the wall faces, in the floor's own colour (the frozen game's wall bounce) */
    const sh = scene.userData.shiny; /* { mesh, material }: the ball. It is hidden while its own mirror picture is drawn */
    if (sh && skyTex) { /* one side of the mirror picture each frame, the whole of it every six: all six sides in one frame gave a slow frame in that beat on mud in the rain (Mac check of build 2321) */
      let rest = false, did5 = false; const bg = scene.background, face = frameN % 6, first = !scene.userData.cubeTex || sh.fresh || sh.mesh.getWorldPosition(jump).distanceToSquared(cubeCam.position) > 6400; sh.fresh = false; /* fresh: a new ball was put on the board (a new try): the picture drawn down in the hole was black, and the ball stayed black for the six frames it took to replace it (Mac check of build 1036) */ /* 80 mm: more than the fastest roll covers in the six frames between two pictures (a lower mark redrew all six sides every sixth frame of a fast roll: the slow-frame beat of build 1228-0007 on the Mac) */ /* a ball that was put somewhere else (new try, new board) gets a whole new picture at once, not six frames of the old place */ sh.mesh.visible = false; scene.background = skyTex; scene.backgroundIntensity = st.skyGain;
      if (first) { sh.mesh.getWorldPosition(cubeCam.position); cubeCam.update(renderer, scene); } /* the first picture is drawn whole */
      else if (sh.falling) { sh.mesh.getWorldPosition(cubeCam.position); cubeCam.updateMatrixWorld(); const deepY = cubeCam.position.y; for (const f of deepY > -40 ? [0, 1, 2, 4, 5, 3] : [2, 3]) { /* while the ball can still be seen in the hole, all six mirror pictures are redrawn every frame: with only up and down fresh, the four sides stayed as they were on the board (bright wood) round the view up the sleeve and the ball mirrored a hard-edged SQUARE (robert's screen, Dec 29 7 PM); refreshing the sides in turn (1915) put a dark wedge on one side for a few frames (Mac). The fall lasts a few frames, so six pictures cost nothing that shows; deeper down only up and down again */ cubeRT.texture.generateMipmaps = f === 3; renderer.setRenderTarget(cubeRT, f); renderer.render(scene, cubeCam.children[f]); } renderer.setRenderTarget(null); cubeRT.texture.generateMipmaps = true; } /* down a hole: the views up and down are redrawn every frame, so the ball mirrors the opening above it shrinking as it falls (robert Dec 28) */
      else if (false && st.heavy && (halfN++ & 1)) { frameN--; rest = true; } /* under sand, snow or mud one side is drawn every second frame: the whole board goes through the graphics chip again for each side, and the ball corrects the picture for where it has rolled meanwhile (robert's phone Dec 28: snow at 20, mud at 15 frames a second) */
      else { const nf = st.heavy ? 1 : st.mirrorAll ? 6 : 3 /* a big ball on a bare board fills a quarter of the screen: its mirror is drawn whole every frame, from where the ball is now (robert Dec 30, run 1 board 11: 'the reflections inside the ball are quite slow') */, mip = cubeRT.texture.generateMipmaps; /* robert Dec 29: 'the buggy and slow reflections on the ball'. One side a frame meant the mirror was six frames behind (twelve on covered boards, which drew a side every second frame): at 30 frames a second up to 0.4 s. Bare boards now draw three sides a frame (whole picture every 2 frames), covered boards one side every frame (every 6), now that the baked cover made them cheap */
        for (let k = 0; k < nf; k++) { const f = (frameN + k) % 6; if (f === 0) { sh.mesh.getWorldPosition(cubeCam.position); cubeCam.updateMatrixWorld(); } cubeRT.texture.generateMipmaps = mip && (f === 5 || (nf > 1 && k === nf - 1)); renderer.setRenderTarget(cubeRT, f); renderer.render(scene, cubeCam.children[f]); if (f === 5) did5 = true; } renderer.setRenderTarget(null); cubeRT.texture.generateMipmaps = mip; frameN += nf - 1; }
      frameN++; scene.background = bg; scene.backgroundIntensity = 1; sh.mesh.visible = true; for (const m of [sh.material, ...(sh.also || [])]) if (m.envMap !== cubeRT.texture) { m.envMap = cubeRT.texture; m.needsUpdate = true; }
      { const tn = performance.now(); if (first || (did5 && !rest && tn - pmT > 3000)) { cubeRT.texture.needsPMREMUpdate = true; pmT = tn; } } /* the blurred copy of the mirror picture (only the brass hole sleeves read it; the ball reads the picture itself) took 7 ms to rebuild and was rebuilt after every round of six sides: a slow frame every 6th or 12th (found by the cover thread, Dec 28). The sleeves sit still down their holes: every 3 s is plenty, and at once for a new ball or board */ scene.userData.cubeTex = cubeRT.texture; scene.userData.cubePos = sh.falling ? null : cubeCam.position; /* where the picture was taken: the ball corrects its reflection for the distance it has rolled since (ballView bxFix) */ /* water mirrors the same picture */ }
    renderer.shadowMap.needsUpdate = true; /* the shadow map is drawn with the picture itself, never with the ball's mirror picture before it: there the ball is hidden, so the map came out without the ball's shadow on every frame that drew a mirror side, and with it on the others (robert's phone on bench 1510: 'shadow of the ball is stuttery'). The mirror picture reads the map of the frame before */
    if (lm === 'b' && lk > 0) { const sz = renderer.getDrawingBufferSize(fishV), w = Math.round(sz.x * 1.25), h = Math.round(sz.y * 1.25);
      if (!fishRT || fishRT.width !== w || fishRT.height !== h) { if (fishRT) fishRT.dispose(); fishRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }); fishM.uniforms.t.value = fishRT.texture; }
      fishM.uniforms.a.value = FISH * lk; renderer.setRenderTarget(fishRT); renderer.render(scene, camera); renderer.setRenderTarget(null); const sa = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.render(fishS, fishC); renderer.shadowMap.needsUpdate = sa; }
    else renderer.render(scene, camera);
  };

  return st;
}
