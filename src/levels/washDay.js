import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { box, land } from './land.js';

const SHELF = { left: 9.5, right: 18, y: 4.6 };
const BASKET = 20.4;
const DRAIN = { left: 18.6, right: 22.2, y: -2.6 };

/** An apple lies high up in the coffee, where no ink can get at it. Water doesn’t mind coffee, and washes it off its shelf. */
export const washDay = {
  id: 'wash-day',
  name: 'Wash Day',
  hint: ['The apple is all covered in coffee, and ink won’t last in there. Water will.', 'Pour a lot of water between the apple and the little wall behind it. It washes the apple along the shelf, down into the basket.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 27.5, y: 0 },
  ink: { black: 18, watercolor: 54 },
  par: 24,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: 32, bottom: -4, top: 11 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [DRAIN.left, 0], [DRAIN.left, DRAIN.y], [DRAIN.right, DRAIN.y], [DRAIN.right, 0], [31, 0]], { sky: 18, bottom: -11 }) },
    { color: STONE, superglue: true, points: [[SHELF.left, SHELF.y - 0.7], [SHELF.right, SHELF.y - 1.1], [SHELF.right, SHELF.y - 0.4], [SHELF.left + 0.7, SHELF.y], [SHELF.left + 0.7, SHELF.y + 1.8], [SHELF.left, SHELF.y + 1.8]].map(([x, y]) => ({ x, y })) },
    { color: STONE, superglue: true, points: box(21.8, 2.9, 0.7, 4) },
  ],
  apples: [{ x: 12.5, y: SHELF.y + 0.4, r: 0.6 }],
  basket: { x: BASKET, y: DRAIN.y, w: 2, h: 1.6 },
  stains: [{ x: SHELF.left - 0.6, y: SHELF.y - 1.6, w: 13.2, h: 9.5 }],
  clouds: [{ x: 3, y: 7.5, scale: 1.2 }, { x: 27.5, y: 8, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
