// One weather system. A weather is one recipe; any board can take any weather.
// Step 1 holds the light part of each recipe (sky picture, sun, sky light). Ground cover, particles, the ball's look
// and physics join the same recipe in later steps, so a level only ever names a weather.
//   (the sky picture is assets/sky-<name>.jpg, see view/assets.js)      sun      colour of direct light (linear)
//   sunPower strength of direct light                                    skyCol   colour of the sky's own light
//   skyPower strength of sky light                                       soft     shadow softness (clear = crisp, overcast = wide)
export const WEATHER = {
  dawn: { sun: [1.0, 0.87, 0.728], sunPower: 3.0, skyCol: [0.532, 0.502, 0.503], skyPower: 0.85, soft: 10 },
  noon: { sun: [0.964, 0.972, 1.0], sunPower: 3.3, skyCol: [0.274, 0.393, 0.563], skyPower: 0.95, soft: 8 },
  dusk: { sun: [1.0, 0.42, 0.14], sunPower: 3.4, skyCol: [0.249, 0.114, 0.129], skyPower: 1.2, soft: 12 },
  rain: { sun: [0.85, 0.901, 1.0], sunPower: 0.9, skyCol: [0.232, 0.262, 0.293], skyPower: 2.6, soft: 26 },
  snow: { sun: [0.999, 1.0, 0.998], sunPower: 1.3, skyCol: [0.541, 0.566, 0.627], skyPower: 1.7, soft: 22 },
  sand: { sun: [1.0, 0.959, 0.892], sunPower: 3.2, skyCol: [0.47, 0.423, 0.326], skyPower: 1.0, soft: 9 },
};
