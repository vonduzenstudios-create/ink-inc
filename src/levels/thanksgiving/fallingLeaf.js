import { STONE, WOOD } from '../../art/palette.js';
import { box, glued } from '../shapes.js';
import { field, LEAVES, outside } from './look.js';

const W = 24;
const TOP = 78;
const branch = (left, right, y) => ({ color: WOOD, superglue: true, points: box(left, y - 0.9, right, y) });
const prickly = (left, right, y) => ({ points: [{ x: left + 0.2, y }, { x: right - 0.2, y }], height: 0.7 });
/** Branches with burrs on them, [left, right, y]. The leaf has to be steered past them. */
const BRANCHES = [[0, 12.5, 66], [15.5, W, 58], [0, 6, 58], [6.5, W, 48.5], [12, W, 32], [0, 15.5, 14]];

/** All the way down between two big trees on a leaf, which glides to the side that the page is tipped to. */
export const fallingLeaf = {
  id: 'falling-leaf',
  name: 'Falling Leaf',
  hint: ['Step onto the leaf and hold on. Tip the page with Q and E, and it glides to the lower side.', 'Stay away from the burrs on the branches. The red key is on the left in the lower half. Without it, step on the burrs at the bottom to try again.'],
  spawn: { x: 2, y: TOP + 0.85 },
  exit: { x: 1.6, y: 0 },
  ink: {},
  par: 1,
  brushes: [],
  tilt: { max: 22 },
  time: 75,
  bounds: { left: -2, right: W + 2, bottom: -2, top: TOP + 8 },
  solids: [
    field([[0, 0], [W, 0]], TOP + 16),
    branch(0, 6, TOP),
    { ...glued(8.5, 3.2, 9.7, 13.1), color: STONE },
    ...BRANCHES.map(([left, right, y]) => branch(left, right, y)),
    // Halfway down: a place to rest, with another leaf.
    branch(11, 14.5, 39.2),
  ],
  blocks: [{ x: 8.6, y: TOP - 0.17, w: 4, h: 0.34, density: 60, leaf: true, color: LEAVES[0] }, { x: 17, y: 39, w: 4, h: 0.34, density: 60, leaf: true, color: LEAVES[1] }],
  keys: [{ x: 4.6, y: 24, lock: 'red' }],
  gates: [{ x: 9.1, y: 0, h: 3.2, lock: 'red' }],
  // Whoever missed the key gets back up by way of the last ones.
  thorns: [...BRANCHES, [W - 2.6, W, 0]].map(([left, right, y]) => prickly(left, right, y)),
  bookmarks: [{ x: 12.6, y: 39.2 }],
  ...outside(),
};
