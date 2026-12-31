// The boards the game ships, by run: the one list the game page, the every-build tests and the release gate all read
// (one-system audit Dec 31: the tests checked the 23 old imported boards, not the runs the game ships).
import { GEN as R1 } from '../levelgen/out/run-1.js';
import { GEN as R2 } from '../levelgen/out/run-2.js';
import { GEN as R3 } from '../levelgen/out/run-ground.js'; /* run 3 until the rain run lands */
import { GEN4 as R4 } from '../levelgen/out/run-4.js';
export const SHIPPED = { 1: R1, 2: R2, 3: R3, 4: R4 };
