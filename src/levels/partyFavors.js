import { CLOUD, GRASS } from '../art/palette.js';
import { bed, land } from './land.js';

const NEAR = 8;
const FAR = 24.4;
const FLOOR = -7;
const STUMP = -4.5;
const STUMPS = [13, 18.6]; // their left sides
const WIDE = 1.6;

/** Coffee on the far edge takes away whatever is tied there. Balloons on ropes, tied to the stumps, are stepping stones. */
export const partyFavors = {
  id: 'party-favors',
  name: 'Party Favors',
  hint: ['Balloons don’t have to fly away. Tied to something, they stay, and you can stand on a big one.', 'Sketch with the pencil: a big circle over each stump, and a fine line from the stump up to it. Then ink it all and fill it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: 0 },
  ink: { black: 60, helium: 48 },
  par: 42,
  brushes: ['fineTip', 'pen'],
  time: 120,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 14 },
  solids: [
    {
      color: GRASS,
      points: land([
        [-1, 0], [NEAR, 0], [NEAR, FLOOR], ...STUMPS.flatMap((x) => [[x, FLOOR], [x, STUMP], [x + WIDE, STUMP], [x + WIDE, FLOOR]]),
        [FAR, FLOOR], [FAR, 0], [FAR + 11, 0],
      ], { sky: 22, bottom: -14 }),
    },
  ],
  stains: [{ x: FAR - 1, y: FLOOR, w: 5, h: 9 }],
  thorns: [bed(NEAR, STUMPS[0], FLOOR), bed(STUMPS[0] + WIDE, STUMPS[1], FLOOR), bed(STUMPS[1] + WIDE, FAR, FLOOR)],
  clouds: [{ x: 3, y: 7.5, scale: 1.2 }, { x: 13, y: 9, scale: 1.3 }, { x: 22, y: 8, scale: 1.1 }, { x: 31, y: 8.6, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
