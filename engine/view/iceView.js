// The iced board: the picture of matter/ice.js. A sheet of ice lying on the wood, drawn over the floor.
//   the sheet      milky where it is thick and frosted, clearer between; the wood shows dimly through it, and it shines
//   over a hole    the ice is thin and clear, so the dark of the hole shows through it as a deep blue disc: the holes are
//                  hidden, not invisible (a fair warning, and what thin ice over a void looks like)
//   cracks         the first weight on a lid stars it; the cracks lengthen and multiply as the lid weakens
//   a broken lid   a ragged hole in the sheet with a white broken edge
//   skate lines    every stroke the ball has cut is drawn once into a picture of the whole board (a render target),
//                  fine and white; the sheet's shader reads it
import * as THREE from 'three';
import { paintIce } from './icePaint.js';

const K = 8; // points of the scratch picture per mm
export function makeIceView(group, board, renderer) {
  const { W, H } = board, NH = Math.min(16, board.holes.length);
  const rt = new THREE.WebGLRenderTarget(Math.round(W * K), Math.round(H * K), { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType }); rt.texture.generateMipmaps = false;
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0, 2), sScene = new THREE.Scene(), NSTR = 512;
  const sGeo = new THREE.BufferGeometry(), sPos = new Float32Array(NSTR * 6 * 3), sCol = new Float32Array(NSTR * 6 * 3); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sMesh = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, /* the brightest wins: strokes that overlap at their joins do not add up into beads */ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide })); sMesh.frustumCulled = false; sScene.add(sMesh);
  // snow blown against every wall and into every corner (robert's targets, Dec 29): how near each point of the sheet is to wood, kept as a picture
  const BK = 4, bw = Math.round(W * BK), bh = Math.round(H * BK), bd = new Uint8Array(bw * bh), inner = board.walls.filter((w) => !w.outer);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const x = (i + .5) / bw * W - W / 2, z = (j + .5) / bh * H - H / 2; let d1 = Math.min(W / 2 - Math.abs(x), H / 2 - Math.abs(z)), d2 = Math.max(W / 2 - Math.abs(x), H / 2 - Math.abs(z));
    for (const w of inner) { const d = Math.hypot(Math.max(w.x0 - x, x - w.x1, 0), Math.max(w.z0 - z, z - w.z1, 0)); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    bd[j * bw + i] = Math.round(255 * Math.max(0, Math.min(1, 1 - (d1 - 5.5 * Math.max(0, 1 - d2 / 11) ** 1.5) / 8))); } /* 1 at the wood, 0 from 8 mm out; where two walls meet the snow reaches further */
  const bank = new THREE.DataTexture(bd, bw, bh, THREE.RedFormat, THREE.UnsignedByteType); bank.magFilter = bank.minFilter = THREE.LinearFilter; bank.needsUpdate = true;
  const pnt = paintIce(board), painted = new THREE.DataTexture(pnt.data, pnt.w, pnt.h, THREE.RGBAFormat, THREE.UnsignedByteType); painted.wrapS = painted.wrapT = THREE.MirroredRepeatWrapping; painted.magFilter = THREE.LinearFilter; painted.minFilter = THREE.LinearMipmapLinearFilter; painted.generateMipmaps = true; painted.anisotropy = 4; painted.needsUpdate = true;
  const plates = new THREE.DataTexture(pnt.tilt, pnt.w, pnt.h, THREE.RGBAFormat, THREE.UnsignedByteType); plates.magFilter = plates.minFilter = THREE.LinearFilter; plates.needsUpdate = true;
  const U = { uIceBall: { value: new THREE.Vector4(0, -99, 0, 1) }, uIceQ: { value: plates }, uIceP: { value: painted }, uIceB: { value: bank }, uIceH: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, -1, 0)) }, uIceS: { value: rt.texture } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, envMapIntensity: 1.8, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIceP, vIceW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIceP = position; vIceW = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vIceP; uniform vec4 uIceH[16]; uniform sampler2D uIceS, uIceB, uIceP, uIceQ; varying vec3 vIceW; uniform vec4 uIceBall; vec3 gIceG = vec3(0.), gIceBc = vec3(0.); float gIceBm = 0.; float gIceR = 0.;
        float iceH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float iceN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(iceH(i), iceH(i + vec2(1., 0.)), f.x), mix(iceH(i + vec2(0., 1.)), iceH(i + 1.), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 p = vIceP.xz, WH = vec2(${W.toFixed(3)}, ${H.toFixed(3)}); vec4 pt = texture2D(uIceP, p / WH + .5), pq = texture2D(uIceQ, p / WH + .5); /* painted for this board (view/icePaint.js): cracks, frost, bubbles, snow; how each plate leans, how the snow is lit */
          /* robert Dec 29 on the painted sheet: 'ice lacks depth, IOR, bubbles, imperfection, feels too cartoony', with a layered-depth shader as the way. The ice has a thickness you look INTO: a crack is a sheet standing in the ice, so it is drawn again and again deeper down along the line of sight and becomes a pale curtain that leans as the board tilts; bubbles hang at their own depths; the deeper, the bluer and dimmer. Seen from nearly straight above a true 3 mm sheet would shift almost nothing, so the depth is drawn as 9 mm */
          vec3 Vw = normalize(cameraPosition - vIceW); vec2 par = Vw.xz / max(Vw.y, .3) * 9. + cameraPosition.xz / cameraPosition.y * 16.; /* Mac on 2059: no shift to be seen at 5 deg. The eye's lean moves the depth further than true sight lines would */ float bubs = 0., cur = 0.;
          /* robert Dec 29 night, with a fourth picture and after 'i sent even code and links to make way more real ice': 'the cracks are going in depth as you see'. What the references do (80.lv cracked-ice breakdown, polycount lake ice, the eight-layer demo he linked): the crack mask is read again and again deeper along the sight line and FADED as it goes down, so every break becomes a pale sheet standing in the ice and each plate gets an edge. From straight above an upright sheet has no footprint, so here every break also dips sideways as real fractures do (the dip turns slowly across the board): the sheet shows as a veil falling away from its sharp white line at the surface. The breaks are kept as a distance (view/icePaint.js), so the line stays razor thin at any size */
          vec2 dip = vec2(sin(p.y * .09 + 2. * sin(p.x * .05 + .7)), sin(p.x * .08 + 1.7 + 2. * sin(p.y * .06))) * 1.5; /* Mac on 2258: at 5 mm the sheets read as folded paper in big flat facets. A break's sheet is a narrow veil beside its line */
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
          for (int i = 1; i <= 10; i++) { float d = (float(i) - 1. + jit) / 10.; vec2 q = p - par * .3 * d + dip * d; vec4 s = texture2D(uIceP, q / WH + .5, d * 1.2);
            cur += (1. - cur) * smoothstep(.68, .95, s.r) * pow(1. - d, 1.8) * (.2 + .3 * s.g) * step(.02, d); /* the sheet is hackled: bright and dim along its fall */
            if (i == 3 || i == 6 || i == 9) bubs = max(bubs, texture2D(uIceP, (p - par * d + vec2(23.7, 11.3) * float(i)) / WH + .5).b * (1.15 - d * .7)); } /* bubbles: three depths, each from another part of the picture */
          float frost = pt.g, pale = frost, aa = fwidth(pt.r) * .8 + .012, ln = smoothstep(.915 - aa, .915 + aa, pt.r);
          vec3 col = mix(vec3(.02, .032, .048), vec3(.05, .075, .105), smoothstep(.2, .7, frost)); /* clear ice is near black: you look down into it (his fourth picture) */
          col = mix(col, vec3(.4, .52, .63), min(1., cur * 1.25)); /* the sheets of the breaks, down in the ice */
          col = mix(col, vec3(.42, .55, .68), smoothstep(.25, .6, bubs) * .5); col = mix(col, vec3(.85, .92, .98), smoothstep(.75, 1., bubs) * .8);
          col = mix(col, vec3(.4, .46, .53), smoothstep(.45, 1., frost) * .5); /* frost lies ON the ice: it covers the depth below it */
          col = mix(col, vec3(.88, .93, .98), ln * .95); /* the break at the surface: a hair, crisp and white */
          vec3 snowC = mix(vec3(.3, .4, .58), vec3(.9, .915, .94), pq.b); float bk = pt.a, dust = 0., al = .97, rough = mix(.03, .6, smoothstep(.3, .95, frost)) + .2 * ln;
          { vec2 mb = vec2(sin(p.x * .21 + 1.7 * sin(p.y * .13 + 1.)), sin(p.y * .17 + 1.9 * sin(p.x * .11 + 2.))) * .028; /* Mac on 2059 and 2108: a checker of 3-4 point squares over all frost. It was this: ripples made from lattice noise (0.6 mm cells) bent the wide frost glare cell by cell. Fine waves instead drew a herringbone. Only the slow swell of the sheet is left; the fine imperfection is carried by the frost's roughness */ /* the surface is not flat glass: it froze in slow swells and fine ripples */
            vec3 Np = normalize(vec3((pq.r - .5) * .025 + mb.x, 1., (pq.g - .5) * .025 + mb.y)), Rv = reflect(-Vw, Np); float sh = mix(140., 9., smoothstep(.3, .9, frost)), amp = mix(1., .22, smoothstep(.3, .9, frost));
            float gl = pow(max(dot(Rv, normalize(vec3(-.1, 1., -.28))), 0.), sh) * amp + .5 * pow(max(dot(Rv, normalize(vec3(.3, 1., .45))), 0.), sh * 1.6) * amp; /* two pale stretches of sky: sharp in clear ice, a wide dull bloom on frost */
            float fres = .02 + .98 * pow(1. - max(dot(Np, Vw), 0.), 5.); gIceG = (vec3(.6, .69, .8) * gl * .55 + vec3(.3, .36, .45) * fres * 1.5 * (1. - smoothstep(.3, .9, frost))) * (1. - pt.a);
            /* the ball mirrored in the ice (robert: 'the ball should show as reflection on the ice, with imperfect reflections'): the mirrored line of sight is followed to the ball; ripples bend it, frost blurs it away */
            vec3 oc = vIceW - uIceBall.xyz; float bb = dot(oc, Rv), cc = dot(oc, oc) - uIceBall.w * uIceBall.w, disc = bb * bb - cc; if (disc > 0. && bb < 0.) { float tHit = -bb - sqrt(disc); vec3 hn = normalize(oc + Rv * tHit); float lam = .6 + .6 * max(dot(hn, normalize(vec3(-.45, .6, -.55))), 0.), rim = smoothstep(0., uIceBall.w * uIceBall.w * .35, disc);
              gIceBm = rim * clamp(1.15 - tHit / (uIceBall.w * 1.5), 0., 1.) * (1. - .6 * smoothstep(.4, .95, frost)) * (1. - pt.a) * .38; gIceBc = vec3(.62, .4, .17) * lam + vec3(.5, .45, .35) * pow(max(hn.y, 0.), 6.) * .5; } }
          for (int i = 0; i < ${NH}; i++) { vec4 o = uIceH[i]; if (o.z <= 0.) continue; vec2 dv = p - o.xy; float d = length(dv), an = atan(dv.y, dv.x), fi = float(i);
            if (o.w < -1.5) { if (d < o.z + .15) discard; continue; } /* the finish: never iced over, a clean round hole */
            if (o.w < 0.) { float jag = o.z + .2 + .7 * (iceN(vec2(an * 3.2 + fi * 5., fi)) - .35) + .9 * abs(fract(an * 2.07 + iceN(vec2(an * 5., fi + 3.)) * 1.3) - .5) * step(.3, iceN(vec2(floor(an * 2.07) + fi * 3., 9.))); /* broad bites plus sharp shards where plates snapped off */ if (d < jag - .6) discard; if (d < jag) { float t = (jag - d) / .6; col = mix(vec3(.62, .76, .84), vec3(.05, .11, .15), smoothstep(0., 1., t)) * (.75 + .5 * iceN(vec2(an * 9., fi))); col = mix(col, vec3(.95, .98, 1.), smoothstep(.18, 0., t)); al = 1.; rough = .35; gIceG *= .2; continue; } /* the broken edge shows how thick the plate is: a pale face going down into the dark (his fourth picture: 'thick broken plates with visible edges') */ float ed = smoothstep(jag + 1.3, jag, d); col = mix(col, vec3(.97, .99, 1.), ed * .85); al = mix(al, .95, ed); rough = mix(rough, .7, ed); continue; } /* broken: a ragged hole with a white, crushed edge */
            float lid = smoothstep(o.z + .5, o.z - .7, d); /* thin clear ice over the void */
            lid = smoothstep(o.z + .5, o.z - .6, d); col = mix(col, vec3(.012, .022, .04), lid * .88 * (1. - bk) * (1. - .45 * smoothstep(.35, .85, pale)) * (1. - .55 * ln)); /* the dark of the hole UNDER the sheet: the sheet's frost and breaks lie over it */ gIceG *= 1. - .9 * lid; /* no glare over a hole: under a bright plate its dark washed out and only the ring was left (Mac on 2031: borderline unfair) */ /* seen THROUGH the ice: frost and cracks of the sheet lie over the dark */ /* a crisp dark circle under the ice, as in his pictures, with a little frost over it */ rough = mix(rough, .06, lid * .5); /* a soft dim disc seen through the ice, as in his pictures */ /* a darker, clearer patch, fainter where frost lies over it */
            float ring = smoothstep(.8, 0., abs(d - o.z - .25 - .3 * iceN(vec2(an * 2., fi + 4.)))) * (.12 + .3 * iceN(vec2(an * 4., fi))); /* a rim of rime round every iced-over hole: on dark clear ice the dark disc alone could not be told from the ice (a fair warning) */ col = mix(col, vec3(.9, .96, 1.), ring); al += ring * .2; /* where thin meets thick: a faint pale seam */
            if (o.w < .999) { float k = 1. - o.w, reach = o.z * (.55 + 1.1 * k) + 1.5, rays = smoothstep(.06 + .05 * k, 0., abs(iceN(vec2(an * 2.4 + fi * 7., d * .22 + fi)) - .5)), hoop = smoothstep(.3, 0., abs(d - o.z * (.45 + .25 * iceN(vec2(an * 1.5, fi))))) * step(.35, k);
              float c = max(rays, hoop) * smoothstep(reach, reach * .6, d); col = mix(col, vec3(1.), c * .9); al = max(al, c * .95); rough = mix(rough, .5, c); } /* the star of cracks: longer and denser as the lid gives */ }
          float sk = texture2D(uIceS, vec2(p.x / ${W.toFixed(3)} + .5, .5 - p.y / ${H.toFixed(3)})).r; /* the lines the ball has cut */
          col = mix(col, snowC, max(bk, dust)); rough = mix(rough, .92, max(bk, dust)); al = max(al, bk);
          col = mix(col, gIceBc, gIceBm); gIceG *= 1. - gIceBm; sk = min(1., sk * 1.5); col = mix(col, vec3(.8, .86, .92), sk * .9); gIceG *= 1. - sk * .8; /* a cut is frosted: it does not shine */ al = max(al, sk * .95); rough = mix(rough, .75, sk);
          diffuseColor = vec4(col, al); gIceR = rough; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gIceR;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gIceG;'); };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), mat); sheet.position.y = 0.04; sheet.renderOrder = 2; sheet.name = 'ice'; sheet.receiveShadow = true; group.add(sheet);
  let of = null, drawn = 0, resets = -1;
  const stroke = (o, x0, z0, x1, z1, hw, c) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * hw, nz = dx / l * hw, ex = dx / l * hw * 0.5, ez = dz / l * hw * 0.5;
    const P = [[x0 - ex + nx, z0 - ez + nz], [x0 - ex - nx, z0 - ez - nz], [x1 + ex + nx, z1 + ez + nz], [x0 - ex - nx, z0 - ez - nz], [x1 + ex - nx, z1 + ez - nz], [x1 + ex + nx, z1 + ez + nz]];
    for (let k = 0; k < 6; k++) { sPos[o + k * 3] = P[k][0]; sPos[o + k * 3 + 1] = -P[k][1]; sPos[o + k * 3 + 2] = -1; sCol[o + k * 3] = sCol[o + k * 3 + 1] = sCol[o + k * 3 + 2] = c; } };
  return {
    sync(I, ball) { if (!I) return; if (ball) U.uIceBall.value.set(ball.p.x, ball.hole ? -99 : ball.p.y + 0.04, ball.p.z, ball.r);
      for (let i = 0; i < NH; i++) { const h = board.holes[i]; U.uIceH.value[i].set(h.x, h.z, h.r, h.end ? -2 : h.lid > 0 ? (h.cracked ? Math.min(0.99, h.lid) : 1) : -1); }
      if (I !== of || (I.reset || 0) !== resets) { of = I; resets = I.reset || 0; drawn = I.first; const tgt = renderer.getRenderTarget(), col = new THREE.Color(); renderer.getClearColor(col); const a = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.setRenderTarget(tgt); renderer.setClearColor(col, a); }
      let from = Math.max(0, drawn - I.first); if (from >= I.segs.length) return;
      const tgt = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt);
      while (from < I.segs.length) { let n = 0; for (; n < NSTR / 2 && from < I.segs.length; n++, from++) { const s = I.segs[from]; stroke(n * 36, s[0], s[1], s[2], s[3], 0.55, 0.22 * s[4]); stroke(n * 36 + 18, s[0], s[1], s[2], s[3], 0.2, 0.8 * s[4]); } /* each stroke: a narrow bright cut inside a faint frosted band */
        sGeo.setDrawRange(0, n * 12); sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true; renderer.render(sScene, cam); }
      renderer.setRenderTarget(tgt); renderer.autoClear = auto; drawn = I.first + I.segs.length; },
    clear() { group.remove(sheet); sheet.geometry.dispose(); mat.dispose(); rt.dispose(); painted.dispose(); plates.dispose(); sGeo.dispose(); sMesh.material.dispose(); },
  };
}
