// One weather system. A weather is one recipe; any board can take any weather.
// Step 1 holds the light part of each recipe (sky picture, sun, sky light). Ground cover, particles, the ball's look
// and physics join the same recipe in later steps, so a level only ever names a weather.
//   (the sky picture is assets/sky-<name>.jpg, see view/assets.js)      sun      colour of direct light (linear)
//   sunPower strength of direct light                                    skyCol   colour of the sky's own light
//   skyPower strength of sky light                                       soft     shadow softness (clear = crisp, overcast = wide)
//   expo     how bright the eye has adapted (1 = clear morning)             el       how high the sun stands, degrees
//   skyGain  how bright the sky shows in the ball's mirror
// The numbers are the frozen game's own (read from its running levels 1, 9, 16, 15-21, 17-18, 22), so a board looks as it did there.
export const WEATHER = {
  dawn: { sun: [1.0, 0.87, 0.728], sunPower: 2.7, skyCol: [1.0, 0.944, 0.945], skyPower: 0.85, el: 22, soft: 5, expo: 1, skyGain: 1.3 },
  noon: { sun: [0.964, 0.972, 1.0], sunPower: 1.85, skyCol: [0.487, 0.698, 1.0], skyPower: 0.53, el: 57.5, soft: 4, expo: 1, skyGain: 1.25 },
  dusk: { sun: [1.0, 0.656, 0.448], sunPower: 2.39, skyCol: [0.9, 0.639, 0.709], skyPower: 0.707, el: 22, soft: 5, expo: 1, skyGain: 1.3 },
  rain: { sun: [0.85, 0.901, 1.0], sunPower: 0.93, skyCol: [0.792, 0.894, 1.0], skyPower: 1.15, el: 45, soft: 14, expo: 1, skyGain: 1.1, rain: 1.2 }, /* rain: mm a minute falling on the board */
  snow: { sun: [0.999, 1.0, 0.998], sunPower: 1.57, skyCol: [0.863, 0.903, 1.0], skyPower: 1.13, el: 46, soft: 11, expo: 1, skyGain: 1.15 },
  sand: { sun: [1.0, 0.959, 0.892], sunPower: 2.13, skyCol: [1.0, 0.9, 0.694], skyPower: 0.83, el: 36, soft: 7, expo: 1, skyGain: 1.2 },
};
export const GROUND_LIGHT = [0.539, 0.296, 0.133]; /* the colour of the light that comes up from the room below (the frozen game's) */
