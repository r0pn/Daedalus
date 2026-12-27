// How each material looks. One row per material name, read by the board and the ball views.
// Loose matter (sand, snow, mud) is a flat colour here until step 4 gives it depth.
export const LOOK = {
  birch: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.6, color: 0xffffff, rough: 0.55 },
  maple: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.3, color: 0xfff1dc, rough: 0.4 },
  oak: { map: 'birchCol', bump: 'birchBump', bumpScale: 1.2, color: 0xd9b78c, rough: 0.6 },
  sand: { color: 0xc9a56b, rough: 0.95 }, snow: { color: 0xeef2f8, rough: 0.9 }, mud: { color: 0x5a4330, rough: 0.5 },
  birchWall: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.4, color: 0xf3e3c8, rough: 0.6 },
  bronze: { map: 'bronzeCol', bump: 'bronzeBump', bumpScale: 0.15, roughMap: 'bronzeRough', color: 0xffffff, rough: 0.6, metal: 1 },
};
