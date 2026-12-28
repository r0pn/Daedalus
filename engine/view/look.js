// How each material looks. One row per material name, read by the board and the ball views.
// Loose matter (sand, snow, mud) lies on the floor as a layer (view/looseView.js): tile = mm one picture covers,
// packed = the tint of a pressed trail.
export const LOOK = {
  birch: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.6, color: 0xffffff, rough: 0.55 },
  maple: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.3, color: 0xfff1dc, rough: 0.4 },
  oak: { map: 'birchCol', bump: 'birchBump', bumpScale: 1.2, color: 0xd9b78c, rough: 0.6 },
  sand: { map: 'sandCol', tile: 42, bumpScale: 0.5, rough: 0.94, packed: [0.86, 0.83, 0.8] },
  snow: { map: 'snowCol', tile: 50, bumpScale: 0.35, rough: 0.88, packed: [0.86, 0.9, 0.95] },
  mud: { map: 'mudCol', tile: 46, bumpScale: 0.5, rough: 0.6, tone: 1.9, packed: [0.7, 0.66, 0.62] }, // tone: his mud picture is very dark; lifted so ruts read under a rain sky
  birchWall: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.4, color: 0xf3e3c8, rough: 0.6 },
  bronze: { map: 'bronzeCol', bump: 'bronzeBump', bumpScale: 0.15, roughMap: 'bronzeRough', color: 0xffffff, rough: 0.6, metal: 1 },
};
