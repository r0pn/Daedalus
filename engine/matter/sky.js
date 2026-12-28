// The sky, computed. One model for every weather: where the sun stands, how hazy the air is and how much cloud there is give
// the colour and brightness of every direction of the sky, the sun's own colour and strength after its path through the
// air, and how soft the shadows are. Everything that is lit reads this one sky, so the sky you see mirrored in the ball,
// the light on the ground and the shade all agree (robert Dec 28: 'a rebuild of the weather environment illumination
// system, it seems still faked with our maps'). No drawing here.
//
// Clear sky: the Preetham, Shirley and Smits daylight model (SIGGRAPH 1999, appendix A.2), the Perez five-number shape with
// their numbers by turbidity. Sun: Rayleigh air and haze thin it along the air mass of its height. Cloud: the CIE overcast
// sky (three times brighter overhead than at the horizon), blended in by the cloud cover.
// Units: 1 = 21 kilolux (as light falling on a surface) or 21 kcd/m2 (as brightness seen), which puts a clear low sun
// near the 2.7 the frozen game used, so materials tuned there keep their exposure.

const UNIT = 21, DEG = Math.PI / 180;
const perez = (A, B, C, D, E, cosT, gam) => (1 + A * Math.exp(B / Math.max(cosT, 0.01))) * (1 + C * Math.exp(D * gam) + E * Math.cos(gam) ** 2);
const zen = (M, T, th) => { const t2 = th * th, t3 = t2 * th; return (M[0] * t3 + M[1] * t2 + M[2] * th + M[3]) * T * T + (M[4] * t3 + M[5] * t2 + M[6] * th + M[7]) * T + (M[8] * t3 + M[9] * t2 + M[10] * th + M[11]); };
const XZ = [0.00166, -0.00375, 0.00209, 0, -0.02903, 0.06377, -0.03202, 0.00394, 0.11693, -0.21196, 0.06052, 0.25886];
const YZ = [0.00275, -0.00610, 0.00317, 0, -0.04214, 0.08970, -0.04153, 0.00516, 0.15346, -0.26756, 0.06670, 0.26688];
const xyY2rgb = (x, y, Y, out) => { const X = x / y * Y, Z = (1 - x - y) / y * Y; out[0] = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z); out[1] = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z); out[2] = Math.max(0, 0.0557 * X - 0.2040 * Y + 1.0570 * Z); return out; };

// opt: el (sun height, degrees), az (degrees, 0 = from the far end of the board), haze (turbidity: 2 crisp, 3 clear, 6 hazy,
// 9 dusty), cloud (0 clear .. 1 overcast), ground ([r,g,b] colour of the ground far around, what the sky's underside shows),
// room ({ open: share of the upper dome that is window, col: wall colour }; left out = the open air)
export function makeSky(opt) {
  const el = Math.max(2, opt.el) * DEG, az = (opt.az || 0) * DEG, T = Math.min(10, Math.max(1.8, opt.haze ?? 3)), cloud = Math.min(1, Math.max(0, opt.cloud || 0)), ground = opt.ground || [0.3, 0.25, 0.2];
  const sunDir = [-Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)], ths = Math.PI / 2 - el;
  // the sun after the air: Rayleigh and haze optical depths at red, green, blue (680, 550, 440 nm), along the air mass
  const m = 1 / (Math.sin(el) + 0.50572 * (el / DEG + 6.07995) ** -1.6364), beta = 0.04608 * T - 0.04586;
  const tau = [0.0401 + beta * 0.68 ** -1.3, 0.0936 + beta * 0.55 ** -1.3, 0.2286 + beta * 0.44 ** -1.3];
  const thin = (1 - cloud) ** 1.6; /* what of the direct sun gets through the cloud */
  const sun = tau.map((t) => 127.5 / UNIT * Math.exp(-t * m) * thin);
  // the clear sky's shape and zenith values
  const cY = [0.1787 * T - 1.4630, -0.3554 * T + 0.4275, -0.0227 * T + 5.3251, 0.1206 * T - 2.5771, -0.0670 * T + 0.3703];
  const cx = [-0.0193 * T - 0.2592, -0.0665 * T + 0.0008, -0.0004 * T + 0.2125, -0.0641 * T - 0.8989, -0.0033 * T + 0.0452];
  const cy = [-0.0167 * T - 0.2608, -0.0950 * T + 0.0092, -0.0079 * T + 0.2102, -0.0441 * T - 1.6537, -0.0109 * T + 0.0529];
  const chi = (4 / 9 - T / 120) * (Math.PI - 2 * ths), Yz = Math.max(0.05, (4.0453 * T - 4.9710) * Math.tan(chi) - 0.2155 * T + 2.4192), xz = zen(XZ, T, ths), yz = zen(YZ, T, ths);
  const nY = perez(...cY, 1, ths), nx = perez(...cx, 1, ths), ny = perez(...cy, 1, ths), kL = 1 / UNIT; /* kcd/m2 -> our brightness unit: brightness summed over the dome (times the cosine) gives the light falling on the ground in the same unit */
  const clear = (dx, dy, dz, out) => { const cosT = Math.max(dy, 0.01), gam = Math.acos(Math.min(1, Math.max(-1, dx * sunDir[0] + dy * sunDir[1] + dz * sunDir[2])));
    return xyY2rgb(xz * perez(...cx, cosT, gam) / nx, yz * perez(...cy, cosT, gam) / ny, Yz * perez(...cY, cosT, gam) / nY * kL, out); };
  // light falling on level ground from the clear sky and from the sun
  const tmp = [0, 0, 0], sum = (f) => { const E = [0, 0, 0], NT = 16, NP = 32; for (let i = 0; i < NT; i++) { const th = (i + 0.5) / NT * Math.PI / 2, w = Math.sin(th) * Math.cos(th) * (Math.PI / 2 / NT) * (2 * Math.PI / NP); for (let j = 0; j < NP; j++) { const ph = (j + 0.5) / NP * 2 * Math.PI; f(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph), tmp); E[0] += tmp[0] * w; E[1] += tmp[1] * w; E[2] += tmp[2] * w; } } return E; };
  const Eclear = sum(clear), sunFull = tau.map((t) => 127.5 / UNIT * Math.exp(-t * m) * Math.sin(el));
  // overcast: the cloud passes about a third of all the light that reached it, evenly whitened, brighter overhead
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], Eoc = 0.32 * (lum(Eclear) + lum(sunFull)), Lz = Eoc * 9 / (7 * Math.PI), grey = [0.94, 0.97, 1.03];
  const k = cloud * cloud * (3 - 2 * cloud); /* how much of the dome is cloud */
  const up = (dx, dy, dz, out) => { clear(dx, dy, dz, out); const oc = Lz * (1 + 2 * Math.max(dy, 0)) / 3; for (let i = 0; i < 3; i++) out[i] = out[i] * (1 - k) + oc * grey[i] * k; return out; };
  // The room. The box is a toy on a table indoors: the sun and a part of the sky reach it through a window, and the rest of what
  // surrounds it is the room, lit by that same daylight and throwing it back in the colour of its walls. So shade on the
  // board is filled mostly by warm room light, not by a whole blue dome (robert Dec 28 on the open-sky first pass: 'the light
  // should not be that blue on sun wood', 'the new shadow seems weak'). room.open = 1 is the open air.
  const room = opt.room || { open: 1, col: [0.7, 0.6, 0.48] }, open = Math.min(1, Math.max(0.05, room.open)), wAx = [-Math.cos(0.9) * Math.sin(az), Math.sin(0.9), -Math.cos(0.9) * Math.cos(az)], cosW = 1 - 2 * open; /* the window: a round opening toward the sun, about 50 degrees up, taking this share of the upper dome */
  const win = (dx, dy, dz) => open >= 1 ? 1 : Math.min(1, Math.max(0, (dx * wAx[0] + dy * wAx[1] + dz * wAx[2] - cosW) / 0.12 + 0.5));
  const skyOpen = sum(up), inE = [0, 1, 2].map((i) => (skyOpen[i] + sun[i] * Math.sin(el)) * open), avg = (room.col[0] + room.col[1] + room.col[2]) / 3, wall = [0, 1, 2].map((i) => open >= 1 ? 0 : room.col[i] * inE[i] / open / Math.PI * (room.gain ?? 0.6)); /* the walls' brightness: they are lit by the same sun and sky as the board (the sun's patch on the floor and far wall lights the room), and give back a share of it in their own colour */
  let WBk = [1, 1, 1]; const dome = (dx, dy, dz, out) => { up(dx, dy, dz, out); const w = win(dx, dy, dz); for (let i = 0; i < 3; i++) out[i] = out[i] / WBk[i] * w + wall[i] * (1 - w); return out; };
  const skyE = sum(dome), sunE = sun.map((s) => s * Math.sin(el)), total = [0, 1, 2].map((i) => skyE[i] + sunE[i]);
  // The eye's white balance: it takes most of the day's overall tint for white, so a low sun reads warm white instead of orange.
  { const l = lum(total), ad = opt.adapt ?? 0.8, wb = total.map((v) => (v / l) ** ad); for (let i = 0; i < 3; i++) { sun[i] /= wb[i]; sunE[i] /= wb[i]; skyE[i] /= wb[i]; total[i] /= wb[i]; wall[i] /= wb[i]; } WBk = wb; }
  const under = [0, 1, 2].map((i) => ground[i] * total[i] / Math.PI); /* the ground far around, lit by this same sky */
  const radiance = (dx, dy, dz, out = [0, 0, 0]) => { if (dy >= 0) return dome(dx, dy, dz, out); const h = Math.min(1, -dy * 8); dome(dx, 0, dz, out); for (let i = 0; i < 3; i++) out[i] = out[i] * (1 - h) + under[i] * h; return out; }; /* a soft horizon, then the ground */
  return { sunDir, sun, sunPower: Math.max(...sun), radiance, skyE, sunE, total, lux: lum(total) * UNIT * 1000,
    soft: 4 + 11 * k + 2 * Math.max(0, (T - 3) / 6), /* shadow edge: crisp under a clear sky, wide under cloud or dust */
    expo: (2.05 / Math.max(0.2, lum(total))) ** 0.4, /* the eye adapts to the day, but less than half way: noon still looks brighter than dusk, and a rainy day stays dim (at 0.8 the mud in rain came out pale). 2.05 = the light of the clear morning the materials were tuned under */
    cloud, haze: T, el: el / DEG };
}
