// How each material looks. One row per material name, read by the board and the ball views.
// Loose matter (sand, snow, mud) lies on the floor as a layer (view/looseView.js): tile = mm one picture covers,
// packed = the tint of a pressed trail, calm = how much of the picture and grain the trail loses, packedRough = its sheen.
export const LOOK = {
  birch: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.6, color: 0xffffff, rough: 0.55 },
  maple: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.3, color: 0xfff1dc, rough: 0.4 },
  oak: { map: 'birchCol', bump: 'birchBump', bumpScale: 1.2, color: 0xd9b78c, rough: 0.6 },
  sand: { map: 'sandCol', tile: 42, bumpScale: 0.5, rough: 0.94, packed: [0.8, 0.76, 0.7], calm: 0.6, packedRough: 0.8 },
  snow: { map: 'snowCol', tile: 50, bumpScale: 0.35, rough: 0.88, packed: [0.8, 0.86, 0.95], calm: 0.85, packedRough: 0.45 }, // pressed snow: blue, glazed
  mud: { map: 'mudCol', tile: 46, bumpScale: 0.5, rough: 0.6, tone: 1.9, packed: [0.62, 0.56, 0.5], calm: 1, packedRough: 0.22 }, // tone: his mud picture is very dark; a rut is wet, smooth and darker
  birchWall: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.4, color: 0xf3e3c8, rough: 0.6 },
  bronze: { map: 'bronzeCol', bump: 'bronzeBump', bumpScale: 0.15, roughMap: 'bronzeRough', color: 0xffffff, rough: 0.6, metal: 1 },
};
