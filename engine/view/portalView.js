// The marks that pair portal holes (designers' rule for the Backrooms run: 'portals are readable: matching marks'). Each pair gets one faint
// paint colour: a broken ring round both holes. A pipe's throwing hole has chevrons the way it throws; a turning pair has a curled arrow the way it turns you.
// The needle: while the ball rolls at a pair's hole, a thin painted needle at its twin points the way the ball would leave (the picture only: it reads the
// same heading the rule will use). The lid: a pane over a sealed finish hole, gone when it breaks.
import * as THREE from 'three';
const INK = ['rgba(92,118,108,', 'rgba(176,108,52,', 'rgba(112,96,128,', 'rgba(90,110,140,'];
export function makePortalView(group, board, opt = {}) {
  const made = [], plane = (cv, half, x, z, y = 0.03) => { const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; group.add(m); made.push(m); return m; };
  const sc = board.ball.r / 5.6, lw = (w) => Math.max(0.45, w * (0.6 + 0.4 * sc));
  for (const h of board.holes) { if (h.portal === undefined) continue;
    const ink = INK[h.portal % INK.length], half = h.r + (h.bore ? 11 : 4.6), N = 256, k = N / (2 * half), cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'); g.translate(N / 2, N / 2); g.scale(k, k); g.lineCap = 'round';
    const r = h.r + 1.4, n = 14; g.lineWidth = lw(0.7); g.strokeStyle = ink + '0.62)';
    if (h.turn) { /* a turning pair: the ring is one curled arrow, open for a quarter, its head the way the pair turns the ball as it leaves THIS hole's twin (so both holes of a pair curl the way the trip that starts here turns) */
      const s = Math.sign(h.turn), a0 = -Math.PI / 2 + h.portal, a1 = a0 + s * 1.5 * Math.PI; g.lineWidth = lw(0.9); g.beginPath(); g.arc(0, 0, r + 0.5, a0, a1, s < 0); g.stroke();
      const ex = Math.cos(a1) * (r + 0.5), ez = Math.sin(a1) * (r + 0.5), tx = -Math.sin(a1) * s, tz = Math.cos(a1) * s; g.beginPath(); g.moveTo(ex - tx * 1.9 + tz * 1.3, ez - tz * 1.9 - tx * 1.3); g.lineTo(ex, ez); g.lineTo(ex - tx * 1.9 - tz * 1.3, ez - tz * 1.9 + tx * 1.3); g.stroke(); }
    else for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + h.portal; g.beginPath(); g.arc(0, 0, r, a, a + 0.6 * 2 * Math.PI / n); g.stroke(); }
    if (h.bore) { const a = Math.atan2(h.bore.uz, h.bore.ux); g.rotate(a); g.lineWidth = 0.9; g.strokeStyle = ink + '0.6)';
      for (let j = 0; j < 2; j++) { const x = h.r + 4.2 + j * 2.6; g.beginPath(); g.moveTo(x - 1.6, -2.2); g.lineTo(x, 0); g.lineTo(x - 1.6, 2.2); g.stroke(); } }
    plane(cv, half, h.x, h.z); }
  // the needle: one per pair hole, drawn once pointing along +x, turned and faded each frame
  const needles = []; if (opt.needle !== false) for (const h of board.holes) { if (!h.pair) continue; const L = h.r + 9, N = 256, k = N / (2 * L), cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'); g.translate(N / 2, N / 2); g.scale(k, k); g.lineCap = 'round'; g.strokeStyle = INK[h.portal % INK.length] + '0.95)'; g.lineWidth = lw(0.8);
    g.beginPath(); g.moveTo(h.r + 2.6, 0); g.lineTo(h.r + 7.6, 0); g.stroke(); g.beginPath(); g.moveTo(h.r + 5.6, -1.6); g.lineTo(h.r + 7.8, 0); g.lineTo(h.r + 5.6, 1.6); g.stroke();
    const m = plane(cv, L, h.x, h.z, 0.05); m.material.opacity = 0; m.visible = false; needles.push({ h, m, a: 0 }); }
  // the lid over a sealed finish: a pane of old glass, a little green, taped at four corners
  let lid = null; const E = board.lidded && board.holes.find((h) => h.end);
  if (E) { const half = E.r + 1.6, N = 256, k = N / (2 * half), cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); g.translate(N / 2, N / 2); g.scale(k, k);
    g.fillStyle = 'rgba(196,214,206,0.5)'; g.beginPath(); g.arc(0, 0, E.r + 0.9, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(240,248,244,0.75)'; g.lineWidth = 0.35; g.beginPath(); g.arc(0, 0, E.r + 0.9, 0, 6.283); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-E.r * 0.5, -E.r * 0.1); g.lineTo(-E.r * 0.1, -E.r * 0.5); g.stroke(); g.beginPath(); g.moveTo(-E.r * 0.3, E.r * 0.25); g.lineTo(E.r * 0.25, -E.r * 0.3); g.stroke();
    g.fillStyle = 'rgba(214,196,150,0.85)'; for (let i = 0; i < 4; i++) { g.save(); g.rotate(Math.PI / 4 + i * Math.PI / 2); g.fillRect(E.r + 0.1, -1.1, 1.6, 2.2); g.restore(); }
    lid = plane(cv, half, E.x, E.z, 0.08); lid.material.roughness = 0.15; }
  // the plug: a pair that has just thrown is shut for a moment (rules/portal.js REST): a turned wooden plug stands in each of its holes, flush with the floor
  // (robert Dec 31: no camera aperture, 'its too copy' of Portal: the box's own things only). End grain: a darker heart and a few growth rings.
  const shuts = []; for (const h of board.holes) { if (!h.pair) continue; const half = h.r + 0.4, N = 128, k = N / (2 * half), cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); g.translate(N / 2, N / 2); g.scale(k, k);
    const gr = g.createRadialGradient(0.6, -0.4, 0.2, 0, 0, h.r + 0.2); gr.addColorStop(0, 'rgb(150,112,70)'); gr.addColorStop(0.55, 'rgb(176,136,88)'); gr.addColorStop(1, 'rgb(158,120,76)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, h.r + 0.2, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(96,66,36,0.42)'; g.lineWidth = 0.16; for (let i = 1; i <= 5; i++) { g.beginPath(); g.ellipse(0.5 - i * 0.07, -0.3 + i * 0.05, i * h.r / 5.6, i * h.r / 5.9, 0.3 + h.portal, 0, 6.283); g.stroke(); }
    g.strokeStyle = 'rgba(60,40,22,0.75)'; g.lineWidth = 0.3; g.beginPath(); g.arc(0, 0, h.r + 0.05, 0, 6.283); g.stroke();
    const m = plane(cv, half, h.x, h.z, 0.04); m.visible = false; shuts.push({ h, m }); }
  return {
    sync(run) { for (const s of shuts) s.m.visible = s.h.lid > 0; const b = run.ball, sp = Math.hypot(b.v.x, b.v.z);
      for (const nd of needles) { const tw = nd.h.link, dx = tw.x - b.p.x, dz = tw.z - b.p.z, d = Math.hypot(dx, dz); let want = 0; /* the ball is rolling at this hole's twin: show the way it would leave here */
        if (run.state === 'play' && !b.tube && !b.hole && sp > 18 && d < 34 && d > tw.r * 0.6 && (dx * b.v.x + dz * b.v.z) / (d * sp) > 0.8) { want = Math.min(1, (sp - 18) / 40); nd.a = Math.atan2(b.v.z, b.v.x) + (tw.turn || 0); }
        const o = nd.m.material.opacity + (want - nd.m.material.opacity) * 0.25; nd.m.material.opacity = o; nd.m.visible = o > 0.02; nd.m.rotation.z = -nd.a; }
      if (lid) lid.visible = E.lid > 0; },
    clear() { for (const m of made) { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); } } };
}
