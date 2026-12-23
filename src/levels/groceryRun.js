import { GRASS, WOOD } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const WALL = 13;
const TOP = 6;
const EDGE = 24; // where the high ground ends
const FAR = 34;
const FLOOR = -5;
const CRATE = 2.1;

/** The last one of the chapter, in two parts: up a wall that coffee guards, with a crate for a step, and then a slide for the apple that lies up there. */
export const groceryRun = {
  id: 'grocery-run',
  name: 'Grocery Run',
  hint: ['The apple is up there, and its basket is far below on the other side.', 'Push the crate to the wall and climb up from it. Then draw a long marker line from the high ground to the rim of the basket, and push the apple down.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 10, y: 0 },
  ink: { black: 168 },
  par: 56,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -2, right: FAR + 15, bottom: FLOOR - 1, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: FAR + 22, y: -12 },
        { x: FAR + 22, y: 20 },
        { x: FAR + 14, y: 20 },
        { x: FAR + 14, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: EDGE, y: FLOOR },
        { x: EDGE, y: TOP },
        { x: WALL, y: TOP },
        { x: WALL, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
  ],
  crates: [{ x: 5, y: CRATE / 2, size: CRATE, density: 14, color: WOOD }],
  apples: [{ x: 19, y: TOP + 0.6, r: 0.6 }],
  basket: { x: FAR + 3, y: 0, w: 4.2, h: 1.5 },
  stains: [{ x: WALL - 6, y: -0.4, w: 8.5, h: 11.5 }],
  thorns: [thornsBetween(EDGE, FAR, FLOOR)],
  clouds: clouds([3, 8.6, 1.2], [22, 11.4, 1.3], [32, 9.6, 1.1], [43, 8, 1]),
};
