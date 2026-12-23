import { STONE } from '../art/palette.js';
import { clouds, yard } from './shapes.js';

const NEAR = 14;
const FAR = 24;
const FLOOR = -5;
const TOWER = { left: 12, right: 13.1, lean: 2.4, top: 14 };

/** A leaning tower stands in the way. Cut through near the ground, it falls over like a tree, right across the gap. */
export const leaningTower = {
  id: 'leaning-tower',
  name: 'Leaning Tower',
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
};
