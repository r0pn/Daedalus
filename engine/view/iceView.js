// The iced board: the picture of matter/ice.js. A sheet of ice lying on the wood, drawn over the floor.
//   the sheet      milky where it is thick and frosted, clearer between; the wood shows dimly through it, and it shines
//   over a hole    the ice is thin and clear, so the dark of the hole shows through it as a deep blue disc: the holes are
//                  hidden, not invisible (a fair warning, and what thin ice over a void looks like)
//   cracks         the first weight on a lid stars it; the cracks lengthen and multiply as the lid weakens
//   a broken lid   a ragged hole in the sheet with a white broken edge
//   skate lines    every stroke the ball has cut is drawn once into a picture of the whole board (a render target),
//                  fine and white; the sheet's shader reads it
import * as THREE from 'three';

const K = 8; // points of the scratch picture per mm
export function makeIceView(group, board, renderer) {
  const { W, H } = board, NH = Math.min(16, board.holes.length);
  const rt = new THREE.WebGLRenderTarget(Math.round(W * K), Math.round(H * K), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }); rt.texture.generateMipmaps = false;
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0, 2), sScene = new THREE.Scene(), NSTR = 512;
  const sGeo = new THREE.BufferGeometry(), sPos = new Float32Array(NSTR * 6 * 3), sCol = new Float32Array(NSTR * 6 * 3); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sMesh = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, /* the brightest wins: strokes that overlap at their joins do not add up into beads */ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide })); sMesh.frustumCulled = false; sScene.add(sMesh);
  // snow blown against every wall and into every corner (robert's targets, Dec 29): how near each point of the sheet is to wood, kept as a picture
  const BK = 2, bw = Math.round(W * BK), bh = Math.round(H * BK), bd = new Uint8Array(bw * bh), inner = board.walls.filter((w) => !w.outer);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const x = (i + .5) / bw * W - W / 2, z = (j + .5) / bh * H - H / 2; let d1 = Math.min(W / 2 - Math.abs(x), H / 2 - Math.abs(z)), d2 = Math.max(W / 2 - Math.abs(x), H / 2 - Math.abs(z));
    for (const w of inner) { const d = Math.hypot(Math.max(w.x0 - x, x - w.x1, 0), Math.max(w.z0 - z, z - w.z1, 0)); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    bd[j * bw + i] = Math.round(255 * Math.max(0, Math.min(1, 1 - (d1 - 2.5 * Math.max(0, 1 - d2 / 9)) / 8))); } /* 1 at the wood, 0 from 8 mm out; where two walls meet the snow reaches further */
  const bank = new THREE.DataTexture(bd, bw, bh, THREE.RedFormat, THREE.UnsignedByteType); bank.magFilter = bank.minFilter = THREE.LinearFilter; bank.needsUpdate = true;
  const U = { uIceB: { value: bank }, uIceH: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -1, 0)) }, uIceS: { value: rt.texture } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, envMapIntensity: 1.8, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIceP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIceP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vIceP; uniform vec4 uIceH[16]; uniform sampler2D uIceS, uIceB; float gIceR = 0.;
        float iceH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float iceN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(iceH(i), iceH(i + vec2(1., 0.)), f.x), mix(iceH(i + vec2(0., 1.)), iceH(i + 1.), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 p = vIceP.xz; vec2 r1 = mat2(.8, -.6, .6, .8) * p, r2 = mat2(.28, .96, -.96, .28) * p; vec2 wq = p + 7. * vec2(iceN(r1 * .045 + 3.), iceN(r2 * .045 + 17.));
          /* robert's targets (Dec 29, after 'doesnt give a ice vibe at all'): pale milky blue-grey ice with depth. Slate where the ice is clear and you look into it, milk where it froze cloudy, in big soft shapes; thin white cracks with a soft glow, running at angles; fine white specks */
          float milk = iceN(wq * .028 + 3.) * .55 + iceN(r1 * .07 + 9.) * .3 + iceN(r2 * .19 + 2.) * .15; milk = smoothstep(.4, .82, milk); float fr = milk;
          float vein, glow; { vec2 g = (r1 + 2.5 * vec2(iceN(r2 * .12), iceN(r1 * .12 + 5.))) / 24., gi = floor(g), gf = fract(g); float f1 = 9., f2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), h = fract(sin(vec2(dot(gi + o, vec2(127.1, 311.7)), dot(gi + o, vec2(269.5, 183.3)))) * 43758.5453); float dd = length(o + h - gf); if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd; }
            float keep = smoothstep(.25, .5, iceN(r2 * .05 + 7.)), e = f2 - f1; vein = smoothstep(.03, .008, e) * keep * (.55 + .45 * iceN(r1 * .3)); glow = smoothstep(.22, 0., e) * keep; } /* the crack itself, and the pale bruise in the ice either side of it */
          float fine = smoothstep(.022, 0., abs(iceN(r2 * .21 + wq * .04 + 19.) - .5)) * smoothstep(.5, .7, iceN(r1 * .04 + 13.)) * .45; /* hairlines, here and there */
          vec3 col = mix(vec3(.25, .32, .41), vec3(.74, .80, .86), milk); col = mix(col, vec3(.86, .9, .94), glow * .35); col = mix(col, vec3(.96, .98, 1.), max(vein, fine) * .85);
          col = mix(col, vec3(.97, .98, 1.), smoothstep(.9, .95, iceN(p * 2.6 + 31.)) * .5); /* specks of snow */
          float al = .96, rough = mix(.05, .32, milk);
          float bk = texture2D(uIceB, vec2(p.x / ${W.toFixed(3)} + .5, p.y / ${H.toFixed(3)} + .5)).r; bk = smoothstep(.74 + .2 * iceN(p * .22 + 40.), 1.02, bk + .2 * iceN(p * 1.1 + 8.) + .08 * iceN(p * 4.)); /* the bank: ragged, deeper in some stretches */
          vec3 snowC = vec3(.93, .95, .98) * (.9 + .1 * iceN(p * 3.1)); float dust = smoothstep(.35, .8, texture2D(uIceB, vec2(p.x / ${W.toFixed(3)} + .5, p.y / ${H.toFixed(3)} + .5)).r) * smoothstep(.5, .8, iceN(p * 2.2 + 50.)) * .5; /* loose snow scattered out from the banks */
          for (int i = 0; i < ${NH}; i++) { vec4 o = uIceH[i]; if (o.z <= 0.) continue; vec2 dv = p - o.xy; float d = length(dv), an = atan(dv.y, dv.x), fi = float(i);
            if (o.w < -1.5) { if (d < o.z + .15) discard; continue; } /* the finish: never iced over, a clean round hole */
            if (o.w < 0.) { float jag = o.z + .2 + .7 * (iceN(vec2(an * 3.2 + fi * 5., fi)) - .35) + .9 * abs(fract(an * 2.07 + iceN(vec2(an * 5., fi + 3.)) * 1.3) - .5) * step(.3, iceN(vec2(floor(an * 2.07) + fi * 3., 9.))); /* broad bites plus sharp shards where plates snapped off */ if (d < jag) discard; float ed = smoothstep(jag + 1.3, jag, d); col = mix(col, vec3(.97, .99, 1.), ed * .85); al = mix(al, .95, ed); rough = mix(rough, .7, ed); continue; } /* broken: a ragged hole with a white, crushed edge */
            float lid = smoothstep(o.z + .5, o.z - .7, d); /* thin clear ice over the void */
            lid = smoothstep(o.z + 1.4, o.z - 1.6, d); col = mix(col, vec3(.17, .22, .29), lid * (.72 - .22 * milk)); rough = mix(rough, .06, lid * .5); /* a soft dim disc seen through the ice, as in his pictures */ /* a darker, clearer patch, fainter where frost lies over it */
            float ring = smoothstep(.7, 0., abs(d - o.z - .1)) * .16; col = mix(col, vec3(.9, .96, 1.), ring); al += ring * .2; /* where thin meets thick: a faint pale seam */
            if (o.w < .999) { float k = 1. - o.w, reach = o.z * (.55 + 1.1 * k) + 1.5, rays = smoothstep(.06 + .05 * k, 0., abs(iceN(vec2(an * 2.4 + fi * 7., d * .22 + fi)) - .5)), hoop = smoothstep(.3, 0., abs(d - o.z * (.45 + .25 * iceN(vec2(an * 1.5, fi))))) * step(.35, k);
              float c = max(rays, hoop) * smoothstep(reach, reach * .6, d); col = mix(col, vec3(1.), c * .9); al = max(al, c * .95); rough = mix(rough, .5, c); } /* the star of cracks: longer and denser as the lid gives */ }
          float sk = texture2D(uIceS, vec2(p.x / ${W.toFixed(3)} + .5, .5 - p.y / ${H.toFixed(3)})).r; /* the lines the ball has cut */
          col = mix(col, snowC, max(bk, dust)); rough = mix(rough, .92, max(bk, dust)); al = max(al, bk);
          sk = min(1., sk * 1.15); col = mix(col, vec3(.97, .99, 1.), sk * .9); al = max(al, sk * .95); rough = mix(rough, .75, sk);
          diffuseColor = vec4(col, al); gIceR = rough; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gIceR;'); };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), mat); sheet.position.y = 0.04; sheet.renderOrder = 2; sheet.name = 'ice'; sheet.receiveShadow = true; group.add(sheet);
  let of = null, drawn = 0, resets = -1;
  const stroke = (o, x0, z0, x1, z1, hw, c) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * hw, nz = dx / l * hw, ex = dx / l * hw * 0.5, ez = dz / l * hw * 0.5;
    const P = [[x0 - ex + nx, z0 - ez + nz], [x0 - ex - nx, z0 - ez - nz], [x1 + ex + nx, z1 + ez + nz], [x0 - ex - nx, z0 - ez - nz], [x1 + ex - nx, z1 + ez - nz], [x1 + ex + nx, z1 + ez + nz]];
    for (let k = 0; k < 6; k++) { sPos[o + k * 3] = P[k][0]; sPos[o + k * 3 + 1] = -P[k][1]; sPos[o + k * 3 + 2] = -1; sCol[o + k * 3] = sCol[o + k * 3 + 1] = sCol[o + k * 3 + 2] = c; } };
  return {
    sync(I) { if (!I) return;
      for (let i = 0; i < NH; i++) { const h = board.holes[i]; U.uIceH.value[i].set(h.x, h.z, h.r, h.end ? -2 : h.lid > 0 ? (h.cracked ? Math.min(0.99, h.lid) : 1) : -1); }
      if (I !== of || (I.reset || 0) !== resets) { of = I; resets = I.reset || 0; drawn = I.first; const tgt = renderer.getRenderTarget(), col = new THREE.Color(); renderer.getClearColor(col); const a = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.setRenderTarget(tgt); renderer.setClearColor(col, a); }
      let from = Math.max(0, drawn - I.first); if (from >= I.segs.length) return;
      const tgt = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt);
      while (from < I.segs.length) { let n = 0; for (; n < NSTR / 2 && from < I.segs.length; n++, from++) { const s = I.segs[from]; stroke(n * 36, s[0], s[1], s[2], s[3], 0.55, 0.22 * s[4]); stroke(n * 36 + 18, s[0], s[1], s[2], s[3], 0.2, 0.8 * s[4]); } /* each stroke: a narrow bright cut inside a faint frosted band */
        sGeo.setDrawRange(0, n * 12); sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true; renderer.render(sScene, cam); }
      renderer.setRenderTarget(tgt); renderer.autoClear = auto; drawn = I.first + I.segs.length; },
    clear() { group.remove(sheet); sheet.geometry.dispose(); mat.dispose(); rt.dispose(); sGeo.dispose(); sMesh.material.dispose(); },
  };
}
