import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { box, ramp } from './land.js';

const HOLE = { left: 13, right: 15.8 };
const LID = { w: 5, h: 0.8 };
const MIDDLE = (HOLE.left + HOLE.right) / 2;
const CAVE = { left: 3, right: 36, y: -7, roof: -3.4 };
const BASKET = { x: 25.4, y: -9.4, w: 2.8 };
const ATTIC = { x: 24, y: 8.4 };
const END = 33;
const SKY = 26;

/**
 * One apple in the attic and one in the cellar. A balloon takes the lid off the cellar, another takes the player
 * to the attic. That apple rolls down the hill into the hole, and in the cellar both of them go to the basket.
 */
export const atticAndCellar = {
  id: 'attic-and-cellar',
  name: 'Attic and Cellar',
  hint: ['An apple upstairs, an apple downstairs, and a heavy lid in between. What rolls down the hill should fall into the hole.', 'First lift the lid off with a balloon on a rope. Then fly up to the attic and push the apple off, so that it rolls into the hole. Go down after it, and push both along to the basket.'],
  spawn: { x: 6, y: 0.85 },
  exit: { x: 32, y: CAVE.y },
  ink: { black: 126, helium: 78 },
  par: 90,
  brushes: ['fineTip', 'pen'],
  time: 180,
  bounds: { left: -2, right: 37, bottom: -11, top: 17 },
  solids: [
    {
      color: GRASS,
      points: [
        [-8, -17], [43, -17], [43, SKY], [END, SKY], [END, 2.4], [30, 2.1], [MIDDLE + LID.w / 2 + 0.1, 0],
        [MIDDLE + LID.w / 2 + 0.1, -LID.h], [HOLE.right, -LID.h], [HOLE.right, CAVE.roof], [CAVE.right, CAVE.roof], [CAVE.right, CAVE.y],
        [BASKET.x + 1.7, CAVE.y], [BASKET.x + 1.7, BASKET.y], [BASKET.x - 1.7, BASKET.y], [BASKET.x - 1.7, CAVE.y], [18, CAVE.y + 0.3], [10, CAVE.y + 0.6], [5.2, CAVE.y + 0.6], [CAVE.left, CAVE.y + 1.8], [CAVE.left, CAVE.roof],
        [HOLE.left, CAVE.roof], [HOLE.left, -LID.h], [MIDDLE - LID.w / 2 - 0.1, -LID.h], [MIDDLE - LID.w / 2 - 0.1, 0], [-1, 0], [-1, SKY], [-8, SKY],
      ].map(([x, y]) => ({ x, y })),
    },
    { color: STONE, superglue: true, points: box(ATTIC.x, ATTIC.y - 0.8, END + 1 - ATTIC.x, 0.8) },
    { color: STONE, superglue: true, points: ramp(END + 0.4, ATTIC.y, -2.4, 1.3) },
  ],
  blocks: [{ x: MIDDLE, y: -LID.h / 2, w: LID.w, h: LID.h, density: 30, color: WOOD }],
  apples: [{ x: 27.5, y: ATTIC.y + 0.6, r: 0.6 }, { x: 7, y: CAVE.y + 1.2, r: 0.6 }],
  basket: { x: BASKET.x, y: BASKET.y, w: BASKET.w, h: 2.2 },
  clouds: [{ x: 3.5, y: 8, scale: 1.2 }, { x: 12, y: 12.5, scale: 1.4 }, { x: 28, y: 13, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
