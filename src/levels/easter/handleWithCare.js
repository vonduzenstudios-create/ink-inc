import { bed } from '../land.js';
import { clouds } from '../parts.js';
import { egg, meadow, withTrees } from './garden.js';

const START = { y: 5.4, right: 10 };
const STEP = { y: 3, right: 20 };
const GAP = { right: 25.5, y: 2.5, floor: -2.4 };
const LOW = { left: 33 };
const NEST = { x: 42, w: 3, deep: 0.8, y: 0.6 }; // on a mound, which slows the egg down

/** One raw egg has to get down a hill of high steps. A fall of more than 1.8 metres is too much for it. */
export const handleWithCare = {
  id: 'handle-with-care',
  name: 'Handle With Care',
  hint: ['This egg is raw, and it breaks if it falls from higher than you are tall. The basket is at the bottom of the hill.', 'Draw ramps down from the edges and a bridge over the thorns, and roll the egg over them. If it breaks, a fresh one is waiting in the nest.'],
  spawn: { x: 2, y: START.y + 0.85 },
  exit: { x: 47.8, y: 0 },
  ink: { black: 70 },
  par: 26,
  brushes: ['pen', 'marker'],
  time: 100,
  bounds: { left: -2, right: 52, bottom: -3.6, top: 14 },
  theme: withTrees([0.8, START.y, 1.2], [30, GAP.y, 1.4], [50, 0, 1.3]),
  solids: [
    meadow([
      [-1, START.y], [START.right, START.y], [START.right, STEP.y], [STEP.right, STEP.y], [STEP.right, GAP.floor], [GAP.right, GAP.floor], [GAP.right, GAP.y], [LOW.left, GAP.y], [LOW.left, 0],
      [NEST.x - 3.4, 0], [NEST.x - NEST.w / 2 - 0.4, NEST.y], [NEST.x - NEST.w / 2 - 0.4, NEST.y - NEST.deep], [NEST.x + NEST.w / 2 + 0.4, NEST.y - NEST.deep], [NEST.x + NEST.w / 2 + 0.4, NEST.y], [NEST.x + 3.4, 0], [51, 0],
    ], { sky: 24 }),
  ],
  apples: [egg(6, START.y, { fragile: true, crack: 8.5, color: 0xff8fc0 })],
  basket: { x: NEST.x, y: NEST.y - NEST.deep, w: NEST.w, h: NEST.deep },
  thorns: [bed(STEP.right, GAP.right, GAP.floor, 0.9)],
  clouds: clouds([8, 11.6, 1.2], [23, 9.6, 1.1], [37, 8, 1.4]),
};
