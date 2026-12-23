import { GRASS } from '../art/palette.js';
import { bed, land } from './land.js';
import { clouds } from './parts.js';
import { domino, dominoes } from './toys.js';

const DENSITY = 60; // heavy, so that each one has enough of a swing for the next
const FIRST = 7;
const NEAR = 28;
const FAR = 36.5;
const FLOOR = -5;
const SMALL = dominoes(FIRST, 7, { way: 1, density: DENSITY });
const HOLE = 4; // metres between the two rows, where one is missing
const BIG = dominoes(SMALL.at(-1).x + HOLE, 5, { first: 3.1, way: 1, from: 8, density: 40, thick: 0.14 });
const LAST = { x: NEAR - 1.35, h: 10.4 };

/** Two rows of dominoes, each a bit taller than the one before. One is missing in the middle, and the last one is a bridge. */
export const dominoEffect = {
  id: 'domino-effect',
  name: 'Domino Effect',
  hint: ['One nudge should bring down the whole row. But look, there is one missing in the middle.', 'Draw a tall box where the missing one was. Then push the red ball into the smallest domino.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: 0 },
  ink: { black: 45 },
  par: 14,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 15 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [NEAR - 0.3, 0], [NEAR - 0.3, 0.4], [NEAR, 0.4], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 11, 0]], { sky: 24, bottom: -12 }) },
  ],
  blocks: [...SMALL, ...BIG, domino(LAST.x, LAST.h, 13, 0.11, 25)],
  balls: [{ x: 4.6, y: 0.7, r: 0.7, kind: 'rubber' }],
  thorns: [bed(NEAR, FAR, FLOOR), bed(SMALL.at(-1).x + 0.5, BIG[0].x - 0.4, 0, 0.7)],
  clouds: clouds([4, 8, 1.3], [15, 11, 1.4], [33, 11.5, 1.1], [43, 8, 1.2]),
};
