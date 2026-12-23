import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const HIGH = 8;
const LEDGE = 7; // where the ledge with the apple ends
const PIT = { left: 5.2, right: 11, floor: -4 };

/** The basket is right below the apple, under its ledge. The apple has to be caught in the air and sent back the other way. */
export const roundTheCorner = {
  id: 'round-the-corner',
  name: 'Round the Corner',
  hint: ['The basket is right under the apple’s feet, if apples had any. It has to turn around on its way down.', 'Glue a slanted line in the air beside the ledge. The apple drops onto it and rolls back under the ledge, into the basket.'],
  spawn: { x: 1.2, y: HIGH + 0.85 },
  exit: { x: PIT.right + 5, y: 0 },
  ink: { black: 48, glue: 84 },
  par: 44,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: PIT.right + 10, bottom: PIT.floor - 1, top: 15 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -11 },
        { x: PIT.right + 17, y: -11 },
        { x: PIT.right + 17, y: 22 },
        { x: PIT.right + 9, y: 22 },
        { x: PIT.right + 9, y: 0 },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.floor },
        { x: PIT.left, y: PIT.floor },
        { x: PIT.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: HIGH - 1.2 },
        { x: LEDGE, y: HIGH - 1.2 },
        { x: LEDGE, y: HIGH },
        { x: -1, y: HIGH },
        { x: -1, y: 22 },
        { x: -8, y: 22 },
      ],
    },
  ],
  apples: [{ x: 5.8, y: HIGH + 0.55, r: 0.55 }],
  basket: { x: 2.6, y: 0, w: 4, h: 1.5 },
  thorns: [thornsBetween(PIT.left, PIT.right, PIT.floor)],
  clouds: clouds([3, 12.4, 1.2], [13.5, 10.6, 1.3]),
};
