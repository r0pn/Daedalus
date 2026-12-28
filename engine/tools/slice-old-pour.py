# Moves the frozen game's sand pour (threads over a hole's lip, landing puff, heap) into engine/view/pourView.js.
# The shaders are taken line for line from groove/maze/src/main.js (read only); the stepping is rewritten for a board that does not turn.
import sys
src = open('/mnt/project-files/groove/maze/src/main.js').read().split('\n')
L = lambda a, b: '\n'.join(src[a - 1:b])
head = '''// The sand that pours through a hole: threads leaving the lip where the layer spills (16 bins round each hole, filled by matter/loose.js),
// the puff where they land, and the heap that grows below. The frozen game's picture, line for line; only the stepping is new, because
// this engine's board does not turn: the fall leans with the tilt instead.
import * as THREE from 'three';
const POURL = { uPSun: { value: new THREE.Vector3(0, 1, 0) }, uPSunC: { value: new THREE.Vector3(1, 1, 1) }, uPSky: { value: new THREE.Vector3(1, 1, 1) }, uPBoxI: { value: new THREE.Matrix4() }, uPHc: { value: new THREE.Vector3(0, 0, 7) }, uPOld: { value: 0 } };
const window = {}, location = { search: '' }; /* the frozen game's test switches, all off */
'''
tail = '''
export function makePourView(group, board, O, feeds) {
  const FT = board.floorT, G = 9810, NS = SF.NS, NG = SF.NG, holes = board.holes, caps = [], fill = [], meshes = [], _pu = new THREE.Vector3(0, 1, 0), _pg = new THREE.Vector3(), _pq = new THREE.Quaternion(), gd = new THREE.Vector3(0, -1, 0);
  holes.forEach((h, n) => { const cp = new THREE.Mesh(new THREE.ConeGeometry(h.r - 0.05, 1, 40, 1).translate(0, 0.5, 0), capSandMat); cp.position.set(h.x, -FT - 22, h.z); cp.visible = false; pourHole(cp, h); group.add(cp); caps[n] = cp; fill[n] = 0; });
  const heaps = () => caps.forEach((c, n) => { const h = holes[n]; fill[n] = Math.min(7, 2 * (O.drained[n] || 0) / (Math.PI * h.r * h.r)); /* drawn twice its true height so the cone reads, as in the frozen game */ const f = fill[n], show = f > 0.05; c.visible = show; if (!show) return;
    const ch = Math.min(f * 1.2, (h.r - 0.05) * 0.45); c.scale.set(1, Math.max(0.05, ch), 1); c.position.set(h.x, Math.min(-FT - 11 - ch, -FT - 22 + Math.max(0, f - ch / 3)), h.z); c.quaternion.copy(_pq.setFromUnitVectors(_pu, _pg.copy(gd).negate())); });
  return {
    sync(dt, up, eye) { /* up = the run's up vector in the board's frame; eye = the camera's place */
      POURL.uPSun.value.copy(feeds.sun.value).normalize(); POURL.uPSunC.value.copy(feeds.sunC.value); POURL.uPSky.value.copy(feeds.sky.value); SF.uT.value += dt; SF.uH.value = feeds.height() / 2;
      gd.set(-up.x, -up.y, -up.z).normalize(); heaps(); const tl = Math.hypot(gd.x, gd.z), t = SF.uT.value, lx = gd.x / Math.max(0.2, -gd.y), lz = gd.z / Math.max(0.2, -gd.y);
      holes.forEach((h, n) => { const F = O.flow && O.flow[n]; if (h.end || !F) return; let tot = 0; for (let b = 0; b < 16; b++) tot += F[b];
        let o = meshes[n]; if (!o) { if (tot < 0.01) return; o = meshes[n] = sfMesh(); pourHole(o, h); pourHole(o.userData.puff, h); group.add(o); } o.visible = tot > 0.005; if (!o.visible) return;
        const P = o.geometry.attributes.position, Q = o.geometry.attributes.aQ, top = caps[n].visible ? caps[n].position.y + caps[n].scale.y : -FT - 22;
        const hr = (k) => { const v = Math.sin(n * 91.7 + k * 12.9898) * 43758.5453; return v - Math.floor(v); };
        const yEnd = Math.max(top, -FT - 22) - 0.3, Tf = Math.sqrt(2 * Math.max(1, -yEnd) / G), hc = hr(-3), act = 0.4 + 0.5 * hc, wk = 0.55 + 0.5 * hr(-5); /* every hole has its own pour: how many threads, how wide, where they bunch */
        for (let s = 0; s < NS; s++) { const sd = hr(s * 7 + 1), a = (hr(s * 7 + 2) + 0.12 * Math.sin(hr(s * 7 + 2) * 6.2832 * (1 + Math.floor(hc * 3)) + hc * 9)) * 6.2832, wm = (0.35 + 1.5 * hr(s * 7 + 3) ** 2) * wk, lenF = Math.min(1, 0.75 + 0.3 * hr(s * 7 + 4)), r0 = h.r + 0.02 - 0.2 * hr(s * 7 + 5), cap = h.r * (0.08 + 0.22 * hr(s * 7 + 6));
          const bf = (a / 6.2832 + 0.5) * 16 - 0.5, b0 = Math.floor(bf), fr = bf - b0, fl = F[(b0 + 16) & 15] * (1 - fr) + F[(b0 + 17) & 15] * fr;
          const pu = 0.5 + 1.0 * (0.5 + 0.5 * Math.sin(t * (1.3 + sd * 2.1) + sd * 40) * Math.sin(t * (0.6 + sd * 1.3) + sd * 9));
          const f = hr(s * 7 + 9) < act ? Math.min(1, fl / 45 * pu) : 0, cx = Math.cos(a), cz = Math.sin(a); let tx = -cz, tz = cx; const wd = (0.22 + 0.55 * f) * wm, v0 = 10 + 30 * f + 120 * tl, y0 = 0.12, Ts = Tf * Math.sqrt(lenF);
          for (let k = 0; k < NG; k++) { const o2 = (s * NG + k) * 2, kf = k / (NG - 1), tt = Ts * Math.pow(kf, 1.5), fall = 0.5 * G * tt * tt, inw = Math.min(cap, v0 * tt);
            let x = h.x + cx * (r0 - inw) + lx * fall, z = h.z + cz * (r0 - inw) + lz * fall; const y = y0 - fall; /* straight down in the room: in the board's frame the fall leans with the tilt */
            const rx = x - h.x, rz = z - h.z, rl = Math.hypot(rx, rz), lim = h.r - 0.2; if (rl > lim) { x = h.x + rx / rl * lim; z = h.z + rz / rl * lim; }
            { const ex = eye.x - x, ez = eye.z - z, ey = eye.y - y; let sx = gd.y * ez - gd.z * ey, sz = gd.x * ey - gd.y * ex; const sl = Math.hypot(sx, sz) || 1, face = Math.min(1, (k + 1) / 3); tx = (-cz) * (1 - face) + (sx / sl) * face; tz = cx * (1 - face) + (sz / sl) * face; const tn = Math.hypot(tx, tz) || 1; tx /= tn; tz /= tn; } /* turned to the eye round the fall axis */
            const hw = wd * (1 + fall / 5) * 0.5, fe = f * (1 - Math.pow(Math.max(0, (kf - 0.72) / 0.28), 1.5)); /* the end puffs out and fades: no rope */
            P.setXYZ(o2, x - tx * hw, y, z - tz * hw); P.setXYZ(o2 + 1, x + tx * hw, y, z + tz * hw); Q.setXYZW(o2, 0, fall, fe, sd); Q.setXYZW(o2 + 1, 1, fall, fe, sd);
            if (k === NG - 1) { const pp = o.userData.puff.geometry.attributes.position, ps = o.userData.puff.geometry.attributes.aS; pp.setXYZ(s, x, y + 0.4, z); ps.setXY(s, 2.4 + 3.4 * f * (0.6 + 0.8 * sd), lenF > 0.97 ? Math.min(1, f * 1.8) : 0); pp.needsUpdate = ps.needsUpdate = true; } } }
        P.needsUpdate = Q.needsUpdate = true; }); },
    clear() { for (const o of [...caps, ...meshes]) if (o) { group.remove(o); o.geometry.dispose(); if (o.userData.puff) o.userData.puff.geometry.dispose(); } } };
}
'''
out = head + L(508, 513) + '\n' + L(515, 523) + '\n' + L(547, 587) + '\n' + tail
open(sys.argv[1], 'w').write(out)
