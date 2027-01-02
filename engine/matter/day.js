// The day as one clock. T runs 0 morning, 1 noon, 2 golden hour, 3 sunset, 4 dusk, 5 night, and everything the light does follows it:
// where the sun stands (height AND bearing, so the shadows turn and stretch), its colour and strength, the sky's own light, and which two
// of the six sky pictures the metal mirrors (view/daySky.js). robert Jan 1: 'if the sun is setting, its direction should change like in
// real life, so does the shadows ... the angle change but rotation as well'.
// After sunset the sun is gone and a low blue moon stands on the other side: the one light fades out, moves over, and fades in again.
//   az bearing round the board (50 = upper left), el height, soft shadow edge, gain how bright the sky shows in metal, disc the drawn sun or moon
import { WEATHER as W } from './weather.js';
const key = (w, o) => ({ sun: w.sun, sunPower: w.sunPower, skyCol: w.skyCol, skyPower: w.skyPower, el: w.el, soft: w.soft, gain: w.skyGain, disc: 1, ...o });
export const KEYS = [
  key(W.dawn, { az: 62, el: 24 }), key(W.noon, { az: 12 }), key(W.golden, { az: -38 }),
  key(W.sunset, { az: -72, el: 13, sunPower: 2.1, skyPower: 0.78, soft: 6, gain: 3 }),
  { az: -92, el: 7, sun: [1, 0.4, 0.2], sunPower: 0, skyCol: [0.46, 0.55, 0.86], skyPower: 0.85, soft: 9, gain: 3.2, disc: 0 },
  { az: 48, el: 40, sun: [0.55, 0.7, 1], sunPower: 0.42, skyCol: [0.36, 0.5, 0.95], skyPower: 0.5, soft: 11, gain: 4.5, disc: 0.5 },
];
export const NIGHT = KEYS.length - 1, MOON = 4; // from MOON on, the one light is the moon's: it stands where the last key says
const mix = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t);
export function day(T) {
  T = Math.max(0, Math.min(NIGHT, T)); const i = Math.min(NIGHT - 1, Math.floor(T)), t = T - i, a = KEYS[i], b = KEYS[i + 1], o = { T, i, t };
  for (const k of Object.keys(a)) o[k] = mix(a[k], b[k], t);
  o.glow = T >= MOON ? a.az : o.az; /* the pictures' glow stays where the sun went down */
  if (T >= MOON) { o.az = b.az; o.el = b.el; o.sun = b.sun; }
  return o;
}
