import { GRASS, STONE, WOOD } from '../art/palette.js';
import { seamed } from '../core/clip.js';
import { box, clouds, glued, yard } from './shapes.js';

const FIRES = [15.5, 17.5, 19.5];
const PASSAGE = { left: 13, right: 22, top: 2.2 };
const BASIN = -0.6; // it keeps the water from the fires out of the cave
const POCKET = { x: 28.5, y: -5.6 };
const SCALE = 36;
const RED = 42;
const BLUE = 46;
const ROCK = 1.2;
const SKY = 22;

const ground = yard([[-1, 0], [PASSAGE.left, 0], [PASSAGE.left, BASIN], [PASSAGE.right, BASIN], [PASSAGE.right, 0], [54, 0]], SKY).points;
const cave = box(POCKET.x - 2, POCKET.y - 1, POCKET.x + 2, POCKET.y + 1.4).reverse(); // a hole in it

/**
 * No ink at all: only water and white-out. So nothing can be built, and everything has to be put out, dug up or knocked down.
 */
export const outOfInk = {
  id: 'out-of-ink',
  name: 'Out of Ink',
  hint: ['The pens are empty. You have water and white-out, and that has to do.', 'Water on the fires. The blue key is in a cave under the ground, so dig a sloping tunnel down to it. And what holds up the rock above the scale?'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 51, y: 0 },
  ink: { black: 0, watercolor: 30, whiteout: 90 },
  par: 40,
  brushes: ['pen'],
  time: 130,
  bounds: { left: -2, right: 55, bottom: -8, top: 13 },
  fires: FIRES.map((x) => ({ x, y: BASIN, w: 1.9 })),
  solids: [
    { color: GRASS, points: seamed([ground, cave]), rings: [ground, cave] },
    glued(PASSAGE.left, PASSAGE.top, PASSAGE.right, SKY),
    glued(7, 0, 8.4, SKY),
    { ...glued(SCALE - 2, 6, SCALE + 2, 6.6), color: WOOD },
    glued(RED - 0.9, 3, BLUE + 0.9, SKY),
  ],
  gates: [{ x: RED, y: 0, h: 3, lock: 'red' }, { x: BLUE, y: 0, h: 3, lock: 'blue' }],
  scales: [{ x: SCALE, y: 0, w: 3.6, needs: 300, lock: 'red', wire: [[SCALE + 2, -0.65], [RED, -0.65], [RED, -0.1]] }],
  keys: [{ x: POCKET.x, y: POCKET.y, lock: 'blue' }],
  boulders: [{ x: SCALE, y: 6.6 + ROCK, r: ROCK, color: STONE }],
  clouds: clouds([[4, 8, 1], [27, 8.6, 1.3], [32, 10.6, 1], [50, 6, 0.9]]),
};
