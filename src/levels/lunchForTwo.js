import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const HIGH = 5;
const NEAR = 8;
const ISLAND = { left: 16, right: 23 };
const FAR = 31;
const FLOOR = -5;

/** An apple on each side and one basket in the middle, with coffee all around it. Both slides have to end in the air, and the second one is also the way up. */
export const lunchForTwo = {
  id: 'lunch-for-two',
  name: 'Lunch for Two',
  hint: ['Two apples, one basket. The coffee doesn’t mind apples.', 'Glue a slide on each side that ends in the air above the coffee, so that the apples drop into the basket. You can walk up the second one yourself.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: FAR + 8, y: HIGH },
  ink: { black: 150, glue: 160 },
  par: 110,
  brushes: ['pen', 'marker'],
  time: 120,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: FAR + 19, y: -12 },
        { x: FAR + 19, y: 20 },
        { x: FAR + 11, y: 20 },
        { x: FAR + 11, y: HIGH },
        { x: FAR, y: HIGH },
        { x: FAR, y: FLOOR },
        { x: ISLAND.right, y: FLOOR },
        { x: ISLAND.right, y: 0 },
        { x: ISLAND.left, y: 0 },
        { x: ISLAND.left, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: HIGH },
        { x: -1, y: HIGH },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
  ],
  apples: [{ x: 5, y: HIGH + 0.5, r: 0.5 }, { x: FAR + 3, y: HIGH + 0.5, r: 0.5 }],
  basket: { x: (ISLAND.left + ISLAND.right) / 2, y: 0, w: 5.4, h: 1.6 },
  stains: [{ x: ISLAND.left - 0.8, y: -0.5, w: ISLAND.right - ISLAND.left + 1.6, h: 2.7 }],
  thorns: [thornsBetween(NEAR, ISLAND.left, FLOOR), thornsBetween(ISLAND.right, FAR, FLOOR)],
  clouds: clouds([3, 10.6, 1.2], [14, 9.4, 1.3], [25, 10.8, 1.1], [36, 9.8, 1.2]),
};
