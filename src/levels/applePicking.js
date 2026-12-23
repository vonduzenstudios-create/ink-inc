import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const WALL = 10;
const TOP = 8.5;
const EDGE = 19;
const ISLAND = { left: 29, right: 36 };
const FAR = 39.8;
const FLOOR = -5;

/** The last one of the chapter: shelves up to the apple, then a slide that ends in the air before the coffee, and a jump from the island to the door. */
export const applePicking = {
  id: 'apple-picking',
  name: 'Apple Picking',
  hint: ['First get up to the apple. Then find it a way down to the basket.', 'Glue shelves on the way up. From the top, glue a long slide that ends just above the coffee, and push the apple down it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5, y: 0 },
  ink: { black: 180, glue: 180 },
  par: 140,
  brushes: ['pen', 'marker'],
  time: 150,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 16 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: FAR + 17, y: -12 },
        { x: FAR + 17, y: 22 },
        { x: FAR + 9, y: 22 },
        { x: FAR + 9, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: ISLAND.right, y: FLOOR },
        { x: ISLAND.right, y: 0 },
        { x: ISLAND.left, y: 0 },
        { x: ISLAND.left, y: FLOOR },
        { x: EDGE, y: FLOOR },
        { x: EDGE, y: TOP },
        { x: WALL, y: TOP },
        { x: WALL, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 22 },
        { x: -8, y: 22 },
      ],
    },
  ],
  apples: [{ x: 14.5, y: TOP + 0.5, r: 0.5 }],
  basket: { x: 31.9, y: 0, w: 5, h: 1.3 },
  stains: [
    { x: 2.4, y: -0.5, w: WALL - 2.4, h: 2.6 },
    { x: ISLAND.left - 0.6, y: -0.5, w: ISLAND.right - ISLAND.left + 1, h: 2.7 },
  ],
  thorns: [thornsBetween(EDGE, ISLAND.left, FLOOR), thornsBetween(ISLAND.right, FAR, FLOOR)],
  clouds: clouds([3, 6.6, 1.1], [14, 13, 1.3], [26, 11, 1.2], [38, 8.6, 1.1]),
};
