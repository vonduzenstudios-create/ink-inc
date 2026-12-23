import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const NEAR = 11;
const FAR = 21.8;
const FLOOR = -6;
const COFFEE = 16.6;

/** Coffee covers the far side, so no bridge can end there. A plank that sticks out over the gap, with a weight on its other end, brings the jump in reach. */
export const divingBoard = {
  id: 'diving-board',
  name: 'Diving Board',
  hint: ['A bridge can’t reach the other side, because coffee washes it away. But a plank can stick out.', 'Lay a marker line over the edge and draw a heavy, filled shape on its near end, so that it doesn’t tip. Then run and jump.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 6, y: 0 },
  ink: { black: 312 },
  par: 104,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: FAR + 18, y: -13 },
        { x: FAR + 18, y: 18 },
        { x: FAR + 10, y: 18 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 18 },
        { x: -8, y: 18 },
      ],
    },
  ],
  stains: [{ x: COFFEE, y: FLOOR, w: FAR + 2 - COFFEE, h: 14.5 }],
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([4, 6.8, 1.2], [13, 8.4, 1.3], [30, 7.6, 1.2]),
};
