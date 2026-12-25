import { STONE } from '../../art/palette.js';
import { glued, thornsOn } from '../shapes.js';
import { field, FRUITS, horn, outside } from './look.js';

const MOUTH = { x: 12.5, y: 7.6, size: 0.85 };
const PIT = { left: 14, right: 25, floor: -4 };
const SHELVES = [[15, 5.9], [22.4, 3.9]]; // which hang over the pit, for the slide to lie on
const BASKET = { x: 30.5, w: 6.4, h: 2.4 };
const PLACES = [[11.343, 8.434], [11.07, 9.433], [10.339, 8.691], [10.065, 9.691], [9.336, 8.949], [9.06, 9.949], [8.332, 9.207], [7.328, 9.465]]; // where the fruit lies still
const COSTUMES = ['pumpkin', 'fruit', 'fruit', 'pumpkin', 'fruit'];

/** A horn full of fruit that all has to end up in a basket, a long way off. */
export const hornOfPlenty = {
  id: 'horn-of-plenty',
  name: 'Horn of Plenty',
  hint: ['All the fruit belongs in the basket. Once the purple stone in the horn is gone, it comes rolling out, and there is a pit in the way.', 'Draw a long slide from under the mouth of the horn, over both small shelves, to the rim of the basket, and dab glue on it. A stone hangs in the way, which can be cut too.'],
  spawn: { x: 6, y: 0.85 },
  exit: { x: 1.5, y: 0 },
  ink: { black: 120, glue: 48, whiteout: 18 },
  par: 60,
  brushes: ['pen', 'marker'],
  time: 100,
  bounds: { left: -2, right: 38, bottom: PIT.floor - 1, top: 16 },
  solids: [
    field([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [37, 0]], 26),
    ...SHELVES.map(([x, y]) => ({ ...glued(x, y - 0.6, x + 0.9, y), permanent: true })),
    ...horn(MOUTH.x, MOUTH.y, MOUTH.size),
    { ...glued(18.4, 3.7, 20, 7.9), color: STONE },
  ],
  apples: PLACES.map(([x, y], i) => ({ x, y, r: 0.52, bauble: true, density: 14, color: FRUITS[i % 5], costume: COSTUMES[i % 5] })),
  basket: { x: BASKET.x, y: 0, w: BASKET.w, h: BASKET.h },
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  ...outside([24, 12.5, 1.3], [33, 10.2, 1.2]),
};
