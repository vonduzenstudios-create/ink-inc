import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const HIGH = 5;
const NEAR = 9;
const FAR = 19.6;
const FLOOR = -5;

/** An apple on high ground and a basket far below, across a gap. One long marker line makes the slide. */
export const downhill = {
  id: 'downhill',
  name: 'Downhill',
  hint: ['The apple rolls by itself, if it has something to roll on.', 'Draw one long marker line from the apple’s ledge down to the rim of the basket. Then push.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: FAR + 10, y: 0 },
  ink: { black: 168 },
  par: 56,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: FAR + 15, bottom: FLOOR - 1, top: 13 },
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
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: HIGH },
        { x: -1, y: HIGH },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
  ],
  apples: [{ x: 5.5, y: HIGH + 0.6, r: 0.6 }],
  basket: { x: FAR + 3, y: 0, w: 4.2, h: 1.5 },
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([3.5, 10.6, 1.2], [14, 9.4, 1.4], [24, 7.4, 1.1], [31, 9, 1]),
};
