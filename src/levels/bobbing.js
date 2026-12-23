import { CLOUD, GRASS } from '../art/palette.js';
import { land } from './land.js';

const HOLE = { left: 9, right: 12, y: -5.2, rim: -0.9 };
const BASKET = { x: 16.6, y: -3.6 };
const DRAIN = { left: 18, right: 19.2, roof: -5.8, y: -8, end: 27 }; // holds what runs over, or the apple floats out of its basket

/** An apple floats at the bottom of a deep hole. Apples float, and the wind takes it along once it is up. */
export const bobbing = {
  id: 'bobbing',
  name: 'Bobbing for Apples',
  hint: ['You would never get out of that hole again. The apple could, because it floats.', 'Fill the hole with water right up to the rim. The wind blows the apple over it and down the slope, into the basket.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 24.5, y: 0 },
  ink: { black: 18, watercolor: 66 },
  par: 24,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: 29, bottom: -9, top: 10 },
  solids: [
    {
      color: GRASS,
      points: land([[-1, 0], [HOLE.left, 0], [HOLE.left, HOLE.y], [HOLE.right, HOLE.y], [HOLE.right, HOLE.rim - 1], [HOLE.right + 2.6, HOLE.rim], [15.4, -1.7], [15.4, BASKET.y], [DRAIN.left, BASKET.y], [DRAIN.left, DRAIN.y], [DRAIN.end, DRAIN.y], [DRAIN.end, DRAIN.roof], [DRAIN.right, DRAIN.roof], [DRAIN.right, 0], [28, 0]], { sky: 17, bottom: -16 }),
    },
  ],
  winds: [{ x: 6, y: HOLE.rim - 0.8, w: 14, h: 5, vx: 45 }],
  water: [{ x: HOLE.left, y: HOLE.y + 1.1, w: HOLE.right - HOLE.left }],
  apples: [{ x: 10.5, y: HOLE.y + 1.2, r: 0.6, density: 4 }],
  basket: { x: BASKET.x, y: BASKET.y, w: 2, h: 1.3 },
  clouds: [{ x: 4, y: 6.8, scale: 1.2 }, { x: 13, y: 7.8, scale: 1.3 }, { x: 24, y: 6.6, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
