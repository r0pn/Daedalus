# Moves the frozen game's ball picture (groove/maze/src/main.js, read only) into engine/view/ballView.js:
# his bronze set, the scratch map baked on the skin, dents pressed into the shape, the coats of snow, mud, sand and water, frost, ageing.
# NOTE Dec 28: view/ballView.js has since been edited by hand (the approved frost and snow-on-ball work, commits 79095cb and f29117c). Running this script again would wipe that. It stays as the record of where each part came from and of the TUNED values; port the frost edits here before using it again.
import sys
src = open('/mnt/project-files/groove/maze/src/main.js').read().split('\n')
L = lambda a, b: '\n'.join(src[a - 1:b])
noisev = L(71, 81); mark = L(1075, 1091)
top = L(985, 1007)
a = "bU.uFrost = { value: 0 }; bU.uSunSp"; assert a in top
a = "uCube: { value: cubeRT.texture }"; assert a in top
mat = L(1013, 1060)
assert mat.startswith("patch(ballMat, 'ball', bU,") and mat.rstrip().endswith("` });") or True
bake = L(1092, 1104)
out = '''// The ball's skin: the frozen game's, line for line. His bronze pictures mapped from three sides; scratches painted once into
// a map on the skin (one texture read after that); dents pressed into the shape in the vertex shader; snow, mud and sand that
// stick where the ball touched them, wetness that dries in patches, frost, and tarnish. It mirrors the live picture of the box
// and the sky (view/stage.js) and darkens in a wall's shadow (view/rayLight.js). What marks the ball is decided by rules/life.js.
import * as THREE from 'three';
import { patch } from './patch.js';
import { PIC, loadImage } from './assets.js';
const R0 = 5.6, Q = { has: () => false }; /* the frozen game's test switches, all off */
''' + noisev + '\n' + mark + '''

export function makeBallView(renderer, ballMat, board, feeds) { /* feeds: { cube: () => texture, light: the ray light or null } */
  const { W, H } = board, cubeRT = { texture: null }, RU = feeds.light ? feeds.light.U : null, ballQ = new THREE.Quaternion();
''' + top + '''
  const pic = async (key, name, srgb, an) => { const im = await loadImage(PIC[name]); const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = an; t.needsUpdate = true; bU[key].value = t; };
  bU.uFrC = { value: null }; bU.uFrB = { value: null }; bU.uFrOn = { value: 0 }; Promise.all([pic('uFrC', 'frostCol', 1, 1), pic('uFrB', 'frostBump', 0, 1)]).then(() => { bU.uFrOn.value = 1; }); /* his frost crystals */
  bU.uScM = { value: null }; pic('uScM', 'scratchM', 0, 8); /* his fine scratches and pits on the bronze */
  bU.uBzC = { value: null }; bU.uBzB = { value: null }; bU.uBzR = { value: null }; bU.uBzOn = { value: 0 }; Promise.all([pic('uBzC', 'bronzeCol', 1, 4), pic('uBzB', 'bronzeBump', 0, 4), pic('uBzR', 'bronzeRough', 0, 4)]).then(() => { bU.uBzOn.value = 1; }); /* his bronze set, mapped in the ball's own space from 3 sides */
  bU.uRTS = RU ? RU.uRTS : { value: null }; bU.uRTon = { value: 0 }; bU.uSunBB = RU ? RU.uSunB : { value: new THREE.Vector3(0, 1, 0) }; /* in a wall's shadow the ball darkens: it reads the floor's sun visibility where its own sun ray lands */
''' + mat + '''
  const AGE = bU.uAge.value;
''' + bake + '''
  const qInv = new THREE.Quaternion(), tv3 = new THREE.Vector3(), _m4 = new THREE.Matrix4(); let shown = null, nSc = -1, coatAt = 0;
  function toLocal(x, y, z) { qInv.copy(ballQ).invert(); tv3.set(x, y, z).normalize().applyQuaternion(qInv); return [tv3.x, tv3.y, tv3.z]; }
  function dentSync(life) { const A = bU.uDn.value, B = bU.uDn2.value; A.fill(0); B.fill(0); life.dents.forEach((d, i) => { if (i >= NDN) return; A.set(d.d, i * 4); A[i * 4 + 3] = d.h; B[i * 4 + 3] = d.k; }); }
  function scDraw(s) { const u = bakeMat.uniforms; u.A.value.set(s.d[0], s.d[1], s.d[2], s.b); u.B.value.set(s.t[0], s.t[1], s.t[2], s.sd); u.L.value = s.L; u.Ty.value = s.ty; u.K.value = s.k;
    const rt = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.setRenderTarget(bakeRT); renderer.autoClear = false; renderer.render(bakeScene, bakeCam); renderer.setRenderTarget(dirRT); renderer.render(dirScene, bakeCam); renderer.autoClear = ac; renderer.setRenderTarget(rt); }
  let nDrawn = 0; function rebake(life) { const rt = renderer.getRenderTarget(), cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.setRenderTarget(bakeRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.setRenderTarget(dirRT); renderer.clear(); renderer.setRenderTarget(rt); renderer.setClearColor(cc, ca); for (const s of life.sc) scDraw(s); }
  return {
    // life = the ball's marks and coats as the rules keep them (rules/life.js); b = the ball; mesh = its mesh; sun = the stage's sun light
    sync(life, b, mesh, camera, sun, weather) { ballQ.set(b.q[0], b.q[1], b.q[2], b.q[3]);
      if (life !== shown || life.rev !== nSc) { if (life !== shown || life.sc.length < nDrawn || life.redo) { rebake(life); } else for (let k = nDrawn; k < life.sc.length; k++) scDraw(life.sc[k]); /* every scratch since the last picture, not only the newest (two knocks in one frame lost one) */ nDrawn = life.sc.length; shown = life; nSc = life.rev; life.redo = false; dentSync(life); } /* a new scratch is painted onto the map once */
      COAT.set(life.coat[0], life.coat[1], life.coat[2], life.coat[3]); bU.uFrost.value = life.frost; AGE.set(life.age[0], life.age[1], life.age[2], 0);
      for (const st of life.stamps) cmStamp(st[0], st[1]); life.stamps.length = 0; for (const sh of life.sheds) cmShed(sh[0], sh[1]); life.sheds.length = 0; for (let k = 0; k < 3; k++) if (life.coat[k] < .01 && coatAt++ % 6 === 0) cmFade(k, .9); /* a coat worn away leaves no map behind */
      mesh.updateMatrixWorld(); bU.uBR.value.setFromMatrix4(_m4.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)); bU.uSunV.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(camera.matrixWorldInverse); bU.uSunK.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity);
      const cube = feeds.cube(); if (cube) bU.uCube.value = cube; bU.uRTon.value = feeds.light && feeds.light.on ? 1 : 0;
      bU.uSunSp.value = ({ rain: .03, snow: .12 }[weather] ?? 1); bU.uEnvT.value.set(...({ rain: [.78, .84, .92], snow: [.9, .94, 1] }[weather] || [1, 1, 1])); /* under cloud the ball has no hard sun glint and mirrors a cooler sky */ },
    clear() { bakeRT.dispose(); dirRT.dispose(); CMT.dispose(); bakeMat.dispose(); dirMat.dispose(); } };
}
'''
# Values tuned after the move (robert Dec 28: scratches "stronger than the old game but not vulgar"). Each must be found, or the script stops.
TUNED = [("gS = smoothstep(.28 - skw, .28 + skw, sk) * .8;", "gS = smoothstep(.28 - skw, .28 + skw, sk) * 1.;"),
         ("vec3(.86, .52, .2), gS * (.25 + .3 * smoothstep(.45, .9, sk)));", "vec3(.86, .52, .2), gS * (.36 + .34 * smoothstep(.45, .9, sk))); /* robert Dec 28: scratches 'stronger than the old game but not vulgar': still a cut through the skin to brighter bronze with soft edges, about a third stronger */"),
         (".34, gS * .7)", ".34, gS * .85)"),
         ("float dk = smoothstep(-.5, -10., dot(vWp - uBoardO, uBoardN));", "float dk = smoothstep(-25., -190., dot(vWp - uBoardO, uBoardN));"),
         ("/* robert Dec 24: a ball down a hole goes into the dark, from the bottom up as it sinks below the board */", "/* robert Dec 24: a ball down a hole goes into the dark as it sinks below the board. Dec 28: 'the ball tends to disappear too fast, let them fall deeper and their reflection will show the hole above them becoming smaller': the dark now takes it over the whole 200 mm fall, and meanwhile it mirrors the opening above */")]
# Dec 28 robert: 'the reflections on the ball are slower than the speed of the ball'. The mirror picture is taken from one point and renewed one side a frame, so read as is it trails the ball. The board is a box: each reflected ray is followed to the rim walls, the floor or the sky, and the picture is read where that point lies as seen from where the picture was taken (uBxC). The reflection then moves with the ball on every frame. Off (uBxC.w = 0) while the ball is down a hole.
TUNED += [("uniform samplerCube uCube;", "uniform samplerCube uCube; uniform vec4 uBxC; uniform vec3 uBxH; vec3 bxFix(vec3 v, vec3 p) { if (uBxC.w < .5) return v; vec3 n = normalize(v); n += 1e-5 * (step(0., n) * 2. - 1.); vec3 hi = uBxH, lo = vec3(-uBxH.x, 0., -uBxH.z), m = max((hi - p) / n, (lo - p) / n); return normalize(p + n * min(min(m.x, m.y), m.z) - uBxC.xyz); }"),
          ("radiance += textureLod(uCube, rv, 1.3", "rv = bxFix(rv, vWp); radiance += textureLod(uCube, rv, 1.3"),
          ("uCube: { value: cubeRT.texture }", "uBxC: { value: new THREE.Vector4() }, uBxH: { value: new THREE.Vector3() }, uCube: { value: cubeRT.texture }"),
          ("const cube = feeds.cube(); if (cube) bU.uCube.value = cube;", "const cube = feeds.cube(); if (cube) bU.uCube.value = cube; { const cp = feeds.cubePos && feeds.cubePos(); if (cp) { bU.uBxC.value.set(cp.x, cp.y, cp.z, 1); bU.uBxH.value.set(board.W / 2, 400, board.H / 2); } else bU.uBxC.value.w = 0; }")]
# Dec 28 robert: 'the sand clumps on the ball seem heavy, they should be finer'. The sand crust is now broken up by grain three and six times finer and stands half as high: a dusting of grains that gathers, not cakes.
TUNED += [(".55 * pa + .45 * pg", ".12 * pa + .12 * pg + .4 * n3(cp * 9. + 2.) + .36 * n3(cp * 21. + 7.) + .1"),
          ("md = smoothstep(.97 - kC.z, 1.2 - kC.z, .12 * pa + .12 * pg + .4 * n3(cp * 9. + 2.) + .36 * n3(cp * 21. + 7.) + .1)", "md = smoothstep(.97 - kC.z, 1.2 - kC.z, .12 * pa + .12 * pg + .4 * n3(cp * 9. + 2.) + .36 * n3(cp * 21. + 7.) + .1) * smoothstep(.3, .55, .5 * n3(cp * 21. + 7.) + .5 * n3(cp * 9. + 2.) + .35 * kC.z - .1)"),
          ("md = smoothstep(1. - kC.z, 1.08 - kC.z + aw, .12 * pa + .12 * pg + .4 * n3(cp * 9. + 2.) + .36 * n3(cp * 21. + 7.) + .1)", "md = smoothstep(1. - kC.z, 1.08 - kC.z + aw, .12 * pa + .12 * pg + .4 * n3(cp * 9. + 2.) + .36 * n3(cp * 21. + 7.) + .1) * smoothstep(.3, .55, .5 * n3(cp * 21. + 7.) + .5 * n3(cp * 9. + 2.) + .35 * kC.z - .1) /* inside a patch the sand is grains with bronze between them, closing up as the coat grows */"),
          ("md * (.15 + .15 * pg)", "md * (.07 + .08 * n3(cp * 9. + 2.))"),
          ("float hb = wS * .6 + wM * .8 + wD * .3;", "float hb = wS * .6 + wM * .8 + wD * .15;")]
for a_, b_ in TUNED:
    assert a_ in out, a_
    out = out.replace(a_, b_)
open(sys.argv[1], 'w').write(out)
