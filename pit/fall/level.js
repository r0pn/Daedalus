// The birch board above the pit: the engine's level 1 with the ball and its finish hole three times as big (robert Jan 1: the ball is the
// hero of the intro, and keeps that size all the way down).
import { BOARDS } from '@engine/levels/boards.js';
export const PIT_LEVEL = { ...BOARDS[0], ball: { r: 16.8 }, start: [-6, -46], end: [5, 42, 18.9] };
