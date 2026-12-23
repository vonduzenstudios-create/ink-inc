import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { box, land } from './land.js';

const WELL = { left: 8.6, right: 12, y: -5.2, sill: 0.4, hole: 0.9, rim: -0.9 };
const BASKET = { x: 16.6, y: -3, end: 18 };
const APPLE = { x: 9.9, y: WELL.y + 1.15 };
const FAR = 19.4;

/** An apple lies in a well that can’t be filled: the water runs out through a hole at the bottom. A line on the inside closes it. */
export const leakyWell = {
  id: 'leaky-well',
  name: 'Leaky Well',
  hint: ['More water would bring that apple up. But look at the hole in the wall, down in the well.', 'Draw a thick line inside the well, right in front of the hole. The water holds it there. Then fill the well up to the rim.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 24.5, y: 0 },
  ink: { black: 27, watercolor: 66 },
  par: 26,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -2, right: 29, bottom: -7, top: 10 },
  winds: [{ x: 6, y: WELL.rim - 0.8, w: 14, h: 5, vx: 45 }],
  solids: [
    { color: GRASS, points: land([[-1, 0], [WELL.left, 0], [WELL.left, WELL.y], [WELL.right, WELL.y], [WELL.right, WELL.y + WELL.sill], [WELL.right + 0.8, WELL.y + WELL.sill], [WELL.right + 0.8, WELL.y - 0.8], [FAR, WELL.y - 0.8], [FAR, 0], [28, 0]], { sky: 17, bottom: -14 }) },
    {
      color: STONE,
      superglue: true,
      points: [
        [WELL.right, WELL.y + WELL.sill + WELL.hole], [WELL.right + 0.8, WELL.y + WELL.sill + WELL.hole], [WELL.right + 0.8, BASKET.y - 0.7], [BASKET.end, BASKET.y - 0.7],
        [BASKET.end, BASKET.y], [15.4, BASKET.y], [15.4, -1.7], [WELL.right + 2.6, WELL.rim], [WELL.right, WELL.rim - 1],
      ].map(([x, y]) => ({ x, y })),
    },
    // The apple rests on these, so that water gets under it.
    ...[-0.5, 0.3].map((d) => ({ color: STONE, superglue: true, points: box(APPLE.x + d, APPLE.y - 0.8, 0.2, 0.3) })),
  ],
  apples: [{ x: APPLE.x, y: APPLE.y, r: 0.6, density: 4 }],
  basket: { x: BASKET.x, y: BASKET.y, w: 2, h: 1.3 },
  clouds: [{ x: 4, y: 6.8, scale: 1.2 }, { x: 13, y: 7.8, scale: 1.3 }, { x: 24, y: 6.6, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
