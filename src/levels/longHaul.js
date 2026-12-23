import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const NEAR = 9;
const FAR = 29;
const FLOOR = -7;
const DIP = { left: 33, right: 37, floor: -1.5 };

/** An apple can't hop from one stepping stone to the next. The bridge has to go all the way, with glue where it has nothing to lean on. */
export const longHaul = {
  id: 'long-haul',
  name: 'Long Haul',
  hint: ['Apples can’t jump, so stepping stones won’t do this time.', 'Draw the bridge in two or three long pieces that meet in the air. Give each piece plenty of glue, because it carries you and the apple.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: DIP.right + 5, y: 0 },
  ink: { black: 200, glue: 160 },
  par: 150,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -2, right: DIP.right + 10, bottom: FLOOR - 1, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: DIP.right + 17, y: -14 },
        { x: DIP.right + 17, y: 18 },
        { x: DIP.right + 9, y: 18 },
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
        { x: -1, y: 18 },
        { x: -8, y: 18 },
      ],
    },
  ],
  apples: [{ x: 5, y: 0.6, r: 0.6 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 3, h: 1.4 },
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([4, 7, 1.2], [15, 8.4, 1.4], [26, 7.2, 1.1], [39, 8, 1.2]),
};
