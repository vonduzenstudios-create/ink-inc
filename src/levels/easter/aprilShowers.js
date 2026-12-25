import { clouds } from '../parts.js';
import { meadow, shape, stuck, withTrees } from './garden.js';

const A = { left: 8.7, right: 19, y: 6 };
const BASIN = { left: 22, right: 26.5, y: 2 };
const B = { y: 9.4, right: 41 };
const SHELF = { left: 36.4, right: 38.8, bottom: 11.2, top: 14.2 };

/** Nothing but water: it makes flowers grow, puts out a fire, and runs downhill to where it is needed next. */
export const aprilShowers = {
  id: 'april-showers',
  name: 'April Showers',
  hint: ['You have nothing but water here. What do flowers do in the rain?', 'Stand on a flower and pour water beside its stem: it grows and takes you up. The last one can lift that giant egg over the wall, where it falls and cracks.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 47.5, y: 4.4 },
  ink: { watercolor: 90 },
  par: 34,
  brushes: [],
  time: 120,
  bounds: { left: -2, right: 52, bottom: -2, top: 20 },
  theme: withTrees([4.8, 0, 1.2], [31.4, B.y, 1.5], [44, 4.4, 1.4]),
  solids: [
    meadow([[-1, 0], [A.left, 0], [A.left, A.y], [A.right, A.y], [BASIN.left, BASIN.y], [BASIN.right, BASIN.y], [BASIN.right, B.y], [B.right, B.y], [B.right, 4.4], [51, 4.4]], { sky: 32 }),
    stuck(11, A.y + 3, 17, A.y + 4),
    stuck(20.6, 5.6, 22.2, 6.2), // the way up if the second flower has already grown
    shape([[SHELF.left, SHELF.bottom], [SHELF.right, SHELF.bottom], [SHELF.right, SHELF.top - 0.7], [SHELF.left, SHELF.top]]),
    // It pushes what comes up under it to the right.
    shape([[32.4, 15], [33.6, 15], [35.4, 17.4], [32.4, 17.4]]),
  ],
  fires: [{ x: 14, y: A.y, w: 4.6 }],
  flowers: [{ x: 7.55, y: 0, h: 3.5, needs: 2 }, { x: 25.35, y: BASIN.y, h: 6.8, needs: 3 }, { x: 34.9, y: B.y, h: 4.9, needs: 2 }],
  eggs: [{ x: 3.4, y: 6 }, { x: 18, y: A.y + 0.42 }, { x: 28.6, y: B.y + 0.42 }, { inside: 0, y: 5 }],
  boulders: [{ x: 34.9, y: B.y + 0.47 + 0.95, r: 0.95, egg: true, angle: Math.PI / 2, color: 0xffc4de }],
  clouds: clouds([4, 11, 1.3], [16, 14, 1.1], [27, 17, 1.4], [45, 13, 1.2]),
};
