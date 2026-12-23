import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const WALL = 21;
const TOP = 5;
const SHELF = { left: 9.5, right: 14, y: 3.4, h: 0.5 };
const COVERS = [0xd8475b, 0x4f8fd8, 0x4fae4a, 0x9a8fd0];

/** A room full of furniture. Tip the page and all of it slides to the wall, where the wardrobe makes a step. */
export const cleanSweep = {
  id: 'clean-sweep',
  name: 'Clean Sweep',
  hint: ['That wardrobe is far too heavy to push. Let the floor do the work.', 'Hold E until everything has slid to the wall on the right. Then climb over the wardrobe.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 6, y: TOP },
  ink: { black: 9 },
  par: 4,
  brushes: ['pen'],
  time: 60,
  tilt: true,
  bounds: { left: -2, right: WALL + 11, bottom: -2, top: 11 },
  solids: [
    yard([[-1, 0], [WALL, 0], [WALL, TOP], [WALL + 10, TOP]], 19),
    { color: STONE, superglue: true, points: box(SHELF.left, SHELF.y - SHELF.h, SHELF.right, SHELF.y) },
  ],
  blocks: [
    { x: 7, y: 1.26, w: 2.2, h: 2.5, density: 60, color: WOOD },
    ...[0, 1, 2, 3].map((i) => ({ x: 11 + (i % 2) * 0.1, y: SHELF.y + 0.26 + i * 0.51, w: 1.7, h: 0.5, density: 20, color: COVERS[i], book: true })),
  ],
  balls: [{ x: 13.1, y: SHELF.y + 0.51, r: 0.5, kind: 'beach' }, { x: 4.6, y: 0.41, r: 0.4, kind: 'rubber' }],
  clouds: clouds([[4, 7, 1.2], [16.5, 7.8, 1.2], [27, 8.6, 1.1]]),
};
