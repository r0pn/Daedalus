// Tilt input: the phone's own angle, a finger drag, or the arrow keys. Gives the wanted board tilt in radians.
// A phone lying flat is a level board. Curve (old feel): 1.5 degrees of dead zone, full 5 degrees of board at 35 of phone.
import { TILT_MAX } from '../rules/run.js';
const DEAD = 1.5, CURVE = 1.8, DRAG_PX = 170, DRAG_MAX = 4 * Math.PI / 180; // a finger reaches 4 degrees after 170 px (old feel)
export function makeTilt(onStatus = () => {}) {
  const t = { x: 0, z: 0, src: 'none', full: 35, mode: 'tilt' /* 'drag' = the settings screen turned the phone's angle off */ }, keys = {}; let drag = null;
  const phone = (deg) => { const a = Math.max(0, Math.abs(deg) - DEAD), u = Math.min(1, a / (t.full - DEAD)); return Math.sign(deg) * TILT_MAX * Math.pow(u, CURVE); };
  const onOri = (e) => { if (e.beta == null || t.mode === 'drag') return; if (t.src !== 'phone') { t.src = 'phone'; onStatus('tilt: phone'); } t.x = phone(e.gamma); t.z = phone(e.beta); };
  // must be called from a tap: iPhone asks the player for motion access
  t.ask = async () => {
    const DOE = window.DeviceOrientationEvent; if (!DOE) { onStatus('no tilt on this device: drag to tilt'); return true; }
    try { if (typeof DOE.requestPermission === 'function') { const r = await DOE.requestPermission(); if (r !== 'granted') { onStatus('iPhone refused tilt (' + r + '). Tap here to ask again. If no question appears: close Safari fully, reopen, tap start, Allow. Until then drag to tilt.'); return false; } } } catch (err) { onStatus('tilt blocked (' + (err && err.name || 'error') + '). Tap here to ask again; until then drag to tilt.'); return false; } /* iPhone answers for the player, with no question shown, once the question was refused or dismissed on this site in this Safari session */
    addEventListener('deviceorientation', onOri); return true;
  };
  const curve = (px) => Math.sign(px) * DRAG_MAX * Math.pow(Math.min(1, Math.abs(px) / DRAG_PX), 1.7);
  addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; });
  // A held finger made iPhone show its magnifying glass over the board (robert's recording, Dec 28: a glass bubble near a hole): a touch on the board is ours alone. Buttons keep their taps.
  addEventListener('touchstart', (e) => { if (e.target && e.target.tagName === 'CANVAS') e.preventDefault(); }, { passive: false }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('selectstart', (e) => e.preventDefault());
  addEventListener('pointermove', (e) => { if (!drag || (t.src === 'phone' && t.mode !== 'drag')) return; t.src = 'drag'; t.x = curve(e.clientX - drag.x); t.z = curve(e.clientY - drag.y); });
  addEventListener('pointerup', () => { drag = null; if (t.src === 'drag') { t.x = 0; t.z = 0; } });
  addEventListener('keydown', (e) => { keys[e.key] = 1; }); addEventListener('keyup', (e) => { keys[e.key] = 0; });
  t.read = () => { const k = TILT_MAX; let x = t.x, z = t.z; if (keys.ArrowLeft) x = -k; if (keys.ArrowRight) x = k; if (keys.ArrowUp) z = -k; if (keys.ArrowDown) z = k; return [x, z]; };
  return t;
}
