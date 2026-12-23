import { GRASS, STONE } from '../art/palette.js';
import { box, clouds, thornsBetween } from './parts.js';

const NEAR = 8;
const FAR = 31;
const FLOOR = -9;
const ISLAND = { left: 16.8, right: 22.2, top: -5.5 };

/** Too wide for any line, but there is a rock deep down in the middle to build on: something tall that holds up a bridge from each side. */
export const halfwayHouse = {
  id: 'halfway-house',
  name: 'Halfway House',
  hint: ['No line is long enough for all of this. But there is a rock in the middle to build on.', 'Draw a tall box on the rock, up to the height of the ground. It holds up a marker line from each side.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 390 },
  par: 130,
  brushes: ['pen', 'marker'],
  time: 75,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -16 },
        { x: FAR + 18, y: -16 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
    { color: STONE, points: box(ISLAND.left, FLOOR, ISLAND.right, ISLAND.top) },
  ],
  thorns: [thornsBetween(NEAR, ISLAND.left, FLOOR), thornsBetween(ISLAND.right, FAR, FLOOR)],
  clouds: clouds([4, 6.4, 1.1], [14, 7.8, 1.4], [25, 6.6, 1.2], [36, 7.8, 1]),
};
