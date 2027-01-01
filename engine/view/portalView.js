// The marks that pair portal holes (designers' rule for the Backrooms run: 'portals are readable: matching marks'). Each pair gets one faint
// paint colour: a broken ring round both holes, and at the throwing hole a chevron painted on the wood the way it throws.
import * as THREE from 'three';
const INK = ['rgba(92,118,108,', 'rgba(176,108,52,', 'rgba(112,96,128,', 'rgba(90,110,140,'];
export function makePortalView(group, board) {
  const made = [];
  for (const h of board.holes) { if (h.portal === undefined) continue;
    const ink = INK[h.portal % INK.length], half = h.r + (h.bore ? 11 : 3.5), N = 256, k = N / (2 * half), cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'); g.translate(N / 2, N / 2); g.scale(k, k); g.lineCap = 'round';
    const r = h.r + 1.6, n = 14; g.lineWidth = 0.7; g.strokeStyle = ink + '0.55)';
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + h.portal; g.beginPath(); g.arc(0, 0, r, a, a + 0.6 * 2 * Math.PI / n); g.stroke(); }
    if (h.bore) { const a = Math.atan2(h.bore.uz, h.bore.ux); g.rotate(a); g.lineWidth = 0.9; g.strokeStyle = ink + '0.6)';
      for (let j = 0; j < 2; j++) { const x = h.r + 4.2 + j * 2.6; g.beginPath(); g.moveTo(x - 1.6, -2.2); g.lineTo(x, 0); g.lineTo(x - 1.6, 2.2); g.stroke(); } }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(h.x, 0.03, h.z); m.receiveShadow = true; group.add(m); made.push(m); }
  return { clear() { for (const m of made) { m.material.map.dispose(); m.material.dispose(); } } };
}
