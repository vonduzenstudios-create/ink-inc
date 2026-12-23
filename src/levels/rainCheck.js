import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { box, land } from './land.js';

const SHELF = { left: 0, right: 6.6, y: 5 };
const HOLE = { left: 9, right: 12, y: -5.2, rim: -0.9 };
const BASKET = { x: 16.6, y: -3.6 };
const DRAIN = { left: 18, right: 19.2, roof: -5.8, y: -8, end: 27 }; // holds what runs over, or the apple floats out of its basket
const BALCONY = { left: 17.4, right: 22.4, y: 4.8 };
const SEESAW = { x: 29, height: 1.6, left: 5, right: 3.7 };
const END = SEESAW.x + 4;

/** All that water can do, one after the other: it washes the apple off its shelf, lifts it out of the hole, and throws the player up to the exit. */
export const rainCheck = {
  id: 'rain-check',
  name: 'Rain Check',
  hint: ['Water for everything today. First, where does the apple go when it comes off that shelf?', 'Wash the apple down into the hole, and fill the hole so that the wind can take it to the basket. Then stand on the low end of the plank and drop a big blob of water on the other end.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: BALCONY.left + 1.4, y: BALCONY.y },
  ink: { black: 12, watercolor: 108 },
  par: 36,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: END + 1, bottom: -9, top: 12 },
  winds: [{ x: 6, y: HOLE.rim - 0.8, w: 14, h: 2.6, vx: 45 }],
  water: [{ x: HOLE.left, y: HOLE.y + 1.1, w: HOLE.right - HOLE.left }],
  solids: [
    {
      color: GRASS,
      points: land([[-1, 0], [HOLE.left, 0], [HOLE.left, HOLE.y], [HOLE.right, HOLE.y], [HOLE.right, HOLE.rim - 1], [HOLE.right + 2.6, HOLE.rim], [15.4, -1.7], [15.4, BASKET.y], [DRAIN.left, BASKET.y], [DRAIN.left, DRAIN.y], [DRAIN.end, DRAIN.y], [DRAIN.end, DRAIN.roof], [DRAIN.right, DRAIN.roof], [DRAIN.right, 0], [END, 0]], { sky: 19, bottom: -16 }),
    },
    { color: STONE, superglue: true, points: [[SHELF.left, SHELF.y - 0.7], [SHELF.right, SHELF.y - 1.1], [SHELF.right, SHELF.y - 0.4], [SHELF.left + 0.7, SHELF.y], [SHELF.left + 0.7, SHELF.y + 1.8], [SHELF.left, SHELF.y + 1.8]].map(([x, y]) => ({ x, y })) },
    { color: STONE, superglue: true, points: box(BALCONY.left, BALCONY.y - 0.6, BALCONY.right - BALCONY.left, 0.6) },
  ],
  apples: [{ x: SHELF.left + 3, y: SHELF.y + 0.45, r: 0.6, density: 4 }],
  basket: { x: BASKET.x, y: BASKET.y, w: 2, h: 1.3 },
  seesaws: [{ x: SEESAW.x, y: 0, height: SEESAW.height, left: SEESAW.left, right: SEESAW.right, angle: Math.asin((SEESAW.height - 0.15) / SEESAW.left) }],
  stains: [{ x: SHELF.left - 0.6, y: SHELF.y - 1.5, w: 7.8, h: 7 }],
  clouds: [{ x: 13.5, y: 8.4, scale: 1.3 }, { x: 25.5, y: 9.4, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
