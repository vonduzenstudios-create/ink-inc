import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { box, land } from './land.js';

const SHELF = { right: 5.4, y: 4.8 };
const SEESAW = { height: 1.6, left: 5, right: 3.7 };

/** A blob of water falls on one end of a seesaw, and whoever stands on the other end flies up to the shelf. */
export const bigSplash = {
  id: 'big-splash',
  name: 'Big Splash',
  hint: ['The way out is right above you. Something heavy on the other end of that plank would throw you up there.', 'Stand on the low end of the plank and paint a big blob of water high above the other end. Let it fall, and steer to the left in the air.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 1.6, y: SHELF.y },
  ink: { black: 6, watercolor: 45 },
  par: 16,
  brushes: ['pen'],
  time: 40,
  bounds: { left: -2, right: 17, bottom: -1, top: 16 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [16, 0]], { sky: 23, bottom: -8 }) },
    { color: STONE, superglue: true, points: box(-2, SHELF.y - 0.6, SHELF.right + 2, 0.6) },
  ],
  seesaws: [{ x: 12, y: 0, height: SEESAW.height, left: SEESAW.left, right: SEESAW.right, angle: Math.asin((SEESAW.height - 0.15) / SEESAW.left) }],
  clouds: [{ x: 9, y: 10, scale: 1.2 }, { x: 14, y: 12.5, scale: 1 }].map((c) => ({ ...c, color: CLOUD })),
};
