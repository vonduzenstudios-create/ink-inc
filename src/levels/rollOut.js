import { CLOUD, GRASS } from '../art/palette.js';

const VALLEY = -7;
const RIDE = 47; // how far the thorns reach along the valley floor

/**
 * Level 3. Thorns cover the whole valley, and they are taller than a plank lying on the
 * ground. A car with round wheels rolls down the hill and keeps enough speed to carry the
 * player across and up to the exit, which is lower than the start.
 */
export const rollOut = {
  id: 'roll-out',
  name: 'Roll Out',
  hint: 'Draw two round wheels, then a line through the middle of both to join them. Give the car a gentle push and hop on before the hill.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 26 + RIDE + 14, y: VALLEY + 2.5 },
  ink: { black: 25, pencil: 3 },
  bounds: { left: -2, right: 26 + RIDE + 19, bottom: VALLEY - 2.5, top: 9 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -20 },
        { x: 26 + RIDE + 26, y: -20 },
        { x: 26 + RIDE + 26, y: 14 },
        { x: 26 + RIDE + 18, y: 14 },
        { x: 26 + RIDE + 18, y: VALLEY + 2.5 },
        { x: 26 + RIDE + 8, y: VALLEY + 2.5 },
        { x: 26 + RIDE, y: VALLEY },
        { x: 26, y: VALLEY },
        { x: 21, y: VALLEY + 1.2 },
        { x: 12, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 14 },
        { x: -8, y: 14 },
      ],
    },
  ],
  thorns: [
    {
      points: [{ x: 21, y: VALLEY + 1.2 }, { x: 26, y: VALLEY }, { x: 26 + RIDE, y: VALLEY }],
      height: 0.8,
    },
  ],
  clouds: [5, 19, 30, 43, 55, 68, 82].map((x, i) => ({
    x,
    y: [6.2, 4.4, 1.2, 2.4, 0.8, 2, 1.4][i],
    scale: [1.1, 1.3, 1, 1.4, 1.1, 1.3, 1][i],
    color: CLOUD,
  })),
};
