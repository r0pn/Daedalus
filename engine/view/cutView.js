// The fall: what you see when the ball drops down a hole that is not the finish. The frozen game's cut scene (groove/maze/src/main.js,
// startCut / stepCut, robert Dec 24-25: 'the ball goes into the dark'), ported as it was (robert Dec 30: 'we lost the better animation of
// the ball falling in the hole ... we lost the transition animation of the ball exiting the gate of a regular wood maze').
//   shot 0  down the hole: the eye looks into the hole, the ball drops away slowly and goes dark
//   shot 1  out of the box: the wide front shot, the ball rolls out of the exit hole into the tray
//   shot 2  in the tray: close, it lands, rocks, and twitches once
// The first fall on a board gets one of the three by its own dice; later falls get the short drop, so the punishment never outlasts the play.
// The box's underside (skirt, base, exit hole, tray, table) exists only while a cut plays: nothing of it is drawn or lit in play.
import * as THREE from 'three';
import { BOX } from '../core/board.js';

const BD = 34, G = 9810; // the box's depth below the floor top, as in the frozen game

export function makeCutView(scene, board, wood) {
  const { W, H } = board, T = BOX.wallT, R = board.ball.r, grp = new THREE.Group(); grp.visible = false; grp.name = 'cut'; scene.add(grp); let last = 0; const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  // the box body's wood: pale birch like the rim, with a drawn grain (the walls' own picture is cut for thin strips and came out near black here)
  const grain = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e2c79a'; g.fillRect(0, 0, 256, 256); let sd2 = 5; const rn = () => (sd2 = (sd2 * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) { const y = rn() * 256, l = 40 + rn() * 216, x = rn() * 256, a = .04 + .1 * rn(); g.strokeStyle = rn() < .5 ? `rgba(120,84,44,${a})` : `rgba(255,240,210,${a})`; g.lineWidth = .6 + 1.6 * rn(); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * .3, y + (rn() - .5) * 3, x + l * .7, y + (rn() - .5) * 3, x + l, y + (rn() - .5) * 2); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t; })();
  const matA = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, map: grain, emissive: 0x2a1f12 }), matB = new THREE.MeshStandardMaterial({ color: 0xe9dcc6, roughness: 0.75, map: grain, emissive: 0x2a1f12 });
  const box = (x0, x1, y0, y1, z0, z1, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.castShadow = g.receiveShadow = true; grp.add(g); return g; };
  // the skirt: the outer walls reach down to the box bottom; the base plate; the table close under it
  box(-W / 2 - T, -W / 2, -BD, 0, -H / 2 - T, H / 2 + T, matB); box(W / 2, W / 2 + T, -BD, 0, -H / 2 - T, H / 2 + T, matB);
  box(-W / 2, W / 2, -BD, 0, -H / 2 - T, -H / 2, matA); box(-W / 2, W / 2, -BD, 0, H / 2, H / 2 + T, matA);
  box(-W / 2 - T, W / 2 + T, -BD - 4, -BD, -H / 2 - T, H / 2 + T, matA);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x8c7457, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.y = -BD - 4.01; m.receiveShadow = true; grp.add(m); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), new THREE.MeshBasicMaterial({ color: 0xcbb596 })); m.position.set(0, 1400, -H / 2 - 700); grp.add(m); } /* the room's wall behind the table, so the wide shot does not end in black */
  // front exit hole and tray
  const EX = new THREE.Vector3(W / 2 - 14, -BD + R + 1, H / 2 + T);
  { const d = new THREE.Mesh(new THREE.CircleGeometry(R + 1.6, 40), new THREE.MeshBasicMaterial({ color: 0x0b0603 })); d.position.copy(EX).add(new THREE.Vector3(0, 0, 0.05)); grp.add(d);
    const rim = new THREE.Mesh(new THREE.RingGeometry(R + 1.6, R + 2.4, 40), new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.7 })); rim.position.copy(d.position).add(new THREE.Vector3(0, 0, 0.02)); grp.add(rim);
    const tz0 = H / 2 + T, tz1 = tz0 + 30, tx = EX.x, y0 = -BD - 4, hw = Math.max(15, R + 6);
    box(tx - hw, tx + hw, y0, y0 + 2, tz0, tz1, matA); box(tx - hw, tx - hw + 2, y0, y0 + 7, tz0, tz1, matB); box(tx + hw - 2, tx + hw, y0, y0 + 7, tz0, tz1, matB); box(tx - hw, tx + hw, y0, y0 + 7, tz1 - 2, tz1, matA); }
  const lamp = new THREE.PointLight(0xf2ffe6, 0, 400, 1); scene.add(lamp); /* always in the scene at 0 when not in use: a light coming and going makes every material recompile (Mac on 2153: a 133 ms frame at the first fall) */ /* the abyss: the light from the mouth above, the only thing the falling bronze still mirrors */
  // it is the daylight that falls in at the mouth, so it has the hour's colour and strength (robert Jan 1: 'the close up of the hole are not illuminated right and the thickness of plywood is too bright': it was one fixed white lamp at any hour)
  const mouth = () => { const S = scene.userData.stage && scene.userData.stage.sun, K = scene.userData.light && scene.userData.light.U.uSky.value; if (!S || !K) return 14; const r = S.color.r * S.intensity * .35 + K.x, g = S.color.g * S.intensity * .35 + K.y, b = S.color.b * S.intensity * .35 + K.z, m = Math.max(r, g, b, 1e-3); lamp.color.setRGB(r / m, g / m, b / m); return 9 * m; };
  let c = null, falls = 0, sd = 97 + Math.round((board.start.x + 50) * 31 + (board.start.z + 80) * 17); const dice = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const eye = { k: 1, pos: [0, 0, 0], look: [0, 0, 0], fov: 34 }, from = new THREE.Vector3(), to = new THREE.Vector3(), qx = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0);
  const cam = (px, py, pz, lx, ly, lz) => { eye.pos[0] = px; eye.pos[1] = py; eye.pos[2] = pz; eye.look[0] = lx; eye.look[1] = ly; eye.look[2] = lz; };
  const O = {
    get active() { return !!c; },
    // hole: the hole it fell down. shot (optional): 0, 1 or 2. Returns how long the scene runs, seconds.
    start(hole, ball, shot) { last = now(); falls++; const h = hole || board.holes[0];
      c = { t: 0, ph: 'A', h, y: EX.y, z: EX.z - 2, vz: 0, vy: 0, out: false, fy: ball.p.y, /* from where it is: no jump back up to the rim */ fvy: -25, kn: false, dur: 5, ball };
      c.shot = shot !== undefined ? shot : board.abyss ? 3 : falls > 1 ? 0 : Math.floor(dice() * 3);
      if (c.shot === 3) { c.lk = Math.min(1, Math.pow(h.r / 6.3, 2)); /* the same light on the wood whatever the hole's width (robert Dec 31, run 2: 'holes thickness look burned': at a 2 mm hole the lamp stood ten times closer to the plywood and burned it white) */ lamp.position.set(h.x, -board.floorT - h.r, h.z); c.lamp = mouth() * c.lk; lamp.intensity = c.lamp; c.ph = 'D'; c.dur = 2.1; c.fvy = -30; /* slow at first, so the ball is seen going */ c.say = ['chute', 0.35]; c.s = Math.max(0.25, Math.min(1.6, h.r / 6.3)); cam(h.x + 3 * c.s, 46 * c.s, h.z + 9 * c.s, h.x, -14 * c.s, h.z); grp.visible = false; return c.dur; } /* level field fall: 'abyss' (Backrooms, robert Dec 30: 'let the ball fall in an abyss and get swallowed by darkness') */
      cam(h.x + 3, 46, h.z + 9, h.x, -14, h.z); from.set(eye.pos[0], eye.pos[1], eye.pos[2]);
      if (c.shot === 0) c.dur = falls > 1 && shot === undefined ? 1.0 : 2.3;
      else { c.ph = 'B'; c.tb = 0; c.say = ['chute', 0.5]; if (c.shot === 1) { cam(EX.x + 70, EX.y + 70, EX.z + 260, EX.x - 22, EX.y + 10, EX.z); c.dur = 4; } else { c.ph = 'C'; c.tc = 0; cam(EX.x + 30, EX.y + 22, EX.z + 120, EX.x, EX.y - 1, EX.z + 10); c.dur = 3.4; } from.set(eye.pos[0], eye.pos[1], eye.pos[2]); }
      grp.visible = c.shot !== 0; return c.dur; },
    // One frame of the scene: moves the ball, returns { eye, sounds: [[name, strength], ...] } or null when it is over.
    step(dt) { last = now(); if (!c) return null; dt = Math.min(dt, 0.05); c.t += dt; const b = c.ball, snd = []; if (c.say) { snd.push(c.say); c.say = null; }
      if (c.ph === 'D') { const h = c.h, D = 1250; /* shot 3, the abyss: the eye follows the ball down into the hole, looking straight down; the ball falls on and on and the dark takes it */
        c.fvy -= G * 0.06 * dt; c.fy = Math.max(-D, c.fy + c.fvy * dt); const f = Math.pow(0.01, dt); b.p.x = h.x + (b.p.x - h.x) * f; b.p.y = c.fy; b.p.z = h.z + (b.p.z - h.z) * f; b.v.x = b.v.y = b.v.z = 0;
        const k = Math.min(1, c.t / 1.3), e = k * k * (3 - 2 * k), S = c.s, ey = (46 - 52 * e) * S; /* from above the board to a little inside the hole's mouth. Every length of the path is in hole sizes (robert Dec 31 on run 2: 'the camera of loosing goes through the floors, fix that for all levels': the path was drawn for a 6.3 mm hole, and at a 2 mm hole the eye came down 3 mm beside the centre, through the plywood) */
        cam(h.x + 3 * S * (1 - e), ey, h.z + (9 - 8.1 * e) * S /* ends 0.9 of 6.3 off the centre: well inside the mouth */, h.x, Math.min(ey - 30 * S, c.fy - 20 * S), h.z); /* never quite straight down: the eye keeps its up */
        lamp.intensity = c.lamp * Math.max(0, 1 - c.t / c.dur);
        if (c.t > c.dur) { O.stop(); return null; } return { eye, sounds: snd }; }
      if (c.ph === 'A') { const h = c.h; c.fvy -= G * 0.012 * dt; /* slowed: a long last look */ c.fy = Math.max(-40, c.fy + c.fvy * dt); const f = Math.pow(0.02, dt); b.p.x = h.x + (b.p.x - h.x) * f; b.p.y = c.fy; b.p.z = h.z + (b.p.z - h.z) * f; b.v.x = b.v.y = b.v.z = 0;
        const k = Math.min(1, c.t / 1.1); cam(h.x + 3, 46 - 14 * k * k, h.z + 9 - 3 * k, h.x, -14 - 6 * k, h.z);
        if (c.t > c.dur) { O.stop(); return null; } return { eye, sounds: snd }; }
      const tb = c.t - c.tb;
      if (tb > 0.35 && !c.out) { c.out = true; c.vz = 95; }
      if (c.out) { c.z += c.vz * dt; c.vz *= Math.pow(0.55, dt);
        const floorY = -BD - 2 + R, tz1 = H / 2 + T + 28 - R;
        if (c.z > EX.z + 2) { c.vy -= G * 0.6 * dt; c.y += c.vy * dt; if (c.y < floorY) { const vy = c.vy; c.y = floorY; if (vy < -160) { snd.push(['tray', Math.min(1, -vy / 400)]); c.vy = -vy * 0.3; if (!c.landed) { c.landed = true; c.tl = c.t; } } else c.vy = 0; } } // at rest: no bounce and no sound
        if (c.z > tz1) { c.z = tz1; if (c.vz > 20) snd.push(['tray', Math.min(1, c.vz / 200)]); c.vz = -c.vz * 0.3; c.hit = true; }
        if (c.hit) { c.vz *= Math.pow(0.04, dt); const tz0 = EX.z + R + 1; if (c.z < tz0) { c.z = tz0; c.vz = Math.abs(c.vz) * 0.2; } } // the tray keeps it
        if (c.ph === 'C' && !c.kn && c.t - c.tc > 0.9) { c.kn = true; snd.push(['knock', 0.12]); c.vz += 6; } /* someone inside knocks once: the ball twitches */
        if (b.q) { qx.setFromAxisAngle(ax, c.vz * dt / R); qb.set(b.q[0], b.q[1], b.q[2], b.q[3]).premultiply(qx); b.q = [qb.x, qb.y, qb.z, qb.w]; } /* it turns as it rolls out */ }
      b.p.x = EX.x; b.p.y = c.out ? c.y : -BD - 400; b.p.z = c.z; b.v.x = b.v.y = b.v.z = 0; if (c.out) b.hole = null; /* out of the box it is in daylight again: the picture stops treating it as a ball down a hole */
      if (c.ph === 'B') { to.set(EX.x, EX.y + 8, EX.z + 40); const k = 0.12 * Math.min(1, tb / 1.6); eye.pos[0] = from.x + (to.x - from.x) * k; eye.pos[1] = from.y + (to.y - from.y) * k; eye.pos[2] = from.z + (to.z - from.z) * k; }
      if (c.t > c.dur) { O.stop(); return null; } return { eye, sounds: snd }; },
    stop() { c = null; grp.visible = false; lamp.intensity = 0; },
    // The box's underside must never be left showing (robert on live game 2035: holes 'sliced' by straight edges while playing, and a grey polygon in the
    // finish hole under the result screen: the scene had been started and then no longer stepped, so its base, chute and tray lay visible under the holes).
    // The board's own sync calls this every frame: a board being played, or a scene nobody has stepped for a quarter second, puts it away.
    idle(playing) { if ((c || grp.visible) && (playing || now() - last > 250)) O.stop(); },
    clear() { scene.remove(lamp); scene.remove(grp); grp.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); if (grain) grain.dispose(); },
  };
  return O;
}
