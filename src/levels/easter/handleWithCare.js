import { bed } from '../land.js';
import { clouds } from '../parts.js';
import { SPRING, egg, meadow } from './garden.js';

const START = { y: 6.4, right: 10 };
const STEP = { y: 3.6, right: 20 };
const GAP = { right: 25.5, y: 3, floor: -2.4 };
const LOW = { left: 33 };
const NEST = { x: 41, w: 3, deep: 0.8 };

/** One raw egg has to get down a hill of high steps. A fall of more than a metre is too much for it. */
export const handleWithCare = {
  id: 'handle-with-care',
  name: 'Handle With Care',
  hint: ['This egg is raw, and it breaks if it falls from higher than your belt. The basket is at the bottom of the hill.', 'Draw ramps down from the edges and a bridge over the thorns, and roll the egg over them. If it breaks, a fresh one is waiting in the nest.'],
  spawn: { x: 2, y: START.y + 0.85 },
  exit: { x: 46.5, y: 0 },
  ink: { black: 70 },
  par: 26,
  brushes: ['pen', 'marker'],
  time: 100,
  bounds: { left: -2, right: 51, bottom: -3.6, top: 14 },
  theme: SPRING,
  solids: [
    meadow([
      [-1, START.y], [START.right, START.y], [START.right, STEP.y], [STEP.right, STEP.y], [STEP.right, GAP.floor], [GAP.right, GAP.floor], [GAP.right, GAP.y], [LOW.left, GAP.y], [LOW.left, 0],
      [NEST.x - NEST.w / 2 - 0.4, 0], [NEST.x - NEST.w / 2 - 0.4, -NEST.deep], [NEST.x + NEST.w / 2 + 0.4, -NEST.deep], [NEST.x + NEST.w / 2 + 0.4, 0], [50, 0],
    ], { sky: 24 }),
  ],
  apples: [egg(6, START.y, { fragile: true, color: 0xff8fc0 })],
  basket: { x: NEST.x, y: -NEST.deep, w: NEST.w, h: NEST.deep },
  thorns: [bed(STEP.right, GAP.right, GAP.floor, 0.9)],
  clouds: clouds([8, 11.6, 1.2], [23, 9.6, 1.1], [37, 8, 1.4]),
};
