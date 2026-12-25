import { clouds } from '../shapes.js';
import { coast, mortar, plank, reef } from './shore.js';

const SEA = -1.6;
const BED = -5;
const NEST = { left: 74.4, right: 80.8, y: 14.5 };
const STEP = { w: 1.8, h: 2.4 };

/** Something to climb on for a jump into the cannon. */
const step = (x) => plank(x, STEP.h - 0.5, x + STEP.w, STEP.h);

/** Islands that are too far apart for anything but a cannon. The player is the ball. */
export const humanCannonball = {
  id: 'human-cannonball',
  name: 'Human Cannonball',
  hint: ['The next island is much too far to jump. But look, a cannon, and it is just your size.', 'Lead a long line from the fire to the fuse, climb on the step and jump into the cannon before it goes off. The last one shoots back, to the key.'],
  spawn: { x: 1, y: 0.85 },
  exit: { x: 109, y: 0 },
  ink: { black: 60 },
  par: 20,
  brushes: ['fineTip'],
  time: 110,
  theme: { name: 'ocean', sun: { x: 50, y: 17.6 }, palms: [{ x: 13.6, y: 0, h: 4.6 }, { x: 41.8, y: 0, h: 4.8 }, { x: 53.6, y: 0, h: 5.2 }, { x: 87, y: 0, h: 5, lean: -0.8 }, { x: 111.4, y: 0, h: 5.2, lean: -0.8 }], boats: [{ x: 21, y: 0, w: 5 }, { x: 80, y: 0, w: 4 }], gulls: 6 },
  bounds: { left: -2, right: 114, bottom: -6, top: 21 },
  water: [{ x: 14, y: SEA, w: 72 }],
  bookmarks: [{ x: 30.6, y: 0 }, { x: 59.4, y: 0 }, { x: 101.6, y: 0 }],
  fires: [3.6, 32.6, 61.6, 96.6].map((x) => ({ x, y: 0, w: 1 })),
  cannons: [mortar(9.4, 0, 0.9, 20), mortar(38.4, 0, 0.95, 20), mortar(67.4, 0, 0.8, 26), mortar(90.4, 0, Math.PI - 1.25, 25)],
  solids: [
    coast([[-1, 0], [15, 0], [15, BED], [27, BED], [27, 0], [43, 0], [43, BED], [52, BED], [52, 0], [76, 0], [76, BED], [85, BED], [85, 0], [113, 0]], 30),
    step(5.1), step(34.1), step(63.1), step(92.9),
    plank(71.4, 0, 72.8, 1.2),
    reef(NEST.left, NEST.y - 0.7, NEST.right, NEST.y),
  ],
  keys: [{ x: 76, y: NEST.y + 1.1, lock: 'red' }],
  gates: [{ x: 105, y: 0, h: 5, lock: 'red' }],
  clouds: clouds([[6, 12, 1.2], [22, 14, 1.4], [32, 17, 1.2], [60, 16, 1.4], [78, 13, 1.3], [92, 16, 1.2], [106, 12, 1.2]]),
};
