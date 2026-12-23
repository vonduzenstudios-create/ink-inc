import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const WATER = -1.9; // low enough that what drops into it does not splash anyone on the shore
const POND = { left: 11, right: 22, floor: -5.5 };
const BANK = 0.6; // the shore slopes, so that waves run back into the pond
const TOWER = { left: 38, right: 53, top: 7 };
const TUNNEL = 3;

/**
 * The first page with two ways to go, in any order: a key across the pond, which takes something that floats, and one on top of a
 * tower, which can be climbed in any way. Both gates are at the foot of the tower.
 */
export const twoKeys = {
  id: 'two-keys',
  name: 'Two Keys',
  hint: ['Two gates, two keys. One is over the pond and one is up on the tower. You are made of ink, so stay out of the water.', 'Hollow shapes float. Wide boxes make stepping stones over the pond. For the tower, stack boxes or draw a tall one to climb.'],
  spawn: { x: 28, y: 0.85 },
  exit: { x: 50, y: 0 },
  ink: { black: 312 },
  par: 104,
  brushes: ['pen'],
  time: 160,
  bounds: { left: -2, right: 54, bottom: POND.floor - 1, top: 17 },
  water: [{ x: POND.left - 1, y: WATER, w: POND.right - POND.left + 2 }],
  solids: [
    yard([[-1, 2.4], [4, 2.4], [4, 0], [POND.left - 4, 0], [POND.left, -BANK], [POND.left + 0.6, POND.floor], [POND.right - 0.6, POND.floor], [POND.right, -BANK], [POND.right + 4, 0], [TOWER.right, 0]], 26),
    { color: STONE, superglue: true, points: box(TOWER.left, TUNNEL, TOWER.right, TOWER.top) },
  ],
  gates: [{ x: 40, y: 0, h: TUNNEL, lock: 'red' }, { x: 45, y: 0, h: TUNNEL, lock: 'blue' }],
  keys: [{ x: 1.2, y: 3.5, lock: 'red' }, { x: 50, y: TOWER.top + 1, lock: 'blue' }],
  clouds: clouds([[3, 9, 1.2], [14, 11, 1.4], [27, 9.6, 1.1], [45, 13.4, 1.3]]),
};
