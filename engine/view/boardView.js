// Draws a board and its ball from the same data the rules use. Geometry only: holes are real holes cut in the floor,
// so any number of holes, walls and sizes goes through the same light path with no special shader per board.
import * as THREE from 'three';
import { BOX } from '../core/board.js';
import { LOOK, FLOOR_BOUNCE } from './look.js';
import { PIC, loadImage } from './assets.js';
import { makeWallView } from './wallView.js';
import { WEATHER } from '../matter/weather.js';
import { makeLooseView } from './looseView.js';
import { cloudy } from './cloudShade.js';
import { makePourView } from './pourView.js';
import { makeWaterView, wetFloor } from './waterView.js'; import { makeWearView, makeGougeView } from './wearView.js';
import { makeRainView } from './rainView.js';
import { makePoleView } from './poleView.js';
import { makeCapView } from './capView.js';
import { makeBagView } from './bagView.js'; import { makeGuideView } from './guideView.js'; import { makePortalView } from './portalView.js'; import { makeCutView } from './cutView.js'; import { makeIceView } from './iceView.js'; import { makeSprayView } from './sprayView.js'; import { makeStainView } from './stainView.js';
import { makeBallView } from './ballView.js';
import { makeLife } from '../rules/life.js';

const texCache = new Map();
async function tex(name, color) {
  if (!name) return null; const key = name + (color ? 'c' : ''); if (texCache.has(key)) return texCache.get(key);
  const t = new THREE.Texture(await loadImage(PIC[name])); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; texCache.set(key, t); return t;
}
async function material(name) {
  const L = LOOK[name] || LOOK.birch;
  return new THREE.MeshStandardMaterial({ color: L.color, roughness: L.rough, metalness: L.metal || 0, map: await tex(L.map, true), bumpMap: await tex(L.bump), bumpScale: L.bumpScale || 0, roughnessMap: await tex(L.roughMap) });
}
// box with picture coordinates in mm, so wood grain keeps one scale on every wall
// Where an inner wall's end butts against another wall or the box rim, its rounded end is let 1.2 mm into the neighbour (picture only):
// two rounded ends side by side left a notch with light in it (robert's shots, Dec 28). Returns how far each end goes in: [x0, x1, z0, z1].
function joins(w, walls) { const IN = 1.2, e = 0.05, j = [0, 0, 0, 0], lap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
  for (const o of walls) { if (o === w) continue; const zl = lap(w.z0, w.z1, o.z0, o.z1), xl = lap(w.x0, w.x1, o.x0, o.x1);
    if (zl && Math.abs(o.x1 - w.x0) < e) j[0] = IN; if (zl && Math.abs(o.x0 - w.x1) < e) j[1] = IN; if (xl && Math.abs(o.z1 - w.z0) < e) j[2] = IN; if (xl && Math.abs(o.z0 - w.z1) < e) j[3] = IN; }
  const longX = w.x1 - w.x0 >= w.z1 - w.z0; if (longX) j[2] = j[3] = 0; else j[0] = j[1] = 0; /* only its ends go in, never its long sides */ return j; }
function boxGeo(w, h, d, s = 1 / 60) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const long = w >= d ? p.getX(i) : p.getZ(i), short = w >= d ? p.getZ(i) : p.getX(i);
    if (ay > 0.5) uv.setXY(i, short * s, long * s); else if ((ax > 0.5) === (w >= d)) uv.setXY(i, short * s, p.getY(i) * s); else uv.setXY(i, p.getY(i) * s + 0.37, long * s); }
  return g;
}

// an inner wall as the frozen game cut it: upright corners rounded (1.1 mm), top edges softly eased (0.5 mm)
function dowelGeo(r, h) { const e = Math.min(.45, r * .3), pts = [[r, 0], [r, h - e]]; for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 2; pts.push([r - e + e * Math.cos(a), h - e + e * Math.sin(a)]); } pts.push([0, h]); const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 36); g.translate(0, -h / 2, 0); return g; } /* a round dowel standing on the board: a turned stick with an eased top edge */
function roundWallGeo(w, h, d, s = 1 / 60) {
  const bv = Math.min(0.5, w / 4, d / 4), r = Math.min(1.1, w / 2 - bv - 0.05, d / 2 - bv - 0.05), hw = w / 2 - bv, hd = d / 2 - bv, sh = new THREE.Shape();
  sh.moveTo(-hw + r, -hd); sh.lineTo(hw - r, -hd); sh.quadraticCurveTo(hw, -hd, hw, -hd + r); sh.lineTo(hw, hd - r); sh.quadraticCurveTo(hw, hd, hw - r, hd); sh.lineTo(-hw + r, hd); sh.quadraticCurveTo(-hw, hd, -hw, hd - r); sh.lineTo(-hw, -hd + r); sh.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, bv - h / 2, 0); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), long = w >= d ? p.getX(i) : p.getZ(i), short = w >= d ? p.getZ(i) : p.getX(i);
    if (ay > 0.5) uv.setXY(i, short * s, long * s); else if ((ax > 0.5) === (w >= d)) uv.setXY(i, short * s, p.getY(i) * s); else uv.setXY(i, p.getY(i) * s + 0.37, long * s); }
  return g;
}

// Contact shade: how much of the sky each spot of the floor loses to the walls beside it. Worked out from the board's
// own walls, so every board gets it the same way. It dims sky light only; the sun's shadow is the sun's business.
function contactShade(board) {
  const { W, H, walls } = board, k = 2, w = Math.round(W * k), h = Math.round(H * k), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = -W / 2 + (i + 0.5) / k, z = -H / 2 + (j + 0.5) / k; let a = 1;
    for (const r of walls) { const d = r.round ? Math.max(0, Math.hypot(x - r.cx, z - r.cz) - r.round) : Math.hypot(x - Math.max(r.x0, Math.min(r.x1, x)), z - Math.max(r.z0, Math.min(r.z1, z))); if (d < 12) a *= 1 - 0.45 * Math.exp(-d / 2.6); }
    const v = Math.round(255 * a), o = (j * w + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = true; return t;
}
// the edge of the plywood seen inside a hole: thin layers, light and dark
function plyEdge() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'); const cols = ['#c9a878', '#8f6d47', '#c2a070', '#86633f', '#c6a575', '#8a6843', '#bf9c6c'];
  cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, Math.round(i * 64 / cols.length), 4, Math.ceil(64 / cols.length)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function makeBoardView(scene, board) {
  const group = new THREE.Group(); scene.add(group);
  const { W, H } = board, T = BOX.wallT, floorMat = await material(board.floorName), wallMat = await material(board.walls[0].mat), ballMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.86, 0.64, 0.33, THREE.SRGBColorSpace), metalness: 1, roughness: 0.2 }); /* the frozen game's bronze; its skin is view/ballView.js */
  // what the spray leaves on wood (view/stainView.js): patched first, so the marks lie over the grain, the bruises and the wet
  const cmat = board.level.cover ? board.level.cover.mat : null, wxr = WEATHER[board.level.weather] || {}, stainView = (cmat === 'mud' || cmat === 'sand' || board.water) && scene.userData.stage ? makeStainView(scene.userData.stage.renderer, board, cmat === 'sand' ? { color: [0.6, 0.47, 0.31], dryTone: 1, dry: 0.2, face: 0.4 } : { color: [0.27, 0.17, 0.1], dryTone: 1.9, dry: wxr.rain ? 0.015 : cmat === 'mud' ? 0.16 : 0.13, face: 0.4 }) : null; /* mud dries slowly and paler, water beads are gone in some seconds, nothing dries in the rain */
  if (stainView) { stainView.patch(wallMat); if (!cmat) stainView.patch(floorMat); }
  const shade = contactShade(board), light = scene.userData.light, ray = light && !board.level.cover; /* bare ground takes the ray-traced light; a covered board keeps the shadow map until its layer moves over */
  if (ray) { light.level(board, board.rimH, T, board.walls.filter((w) => !w.outer).map((w) => { if (w.round) return w; const j = joins(w, board.walls); return { ...w, x0: w.x0 - j[0], x1: w.x1 + j[1], z0: w.z0 - j[2], z1: w.z1 + j[3] }; })); /* the light takes the walls as they are drawn, run into what they touch: no open notch for light to come through (robert Dec 28) */ light.patch(floorMat, 'floor'); light.patchWall(wallMat); } else { if (light) { light.level(board, board.rimH, T, board.walls.filter((w) => !w.outer).map((w) => { const j = joins(w, board.walls); return { ...w, x0: w.x0 - j[0], x1: w.x1 + j[1], z0: w.z0 - j[2], z1: w.z1 + j[3] }; }), false); light.patchWall(wallMat); } floorMat.aoMap = shade; floorMat.aoMapIntensity = 1; } if (!board.level.cover) wetFloor(floorMat, board.W, board.H); /* bare wood shows the water lying on it */ const wearView = board.level.cover ? null : makeWearView(floorMat, board); const guideView = makeGuideView(floorMat, board); /* the painted numbers and, on tutorial boards, the line */ const gougeView = makeGougeView(wallMat); scene.userData.floorBounce = FLOOR_BOUNCE[board.level.cover ? board.level.cover.mat : 'birch'] || FLOOR_BOUNCE.birch;
  { const before = wallMat.onBeforeCompile, key = wallMat.customProgramCacheKey ? wallMat.customProgramCacheKey() : ''; /* wall faces take the light the floor throws back at them: strongest at the foot, on upright faces only */
    wallMat.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uFlB = scene.userData.bounce;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBncP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBncP = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBncP; uniform vec3 uFlB;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n{ vec3 fnw = normalize(cross(dFdx(vBncP), dFdy(vBncP))); float sd = 1. - smoothstep(.3, .8, abs(fnw.y)); irradiance += uFlB * sd * mix(1., .6, clamp(vBncP.y / ${BOX.wallH.toFixed(1)}, 0., 1.)); }`); };
    wallMat.customProgramCacheKey = () => key + '|bounce'; wallMat.needsUpdate = true; }
  for (const m of [wallMat, floorMat]) { const before = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; /* lens trial: the sun's sheen on the wood, a soft bright patch that slides as the board leans (stage sets where and how strong; strength 0 = nothing) */
    m.onBeforeCompile = (sh, r) => { if (before) before(sh, r); sh.uniforms.uGlint = scene.userData.glint;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGlP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGlP = (modelMatrix * vec4(transformed, 1.)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGlP; uniform vec4 uGlint;')
        .replace('#include <opaque_fragment>', '{ vec2 gd = (vGlP - uGlint.xy) / uGlint.z; float gg = exp(-dot(gd, gd)) * uGlint.w; outgoingLight = outgoingLight * (1. + 1.2 * gg) + vec3(.16, .14, .1) * gg; /* Mac on 2002: at .55 it could not be seen on a real graphics chip */ }\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => key + '|glint'; m.needsUpdate = true; }
  cloudy(floorMat); cloudy(wallMat);
  const wallView = makeWallView(wallMat, await tex('walnutCol', true), await tex('walnutBump'), BOX.wallH), wallRain = !!(WEATHER[board.level.weather] && WEATHER[board.level.weather].rain); wallView.winter(board.floorName === 'ice' ? 1 : 0); wallView.grey(board.floorName === 'ice' ? 0.6 : (WEATHER[board.level.weather] && WEATHER[board.level.weather].greyWood) || 0); /* an iced board's wood has weathered grey (robert's targets) */ if (light && board.level.cover) { const cl = (WEATHER[board.level.weather] && WEATHER[board.level.weather].cloud) || 0; light.U.uBsS.value = 1 + 3 * cl; light.U.uBsA.value = 0.45 - 0.2 * cl; } /* under cloud the ball's shadow has a wider, softer edge and takes less of the sky's light */ /* the walls' own wood, wet when it rains */ /* and where the ball has rubbed it */
  // floor: a sheet with the holes cut out
  const shape = new THREE.Shape(); shape.moveTo(-W / 2 - T, -H / 2 - T); shape.lineTo(W / 2 + T, -H / 2 - T); shape.lineTo(W / 2 + T, H / 2 + T); shape.lineTo(-W / 2 - T, H / 2 + T); shape.closePath();
  for (const h of board.holes) { const p = new THREE.Path(), n = 64; for (let i = 0; i < n; i++) { const a = -i / n * Math.PI * 2, x = h.x + h.r * Math.cos(a), y = -h.z + h.r * Math.sin(a); if (i) p.lineTo(x, y); else p.moveTo(x, y); } p.closePath(); shape.holes.push(p); }
  const fg = new THREE.ShapeGeometry(shape, 48); fg.rotateX(-Math.PI / 2);
  { const p = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, 0.5 - p.getZ(i) / H); }
  const floor = new THREE.Mesh(fg, floorMat); floor.receiveShadow = !ray; floor.castShadow = true; floor.name = 'floor'; group.add(floor);
  // each hole: the plywood edge you see into, and a brass ring round the finish
  const brass = new THREE.MeshStandardMaterial({ color: 0xe0a83c, metalness: 1, roughness: 0.35, envMapIntensity: 1, side: THREE.BackSide }), plyTex = plyEdge(), ply = new THREE.MeshStandardMaterial({ map: plyTex, roughness: 0.8, side: THREE.BackSide }), dark = new THREE.MeshBasicMaterial({ color: 0x050302 });
  let endRing = null; /* the painted finish ring; on sand, snow or mud it lies on the layer (placed when the layer is poured) */
  const shaft = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  for (const h of board.holes) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, board.floorT, 64, 1, true), h.end && board.level.cover ? brass : ply); /* every hole shows its plywood edge, as in the frozen game; under sand, snow or mud the finish is lined with brass so it still reads */ sl.position.set(h.x, -board.floorT / 2, h.z); sl.receiveShadow = true; group.add(sl);
    { const dp = board.depth - board.floorT, tg = new THREE.CylinderGeometry(h.r, h.r, dp, 48, 1, true), tp = tg.attributes.position, tc = new Float32Array(tp.count * 3); /* below the plywood the hole goes on down into the box: the light dies away with depth (the frozen game's soft falloff), it is not a black lid */
      for (let i = 0; i < tp.count; i++) { const u = Math.max(0, tp.getY(i) / dp + 0.5), k = Math.pow(u, 3); tc[i * 3] = 0.032 * k; tc[i * 3 + 1] = 0.019 * k; tc[i * 3 + 2] = 0.011 * k; } tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
      const tube = new THREE.Mesh(tg, shaft); tube.position.set(h.x, -board.floorT - dp / 2, h.z);
      if (h.bore) { const B = h.bore; tg.translate(0, -dp / 2, 0); tube.position.set(h.x, -board.floorT, h.z); tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-B.ux * Math.cos(B.lean), -Math.sin(B.lean), -B.uz * Math.cos(B.lean))); } /* a throwing hole (rules/portal.js) is drilled at an angle: you see its bore run off under the floor the way the ball comes up it */
      group.add(tube); }
    if (h.end) { const rs = Math.max(.4, Math.min(1, board.ball.r / 5.6)), r0 = h.r + 1.3 * rs, r1 = h.r + 3.1 * rs, half = r1 + 1.2 * rs; /* robert Dec 29: the ring round the finish scales down with the ball, and is hand painted like the line */
      const cv = document.createElement('canvas'), N = 384; cv.width = cv.height = N; const g = cv.getContext('2d'), k = N / (2 * half); let sd = Math.round(h.x * 13 + h.z * 7) | 0; const rn = () => { sd = (sd * 1664525 + 1013904223) | 0; return ((sd >>> 8) & 0xffff) / 65536; };
      g.translate(N / 2, N / 2); g.scale(k, k); g.lineCap = 'round'; const a0 = rn() * 6.283, rm = (r0 + r1) / 2, wd = r1 - r0, turns = 6.283 + .5; /* one loaded brush taken once round: it starts fat, runs thin as the paint gives out, wanders a little, and laps over its own start */
      for (let pass = 0; pass < 3; pass++) { const off = (pass - 1) * wd * .28, ph = rn() * 6; for (let t = 0; t < turns; t += .035) { const u = t / turns, a = a0 + t, wob = wd * .1 * Math.sin(t * 2.3 + ph) + wd * .05 * Math.sin(t * 7.1 + ph * 2.), r = rm + off + wob, load = 1 - .55 * u + .18 * Math.sin(t * 5.3 + pass);
          g.strokeStyle = `rgba(${pass === 1 ? '192,138,58' : '176,122,48'},${(pass === 1 ? .62 : .4) * Math.max(.25, load) * (.75 + .5 * rn())})`; g.lineWidth = wd * (pass === 1 ? .62 : .34) * (.8 + .4 * rn()); g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + .05) * r, Math.sin(a + .05) * r); g.stroke(); } }
      const rt = new THREE.CanvasTexture(cv); rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 4;
      const ring = endRing = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), new THREE.MeshStandardMaterial({ map: rt, metalness: 0, roughness: 0.6, transparent: true, depthWrite: false })) /* the finish: a painted ochre ring round the hole, as in the frozen game */; ring.rotation.x = -Math.PI / 2; ring.position.set(h.x, 0.02, h.z); ring.receiveShadow = true; ring.userData.hole = h; ring.visible = board.floorName === 'ice'; /* on bare wood the ring is now painted by the guide's brush (view/guideView.js), which knows the walls and holes; this ochre ring stays for the ice trial only */ /* on sand, snow and mud the finish is a ring drawn into the layer with a stick (matter/loose.js), not paint (robert Dec 29) */ group.add(ring); }
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * T, H + 2 * T), dark); under.rotation.x = -Math.PI / 2; under.position.y = -board.depth; group.add(under);
  // walls: inner walls and the four box sides are the same thing
  const wallGs = [];
  for (const w of board.walls) { if (w.soft) continue; /* an impact bag is leather, drawn by view/bagView.js */ const hh = w.outer ? w.h : w.h - 1.5, /* inner walls stand a little lower than the box rim, as in the frozen game */ j = w.outer || w.round ? [0, 0, 0, 0] : joins(w, board.walls), bx = (w.x1 + j[1]) - (w.x0 - j[0]), bz = (w.z1 + j[3]) - (w.z0 - j[2]), g0 = w.outer ? boxGeo(w.x1 - w.x0, hh, w.z1 - w.z0) : w.round ? dowelGeo(w.round, hh) : roundWallGeo(bx, hh, bz), g = g0.index ? g0.toNonIndexed() : g0; g.setAttribute('aAx', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(w.x1 - w.x0 > w.z1 - w.z0 ? 1 : 0), 1)); /* which way the grain runs: along the wall */ g.translate((w.x0 - j[0] + w.x1 + j[1]) / 2, hh / 2 - (j[0] + j[1] + j[2] + j[3] > 0 ? 0.02 : 0), (w.z0 - j[2] + w.z1 + j[3]) / 2); wallGs.push(g); /* on bare wood the shadow of the ball on a wall is worked out exactly in view/rayLight.js */ } /* a wall never shades itself through the shadow map: that drew black slivers along its rounded edges and a dark wedge on its top (robert's screenshot, Dec 28). On bare wood the floor's shadows come from the ray pictures, so walls cast nothing into the map and take only the ball's shadow; under sand, snow or mud the walls cast onto the layer and take no map shadow themselves */
  { /* the box's frame is wider than the wall the ball meets (robert on live game 2035: 'i now see beyond the box ... i don't like it'): the strip under the game's header, and the bands on tall screens, show the box's own wood, not the table past it. Picture only: the rules' rim is unchanged */
    const Lp = 14, hh = board.rimH, X = W / 2 + T, Z = H / 2 + T; for (const [x0, x1, z0, z1] of [[-X - Lp, X + Lp, -Z - Lp, -Z], [-X - Lp, X + Lp, Z, Z + Lp], [-X - Lp, -X, -Z, Z], [X, X + Lp, -Z, Z]]) { const g0 = boxGeo(x1 - x0, hh, z1 - z0), g = g0.index ? g0.toNonIndexed() : g0; g.setAttribute('aAx', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(x1 - x0 > z1 - z0 ? 1 : 0), 1)); g.translate((x0 + x1) / 2, hh / 2 - 0.03, (z0 + z1) / 2); wallGs.push(g); } }
  { /* all the walls and the rim are one mesh (Dec 28: each was its own draw in the main, shadow and mirror pictures: 13 walls made some 39 draws a frame on robert's phone, where every draw costs script time). Same wood, same grain direction per point (aAx), same joins */ let n = 0; for (const g of wallGs) n += g.attributes.position.count; const mg = new THREE.BufferGeometry();
    for (const [k, sz] of [['position', 3], ['normal', 3], ['uv', 2], ['aAx', 1]]) { const a = new Float32Array(n * sz); let o = 0; for (const g of wallGs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } mg.setAttribute(k, new THREE.BufferAttribute(a, sz)); } for (const g of wallGs) g.dispose();
    const m = new THREE.Mesh(mg, wallMat); m.name = 'walls'; m.castShadow = !ray; m.receiveShadow = false; group.add(m); }
  // ball
  const SG = scene.userData.stage, ballView = makeBallView(SG.renderer, ballMat, board, { cube: () => scene.userData.cubeTex, cubePos: () => scene.userData.cubePos, light: ray ? light : null }), blank = makeLife(); if (ray) light.patchBall(ballMat);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(5.6, 128, 96), ballMat); /* dense enough for the stains' volume; the skin's shader works in mm on the 5.6 mm ball */ ball.castShadow = true; ball.receiveShadow = true; group.add(ball); scene.userData.shiny = { mesh: ball, material: brass, also: [] }; /* the ball reads the mirror picture itself */ /* the stage draws what the ball mirrors */
  // the loose layer, if this board has one. A new run pours a new layer, so the view follows whichever one the board holds now.
  let looseView = null, rainView = null, pourView = null, pourT = performance.now(), shown = null, waterView = null, wet = null; const looseTex = board.level.cover ? await tex(LOOK[board.level.cover.mat].map, true) : null;
  // what the sand, snow and mud layer reads from the rest of the picture (view/looseView.js)
  const rep = async (name) => { const t = await tex(name, true); if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; } return t; };
  const lzU = board.level.cover ? { ...(light ? light.coverUniforms() : {}), ...(scene.userData.mirror || {}), uLzT: { value: 0 }, uLzBall: { value: new THREE.Vector4() }, uHole: { value: board.holes.map((h) => new THREE.Vector4(h.x, h.z, h.r, 0)) }, uSunB: light ? light.U.uSunB : { value: new THREE.Vector3(0, 1, 0) }, uWood: { value: floorMat.map }, uWoodS: { value: new THREE.Vector3(1, 1, 0) },
    uSdC: { value: await rep('sandCol') }, uSdM: { value: new THREE.Vector3(0.6910, 0.5525, 0.3768) }, uSdOn: { value: 1 }, uSnC: { value: await rep('snowCol') }, uSnM: { value: new THREE.Vector3(0.7155, 0.7470, 0.7877) }, uSnOn: { value: 1 },
    uMdC: { value: await rep('mudCol') }, uMdM: { value: new THREE.Vector3(0.1078, 0.0683, 0.0427) }, uMdOn: { value: 1 } } : null; /* the three mean colours are those of his pictures, as measured in the frozen game */
  let poleView = null, poleT = performance.now(); let capT = performance.now(); const sprayView = light ? makeSprayView(group, { sun: light.U.uSunB, sunC: light.U.uSunC, sky: light.U.uSky, height: scene.userData.pixels, sunny: () => 1 - 0.85 * (wxr.cloud || 0) }) : null; /* what the ball throws up, on every board */ const capView = board.level.cover && board.level.cover.mat === 'snow' ? makeCapView(group, board) : null; /* snow lies on the walls too */
  const bagView = makeBagView(group, board); const iceView = board.floorName === 'ice' && scene.userData.stage ? makeIceView(group, board, scene.userData.stage.renderer) : null; /* an iced board: the sheet over the wood (view/iceView.js) */
  if (scene.userData.stage) scene.userData.stage.mirrorAll = !board.level.cover && board.ball.r >= 7.5;
  const portalView = board.holes.some((h) => h.portal !== undefined) ? makePortalView(group, board) : null; /* Backrooms: the marks that pair portal holes */
  const cutView = makeCutView(scene, board); /* the fall down a hole and the roll out of the box's gate (view/cutView.js) */
  let lastBall = null; return { group, cut: cutView,
    sync(run) { const b = run.ball; cutView.idle(run.state === 'play' && !b.hole); if (bagView) bagView.sync(b); if (wearView && wearView.age) wearView.age(run.board.polish); if (iceView) iceView.sync(run.board.ice, b); if (lzU) lzU.uLzBall.value.set(b.p.x, b.p.y, b.p.z, b.hole ? 0 : b.r); if (lzU) lzU.uLzT.value = run.t + ((run.board.water && run.board.water.age) || 0); if (poleView) { const now = performance.now(); poleView.sync(b, Math.min(0.05, (now - poleT) / 1000)); poleT = now; } if (b !== lastBall) { lastBall = b; if (scene.userData.shiny) scene.userData.shiny.fresh = true; } if (scene.userData.shiny) scene.userData.shiny.falling = !!b.hole || b.p.y < b.r - 1.2; /* from the moment it tips over the lip (was: only once its centre was below the floor, so the frame at the lip mirrored pictures taken at different heights: a ragged pale window) */ wallView.rain(wallRain, run.t + ((run.board.water && run.board.water.age) || 0)); /* the walls stay as wet as the rain has made them over the tries (they went dry in one frame at a retry: Mac check of 1341) */ if (board.loose !== shown) { if (looseView) looseView.clear(); shown = board.loose; looseView = shown ? makeLooseView(group, board, shown, { U: lzU, ray: light ? { head: light.COVER_HEAD, light: light.COVER_LIGHT } : null, mirror: !!scene.userData.mirror, renderer: scene.userData.stage && scene.userData.stage.renderer }) : null; if (endRing && shown) { const h = endRing.userData.hole; { let y = 0; for (let k = 0; k < 12; k++) { const an = k * Math.PI / 6; for (const d of [1.5, 2.9]) y = Math.max(y, shown.top(h.x + Math.cos(an) * (h.r + d), h.z + Math.sin(an) * (h.r + d))); } endRing.position.y = y + 0.25; } if (poleView) { poleView.clear(); poleView = null; } if (board.level.cover.mat === 'snow') { poleView = makePoleView(group, board, h, (x, z) => shown.top(x, z)); endRing.visible = !poleView.count; } /* on snow the finish is ski poles planted round the hole, not the painted ring (robert Dec 28); a new try plants them again */ /* on the highest ground round the hole: snow banked against a wall buried half the ring when it sat at one point's height */ } if (pourView) pourView.clear(); pourView = shown && light && board.level.cover.mat === 'sand' ? makePourView(group, board, shown, { sun: light.U.uSunB, sunC: light.U.uSunC, sky: light.U.uSky, height: scene.userData.pixels }) : null; /* sand pours through the holes */ } if (looseView) looseView.sync(); if (sprayView) sprayView.sync(run.board.spray); if (stainView) stainView.sync(run.board.spray, -run.up.x, -run.up.z); if (capView) { const now = performance.now(); capView.sync(run.board.caps, Math.min(0.05, (now - capT) / 1000), run.state === 'play' && !b.hole ? b : null, !!(shown && shown.kindAt && shown.kindAt(b.p.x, b.p.z) === 'snow')); capT = now; } /* snow on the walls: thinned where it was knocked off, clods sliding and dropping */ if (pourView) { const now = performance.now(); pourView.sync(Math.min(0.05, (now - pourT) / 1000), run.up, scene.userData.eye); pourT = now; } if (board.water !== wet) { if (waterView) waterView.clear(); wet = board.water; waterView = wet ? makeWaterView(group, board, wet, { cube: () => scene.userData.cubeTex, sun: light ? light.U.uSunB : { value: new THREE.Vector3(0, 1, 0) } }) : null; } if (waterView) waterView.sync(b); if (!!(wet && wet.raining) !== !!rainView) { if (rainView) { rainView.clear(); rainView = null; } else rainView = makeRainView(group, board, (x, z, k) => waterView && waterView.ring(x, z, k)); } if (rainView) rainView.sync(wet.rainK, scene.userData.eye); /* falling rain, as hard as the run's rain is now */ if (wearView) { wearView.sync(run.board.polish); wearView.rims(run.board.rims); } gougeView.sync(run.board.marks); ball.scale.setScalar(b.r / 5.6); ball.position.set(b.p.x, b.p.y, b.p.z); if (light) light.U.uBall.value.set(b.p.x, b.p.y, b.p.z, b.r); ball.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]); ballView.sync(run.life || blank, b, ball, SG.camera, SG.sun, board.level.weather); },
    clear() { if (scene.userData.shiny && scene.userData.shiny.mesh === ball) scene.userData.shiny = null; ballView.clear(); if (poleView) poleView.clear(); if (wearView) wearView.clear(); if (guideView) guideView.clear(); if (portalView) portalView.clear(); cutView.clear(); if (looseView) looseView.clear(); if (pourView) pourView.clear(); if (rainView) rainView.clear(); if (capView) capView.clear(); if (bagView) bagView.clear(); if (iceView) iceView.clear(); if (sprayView) sprayView.clear(); if (stainView) stainView.clear(); if (waterView) waterView.clear(); scene.remove(group); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const m of [floorMat, wallMat, ballMat, ply, brass, dark, shade, plyTex]) m.dispose(); } };
}
