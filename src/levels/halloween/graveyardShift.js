import { GRASS } from '../../art/palette.js';
import { seamed } from '../../core/clip.js';
import { bed } from '../land.js';
import { box, yard } from '../shapes.js';
import { TIMBER, haunted, tombstone, wall } from './parts.js';

const SKY = 24;
const GRAVES = [9, 14, 19];
const DEEP = -2.7;
const GATE = 24.5;
const ROW = 30.2;
const PEG = 29.1; // what the skull leans on
const PIT = { left: 42, right: 46.8, floor: -5 };

const ground = yard([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [58, 0]], SKY).points;
const hollow = (x) => box(x - 1.1, DEEP - 0.6, x + 1.1, DEEP + 0.7).reverse();
const holes = GRAVES.map(hollow);

/** Only white-out. One of three graves holds a key, and a row of tombstones is waiting to fall over. */
export const graveyardShift = {
  id: 'graveyard-shift',
  name: 'Graveyard Shift',
  hint: ['Somebody took a key to the grave. No pens tonight, only white-out, so start digging. Not every grave is empty, though.', 'The key is in the middle grave. Then take away the small purple block in front of the skull, and see how all the tombstones fall.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 54, y: 0 },
  ink: { black: 0, whiteout: 60 },
  par: 8,
  brushes: ['pen'],
  time: 75,
  theme: haunted({
    moon: { x: 33, y: 11.4, r: 2.3 },
    graves: GRAVES.map((x) => ({ x: x - 1.6, y: 0, h: 1.6 })),
    trees: [{ x: 4.6, y: 0, h: 6 }, { x: 50, y: 0, h: 6.4, way: -1 }],
    fences: [{ x: 25.4, y: 0, w: 3.6 }, { x: 51, y: 0, w: 5 }],
    mist: 1.4,
  }),
  bounds: { left: -2, right: 59, bottom: PIT.floor - 1.5, top: 15 },
  solids: [
    { color: GRASS, points: seamed([ground, ...holes]), rings: [ground, ...holes] },
    wall(GATE - 0.6, 3.2, GATE + 0.6, SKY),
    { color: TIMBER, superglue: true, points: [{ x: 26, y: 3.9 }, { x: PEG, y: 3.1 }, { x: PEG, y: 3.6 }, { x: 26, y: 4.4 }] },
    wall(PEG - 0.4, 3.75, PEG, 4.7),
  ],
  gates: [{ x: GATE, y: 0, h: 3.2, lock: 'blue' }],
  keys: [{ x: GRAVES[1], y: DEEP, lock: 'blue' }],
  blocks: [
    ...[[0, 2.4], [1.35, 2.95], [3, 3.6], [5, 4.4], [7.4, 5.4]].map(([x, h]) => tombstone(ROW + x, 0, h * 0.18, h)),
    tombstone(PIT.left - 1.3, 0, 1.05, 7.6, 20),
  ],
  boulders: [{ x: PEG - 1.32, y: 4.9, r: 0.88, color: 0xf2ead8, costume: 'skull' }],
  spooks: [
    { kind: 'ghost', x: GRAVES[0], y: DEEP, hunts: true, speed: 2.6, wakes: 3 },
    { kind: 'ghost', x: GRAVES[2], y: DEEP, hunts: true, speed: 2.6, wakes: 3 },
  ],
  thorns: [bed(PIT.left, PIT.right, PIT.floor)],
};
