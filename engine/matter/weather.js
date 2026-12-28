// One weather system. A weather is one recipe; any board can take any weather.
// Step 1 holds the light part of each recipe (sky picture, sun, sky light). Ground cover, particles, the ball's look
// and physics join the same recipe in later steps, so a level only ever names a weather.
//   (the sky picture is assets/sky-<name>.jpg, see view/assets.js)      sun      colour of direct light (linear)
//   sunPower strength of direct light                                    skyCol   colour of the sky's own light
//   skyPower strength of sky light                                       soft     shadow softness (clear = crisp, overcast = wide)
//   expo     how bright the eye has adapted (1 = clear morning)
export const WEATHER = {
  dawn: { sun: [1.0, 0.87, 0.728], sunPower: 3.0, skyCol: [0.94, 0.91, 0.93], skyPower: 0.85, soft: 10, expo: 1 },
  noon: { sun: [0.964, 0.972, 1.0], sunPower: 3.4, skyCol: [0.74, 0.84, 1.0], skyPower: 1.0, soft: 8, expo: 0.95 },
  dusk: { sun: [1.0, 0.42, 0.14], sunPower: 3.4, skyCol: [1.0, 0.62, 0.66], skyPower: 0.9, soft: 12, expo: 1 },
  rain: { sun: [0.85, 0.901, 1.0], sunPower: 0.35, skyCol: [0.78, 0.87, 1.0], skyPower: 1.9, soft: 30, expo: 0.72, rain: 1.2 }, /* rain: mm a minute falling on the board */
  snow: { sun: [0.999, 1.0, 0.998], sunPower: 0.9, skyCol: [0.9, 0.95, 1.0], skyPower: 2.3, soft: 24, expo: 1.08 },
  sand: { sun: [1.0, 0.86, 0.6], sunPower: 1.7, skyCol: [1.0, 0.86, 0.56], skyPower: 2.0, soft: 26, expo: 0.98 }, // sun through blown dust: weak, yellow, wide shadows
};
