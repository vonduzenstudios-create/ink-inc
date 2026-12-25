import { STONE } from '../../art/palette.js';
import { box, glued } from '../shapes.js';
import { cloth, indoors, toast } from './look.js';

const LAKE = { right: 9, floor: 3, y: 10 };
const DAM = { right: 11, top: 11.5 };
const BOWL = { right: 23, floor: 0 };
const SHELF = { right: 28, y: 7.6 };
const PIT = { right: 40, floor: 0 };
const FAR = 4.4;
const POTATO = 0xf3dc9a;
const legs = (x, w, y, top) => [x - w / 2 + 0.5, x + w / 2 - 0.9].map((at) => ({ color: STONE, permanent: true, points: box(at, y, at + 0.4, top) }));

/** A lake of gravy behind mashed potatoes, and slices of toast to sail on. The same gravy is needed twice. */
export const gravyBoat = {
  id: 'gravy-boat',
  name: 'Gravy Boat',
  hint: ['Toast floats on gravy. Hop down onto the slice, and then open the dam of mashed potatoes with correction fluid.', 'Up on the shelf, the next slice lies on the dry side. Dig a tunnel through the ground below you, along the floor, and the gravy runs over there.'],
  spawn: { x: 13.4, y: 7.85 },
  exit: { x: 45, y: FAR },
  ink: { whiteout: 36 },
  par: 12,
  brushes: [],
  time: 100,
  bounds: { left: -2, right: 50, bottom: -2, top: 15 },
  water: [{ x: 0, y: LAKE.y, w: LAKE.right }],
  solids: [
    cloth([
      [0, LAKE.floor], [LAKE.right, LAKE.floor], [LAKE.right, BOWL.floor], [BOWL.right, BOWL.floor], [BOWL.right, SHELF.y],
      [SHELF.right, SHELF.y], [SHELF.right, PIT.floor], [PIT.right, PIT.floor], [PIT.right, FAR], [49, FAR],
    ], 22),
    { color: POTATO, superglue: true, points: [[LAKE.right, 0], [DAM.right, 0], [DAM.right - 0.2, 5], [DAM.right, 9], [DAM.right - 0.6, DAM.top], [LAKE.right + 0.4, DAM.top + 0.3], [LAKE.right, DAM.top - 0.7]].map(([x, y]) => ({ x, y })) },
    glued(11.8, 6.4, 15, 7), // the start, which stays dry
    ...legs(17.6, 8, 0, 0.5),
    ...legs(34, 7, 0, 1.2),
  ],
  // Steps in these walls would do without any gravy.
  permanent: [{ x: BOWL.right - 0.1, y: 1.9, w: SHELF.right - BOWL.right + 0.2, h: 6 }, { x: PIT.right - 0.1, y: 0, w: 3, h: FAR + 0.1 }],
  blocks: [toast(17.6, 1.27, 8), toast(34, 1.97, 7)],
  bookmarks: [{ x: 25.5, y: SHELF.y }],
  thorns: [{ points: [{ x: SHELF.right + 0.1, y: 0 }, { x: PIT.right - 0.1, y: 0 }], height: 0.8 }],
  ...indoors(),
};
