import { GRASS } from '../../art/palette.js';
import { box, thornsOn } from '../shapes.js';
import { field, GOURD, kernels, outside } from './look.js';

const END = 50;
const ONE = 6; // the ground of the upper rows
const TWO = 13; // so high that it can't be reached from a heap of popcorn
const hedge = (left, bottom, right, top) => ({ color: GRASS, superglue: true, points: box(left, bottom, right, top) });
const stalks = (x, y) => ({ x, y: y + 2.4, w: 1.1, h: 4.8, density: 60, color: GOURD, burns: true, costume: 'stalks' });

/** Three rows of a maze, on top of each other. Fire makes a way through the corn, and some of it pops. */
export const cornMaze = {
  id: 'corn-maze',
  name: 'Corn Maze',
  hint: ['Bundles of dry corn stand in the way in this maze. They burn well: draw a rope from a campfire to one, and keep your distance.', 'The red gate by the exit needs the key from the top row. The way up there is behind the blue gate, and its key is behind the corn in the middle row.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 45, y: 0 },
  ink: { black: 48 },
  par: 12,
  brushes: ['fineTip'],
  time: 190,
  bounds: { left: -2, right: END + 2, bottom: -2, top: TWO + 8 },
  solids: [
    field([[-1, 0], [END, 0]], TWO + 14),
    hedge(-1, ONE - 1, 28, ONE), hedge(33.4, ONE - 1, END, ONE),
    hedge(-1, TWO - 1, 25.4, TWO), hedge(30, TWO - 1, 44, TWO),
    hedge(12.6, TWO + 5, 19.6, TWO + 6), // so that the corn there can't be tipped over either
    hedge(13.8, ONE, 14.4, ONE + 0.7), // keeps the kernels together
    // Steps in the two shafts.
    hedge(30.6, 1.9, 32, 2.4), hedge(28, 3.9, 29.4, 4.4),
    hedge(48.6, ONE + 1.9, END, ONE + 2.4), hedge(44, ONE + 3.9, 45.2, ONE + 4.4),
  ],
  fires: [{ x: 8, y: 0, w: 1.4 }, { x: 23.4, y: ONE, w: 1.4 }, { x: 20.6, y: TWO, w: 1.4 }],
  blocks: [stalks(16, 0), stalks(19.6, ONE), stalks(16, TWO)],
  balls: kernels(14.44, ONE, 4.6, 16),
  gates: [{ x: 37, y: 0, h: 4.98, lock: 'red' }, { x: 47.6, y: ONE, h: 4.98, lock: 'blue' }],
  keys: [{ x: 2, y: ONE + 1, lock: 'blue' }, { x: 4, y: TWO + 1, lock: 'red' }],
  thorns: [thornsOn(7.6, 11.2, TWO, 0.6)],
  stains: [{ x: 25.4, y: ONE + 1.6, w: 4.6, h: 4.3 }], // or a rope that hangs there would lead straight up
  bookmarks: [{ x: 35, y: ONE }, { x: 42, y: TWO }],
  ...outside(),
};
