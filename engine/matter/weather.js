// One weather system. A weather is one recipe; any board can take any weather.
// Step 1 holds the light part of each recipe (sky picture, sun, sky light). Ground cover, particles, the ball's look
// and physics join the same recipe in later steps, so a level only ever names a weather.
//   (the sky picture is assets/sky-<name>.jpg, see view/assets.js)      sun      colour of direct light (linear)
//   sunPower strength of direct light                                    skyCol   colour of the sky's own light
//   skyPower strength of sky light                                       soft     shadow softness (clear = crisp, overcast = wide)
//   expo     how bright the eye has adapted (1 = clear morning)             el       how high the sun stands, degrees
//   skyGain  how bright the sky shows in the ball's mirror
// The numbers are the frozen game's own (read from its running levels 1, 9, 16, 15-21, 17-18, 22), so a board looks as it did there.
//   gaps     broken cloud: the sun reaches the board in drifting patches (size mm, shade 0..1 between them, drift mm a second)
//   greyWood how far long rain has greyed the walls and rim (0..1)
//   haze, cloud: the computed sky's settings (matter/sky.js): turbidity of the air (2 crisp .. 9 dusty) and cloud cover (0..1).
//   With ?sky=model the sun, the sky's light, the sky picture, shadow softness and the eye's adaptation all come from that
//   one model and the hand-set numbers on the same line are not read (switch to become the only way once robert has compared; added Dec 28).
export const WEATHER = {
  dawn: { haze: 3, cloud: 0, sun: [1.0, 0.87, 0.728], sunPower: 2.7, skyCol: [1.0, 0.944, 0.945], skyPower: 0.85, el: 22, soft: 5, expo: 1, skyGain: 1.3 },
  noon: { haze: 2.5, cloud: 0, sun: [0.964, 0.972, 1.0], sunPower: 1.85, skyCol: [0.487, 0.698, 1.0], skyPower: 0.53, el: 57.5, soft: 4, expo: 1, skyGain: 1.25 },
  dusk: { haze: 4, cloud: 0.1, sun: [1.0, 0.656, 0.448], sunPower: 2.39, skyCol: [0.9, 0.639, 0.709], skyPower: 0.707, el: 22, soft: 5, expo: 1, skyGain: 1.3 },
  rain: { haze: 4, cloud: 0.9, sun: [0.85, 0.901, 1.0], sunPower: 0.93, skyCol: [0.792, 0.894, 1.0], skyPower: 1.15, el: 45, soft: 14, expo: 1, skyGain: 1.1, rain: 1.2 }, /* rain: mm a minute falling on the board */
  clearing: { pic: 'rain', haze: 4, cloud: 0.5, sun: [1.0, 0.8, 0.6], sunPower: 2.0, skyCol: [0.82, 0.86, 1.0], skyPower: 1.05, el: 24, soft: 7, expo: 1, skyGain: 1.7, rain: 1.2, gaps: { size: 70, shade: 0.75, drift: 5 }, greyWood: 0.7 }, /* TRIAL Dec 28 (mud looked sad under flat cloud; robert OK'd a try): the rain easing, a break in the cloud, low warm sun on wet ground. pic: which sky photo it mirrors */
  snow: { haze: 3, cloud: 0.6, sun: [0.999, 1.0, 0.998], sunPower: 1.57, skyCol: [0.863, 0.903, 1.0], skyPower: 1.13, el: 46, soft: 11, expo: 1, skyGain: 1.15 },
  sand: { haze: 4.5, cloud: 0, sun: [1.0, 0.959, 0.892], sunPower: 2.13, skyCol: [1.0, 0.9, 0.694], skyPower: 0.83, el: 36, soft: 7, expo: 1, skyGain: 1.2 },
};
// The afternoon between noon and dusk, in two steps (run 2's studio review, Dec 30: the light should move gradually). Each is noon and dusk
// mixed number by number; the sun stays above 30 degrees so tall walls on a small-ball board do not black out the lanes.
{ const mixW = (a, b, t, extra) => { const o = {}; for (const k of Object.keys(a)) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => x + (b[k][i] - x) * t) : typeof a[k] === 'number' && typeof b[k] === 'number' ? a[k] + (b[k] - a[k]) * t : a[k]; return Object.assign(o, extra); };
  WEATHER.afternoon = mixW(WEATHER.noon, WEATHER.dusk, 0.35, { pic: 'noon', el: 44 }); WEATHER.golden = mixW(WEATHER.noon, WEATHER.dusk, 0.7, { pic: 'dusk', el: 32 });
  // the storm arc for a rain run: drizzle, rain, storm, clearing. In all of them the board starts dry and the rain arrives a few seconds in.
  WEATHER.drizzle = { ...WEATHER.rain, pic: 'rain', cloud: 0.7, sunPower: 1.25, soft: 11, rain: 0.5 };
  WEATHER.fluoro = { ...WEATHER.snow, pic: 'snow', haze: 2, cloud: 0.8, sun: [1.0, 0.93, 0.6], sunPower: 1.2, skyCol: [0.98, 0.9, 0.58], skyPower: 1.0, el: 82, soft: 16, expo: 0.92, skyGain: 0.8, flicker: 1 }; /* robert Dec 31: 'the rooms don't look like backroom at all with the sun': no sun now, yellowed panel light from almost straight overhead, wide soft shadows; the old one stood at 62 degrees */ /* Backrooms (designers' last run, Dec 30): flat fluorescent light from overhead, a faint green cast, a tube that now and then flickers. Calm, never horror. The light is high, not straight overhead, so a ball in the air throws its shadow a little aside and its height reads */
  WEATHER.storm = { ...WEATHER.rain, pic: 'rain', cloud: 1, sunPower: 0.55, skyPower: 0.95, soft: 16, rain: 2.2, lightning: 1 }; /* dark, heavy rain, softest shadows; lightning at random (robert Dec 30: 'randomized lightning events') */
  WEATHER.sunset = mixW(WEATHER.noon, WEATHER.dusk, 1.3, { pic: 'dusk', el: 11, sun: [1.0, 0.52, 0.3], cloud: 0.13 }); /* the deepest sunset, to try (robert Dec 30: 'can they try the max sun set too'): the sun a hand above the horizon, red-orange, very long shadows */ }
export const GROUND_LIGHT = [0.539, 0.296, 0.133]; /* the colour of the light that comes up from the room below (the frozen game's) */
