// How each material looks. One row per material name, read by the board and the ball views.
// Loose matter (sand, snow, mud) lies on the floor as a layer (view/looseView.js): tile = mm one picture covers,
// packed = the tint of a pressed trail, calm = how much of the picture and grain the trail loses, packedRough = its sheen.
export const LOOK = {
  birch: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.6, color: 0xffffff, rough: 0.55 },
  /* every floor of the frozen game was the same pale birch sheet (sanded, brushed or wire-brushed); maple and oak are how it rolls, not another colour */
  maple: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.3, color: 0xffffff, rough: 0.5 },
  oak: { map: 'birchCol', bump: 'birchBump', bumpScale: 1.0, color: 0xffffff, rough: 0.58 },
  sand: { map: 'sandCol', tile: 42, bumpScale: 0.5, rough: 0.94, packed: [0.8, 0.76, 0.7], calm: 0.6, packedRough: 0.8 },
  snow: { map: 'snowCol', tile: 50, bumpScale: 0.35, rough: 0.88, packed: [0.8, 0.86, 0.95], calm: 0.85, packedRough: 0.45 }, // pressed snow: blue, glazed
  mud: { map: 'mudCol', tile: 46, bumpScale: 0.5, rough: 0.6, tone: 1.9, packed: [0.62, 0.56, 0.5], calm: 1, packedRough: 0.22 }, // tone: his mud picture is very dark; a rut is wet, smooth and darker
  birchWall: { map: 'birchCol', bump: 'birchBump', bumpScale: 0.4, color: 0xf3e3c8, rough: 0.6 },
  bronze: { bump: 'bronzeBump', bumpScale: 0.05, color: 0xdba354, rough: 0.2, metal: 1 }, /* the frozen game's ball: warm golden cast bronze, a polished mirror of the box and the sky */
};

// how much light each ground throws back up at the walls standing on it, by colour (the frozen game's numbers)
export const FLOOR_BOUNCE = { ice: [.6, .7, .8], birch: [.36, .31, .25], snow: [.82, .86, .92], sand: [.62, .47, .28], mud: [.2, .16, .12] };
// Contact shade and the ball's glow (view/rayLight.js), each 0 = off, 1 = as tuned: meet = shade where a wall meets the floor, another wall or the rim;
// ball = the ball's own contact shade; glow = the bronze light it throws on the floor and walls beside it; tint = colour in the shade, warm shadow edges.
export const GI = { meet: 1, ball: 1, glow: 1, tint: 1 };
