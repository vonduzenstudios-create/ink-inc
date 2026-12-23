<<<<<<< HEAD
import { STONE } from '../art/palette.js';
import { clouds, yard } from './shapes.js';

const NEAR = 14;
const FAR = 24;
const FLOOR = -5;
const TOWER = { left: 12, right: 13.1, lean: 2.4, top: 14 };

/** A leaning tower stands in the way. Cut through near the ground, it falls over like a tree, right across the gap. */
export const timber = {
  id: 'timber',
  name: 'Timber',
  hint: ['That tower leans quite a lot. It would not take much.', 'Erase the purple tower right above the ground. It falls to the right and makes a bridge. Stay on the left!'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: 0 },
  ink: { black: 12, whiteout: 12 },
  par: 7,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 16 },
  solids: [
    yard([[-1, 0], [NEAR, 0], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 11, 0]], 24),
    {
      color: STONE,
      points: [
        { x: TOWER.left, y: 0 },
        { x: TOWER.right, y: 0 },
        { x: TOWER.right + TOWER.lean, y: TOWER.top },
        { x: TOWER.left + TOWER.lean, y: TOWER.top },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: clouds([[5, 9, 1.3], [21, 11, 1.5], [31, 8, 1.1]]),
=======
import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { bed, box, land } from './land.js';

const NEAR = 10;
const FAR = 21;
const FLOOR = -6;
const LOG = { w: 1.1, h: 14 };
const PEG = { x: 21, y: 17.5, size: 1.2 };

/** Coffee keeps every line out of the gap. The tall plank would reach across, if something pulled its top over. */
export const timber = {
  id: 'timber',
  name: 'Timber!',
  hint: ['Coffee washes away anything you draw across. But that tall plank is long enough for a bridge.', 'Draw a rope from the top of the plank over the purple block, and hang something heavy on its end.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 10, y: 0 },
  ink: { black: 120 },
  par: 45,
  brushes: ['fineTip', 'pen'],
  time: 150,
  bounds: { left: -2, right: FAR + 16, bottom: FLOOR - 1, top: 22 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [NEAR - 0.3, 0], [NEAR - 0.3, 0.5], [NEAR, 0.5], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 15, 0]], { sky: 30, bottom: -13 }) },
    { color: STONE, superglue: true, points: box(PEG.x, PEG.y, PEG.size, PEG.size) },
  ],
  blocks: [{ x: NEAR - 0.87, y: LOG.h / 2, w: LOG.w, h: LOG.h, density: 14, color: WOOD }],
  stains: [{ x: NEAR + 1, y: FLOOR, w: FAR - NEAR - 2, h: 18 }],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: [{ x: 3, y: 9, scale: 1.3 }, { x: 15, y: 15.5, scale: 1.2 }, { x: 30, y: 10, scale: 1.3 }].map((c) => ({ ...c, color: CLOUD })),
>>>>>>> origin/main
};
