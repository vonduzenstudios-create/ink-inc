import { GRASS, STONE } from '../art/palette.js';
import { box, yard } from './shapes.js';

const MUG = { left: 15, right: 27.4, floor: -5.2 };
const KETTLE = { left: 4.4, right: 19, floor: 5.6, top: 10.4, thick: 0.7, full: 8.2 };
const MARSHMALLOW = { w: 3.3, h: 1.4 };

/** A giant mug with a last sip of cocoa in it, and marshmallows down there. The kettle above it is full, and one hole makes it pour. */
export const hotCocoa = {
  id: 'hot-cocoa',
  name: 'Hot Cocoa',
  hint: ['Nothing to draw with here, only correction fluid. That mug is nearly empty, and the marshmallows are all the way down.', 'Erase a hole in the bottom of the purple kettle, over the mug. Wait until the marshmallows are up, and walk across.'],
  spawn: { x: 1.5, y: 2.25 },
  exit: { x: MUG.right + 7, y: 0 },
  ink: { whiteout: 12 },
  par: 5,
  brushes: [],
  time: 80,
  bounds: { left: -2, right: MUG.right + 12, bottom: MUG.floor - 1, top: 14 },
  holiday: { indoors: true, lights: [[[-1, 12.6], [7, 12.9], [15, 12.6], [23, 12.9], [31, 12.6], [38, 12.9]]] },
  water: [{ x: MUG.left, y: MUG.floor + 1, w: MUG.right - MUG.left }, { x: KETTLE.left, y: KETTLE.full, w: KETTLE.right - KETTLE.left }],
  solids: [
    { ...yard([[-1, 1.4], [7, 1.4], [9, 0.6], [MUG.left, 0.6], [MUG.left, MUG.floor], [MUG.right, MUG.floor], [MUG.right, 0], [MUG.right + 11, 0]], 22), color: GRASS, permanent: true },
    {
      color: STONE, superglue: true,
      points: [
        ...box(KETTLE.left - KETTLE.thick, KETTLE.floor - KETTLE.thick, KETTLE.right + KETTLE.thick, KETTLE.top),
        { x: KETTLE.left, y: KETTLE.top }, { x: KETTLE.left, y: KETTLE.floor }, { x: KETTLE.right, y: KETTLE.floor }, { x: KETTLE.right, y: KETTLE.top },
      ].map((p, i, all) => [all[0], all[1], all[2], all[7], all[6], all[5], all[4], all[3]][i]),
    },
  ],
  blocks: [0, 1, 2].map((i) => ({ x: MUG.left + 2.1 + i * 4.1, y: MUG.floor + 1.3, ...MARSHMALLOW, density: 5, color: i % 2 ? 0xffd9e6 : 0xffffff })),
};
