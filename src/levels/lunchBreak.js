import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const NEAR = 10;
const FAR = 14.4;
const FLOOR = -5;
const DIP = { left: 20.4, right: 24.4, floor: -1.5 };

/** Introduces apples and the basket, with things the player knows: one line over a short gap, and a push. */
export const lunchBreak = {
  id: 'lunch-break',
  name: 'Lunch Break',
  hint: 'The door stays locked until the apple is in the basket. Walk into the apple to push it, but mind the gap.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: DIP.right + 5, y: 0 },
  ink: { black: 42 },
  par: 14,
  brushes: ['pen'],
  time: 45,
  bounds: { left: -2, right: DIP.right + 10, bottom: FLOOR - 1, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: DIP.right + 17, y: -12 },
        { x: DIP.right + 17, y: 16 },
        { x: DIP.right + 9, y: 16 },
        { x: DIP.right + 9, y: 0 },
        { x: DIP.right, y: 0 },
        { x: DIP.right, y: DIP.floor },
        { x: DIP.left, y: DIP.floor },
        { x: DIP.left, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
  ],
  apples: [{ x: 5, y: 0.6, r: 0.6 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 3, h: 1.4 },
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([4, 6.4, 1.2], [13, 7.6, 1.3], [22, 6.2, 1], [30, 7.8, 1.2]),
};
