import { bed } from '../land.js';
import { clouds } from '../parts.js';
import { meadow, stuck, withTrees } from './garden.js';

const TABLE = { left: 14.5, right: 20, y: 0.86, top: 3 }; // with a crawl space under it
const BRANCH = { left: 24.6, right: 29, y: 7 };
const DITCH = { left: 34, right: 40.8, floor: -2.6 };
const HIGH = { right: 1.4, y: 5.2 }; // over the start

/** The first hunt: six eggs in a garden, and one of them is behind whoever runs ahead. */
export const theEggHunt = {
  id: 'the-egg-hunt',
  name: 'The Egg Hunt',
  hint: ['Six eggs are hidden in this garden, and the door counts them. Did you look everywhere?', 'Look under the stone table, up in the tree, down in the ditch, and over the place where you started. A line makes a good ramp, and a marker line holds you over a longer way.'],
  spawn: { x: 3.4, y: 0.85 },
  exit: { x: 46, y: 0 },
  ink: { black: 110 },
  par: 38,
  brushes: ['pen', 'marker'],
  time: 110,
  bounds: { left: -2, right: 52, bottom: -4, top: 13 },
  theme: withTrees([11.6, 0, 1.4], [31.4, 0, 1.6], [49, 0, 1.2]),
  solids: [
    meadow([[-1, 0], [DITCH.left, 0], [DITCH.left, DITCH.floor], [DITCH.right, DITCH.floor], [DITCH.right, 0], [51, 0]], { sky: 24 }),
    stuck(-1.2, HIGH.y - 0.6, HIGH.right, HIGH.y),
    stuck(TABLE.left, TABLE.y, TABLE.right, TABLE.top),
    stuck(BRANCH.left, BRANCH.y - 0.6, BRANCH.right, BRANCH.y),
  ],
  eggs: [
    { x: 8.5, y: 0.42 },
    { x: 17.2, y: 0.4 },
    { x: 15.4, y: TABLE.top + 0.42 },
    { x: 28, y: BRANCH.y + 0.42 },
    { x: 37.4, y: 0.95 },
    { x: 0, y: HIGH.y + 0.42 },
  ],
  thorns: [bed(DITCH.left, DITCH.right, DITCH.floor, 0.9)],
  clouds: clouds([9, 9.6, 1.2], [21, 10.8, 1], [38, 9.4, 1.4]),
};
