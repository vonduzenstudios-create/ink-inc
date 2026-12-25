import { yard } from '../shapes.js';
import { PUMPKIN, dip, haunted, pumpkin, tray, wall } from './parts.js';

const ATTIC = { left: 14.6, right: 19.4, y: 4.9 };
const WELL = { left: 24, right: 26.6, floor: -3.6 };
const GATE = 32;
const HEAP = 55.2;
const HILL = 3.4;
const PATCH = { left: 53, floor: -5 };
const GIANT = 1.45;
const POCKET = { left: 62, right: 65.3, y: PATCH.floor - 2.2 }; // where the giant comes to rest, so that it isn't in the way of the exit

/** Three pumpkins have to burst, and each of them lies somewhere else. Behind the gate there is one that does the smashing. */
export const pumpkinSmash = {
  id: 'pumpkin-smash',
  name: 'Pumpkin Smash',
  hint: ['The three pumpkins with a red dot have to burst before the red gate opens. They don’t like falling, or anything heavy that falls on them.', 'Draw a circle in the air and fill it with the bucket before you let it drop. The pumpkin on the shelf only needs a push. For that, draw a ramp up to it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 69.5, y: PATCH.floor + 1.6 },
  ink: { black: 105 },
  par: 34,
  brushes: ['pen', 'marker'],
  time: 90,
  theme: haunted({
    moon: { x: 27, y: 10.4, r: 2.2 },
    trees: [{ x: 4.4, y: 0, h: 6.4 }, { x: 21.6, y: 0, h: 5.4, way: -1 }, { x: 38.8, y: 2.6, h: 6 }, { x: 67, y: PATCH.floor + 1.6, h: 6.4, way: -1 }],
    fences: [{ x: 9.6, y: 0, w: 4 }, { x: 27.4, y: 0, w: 3.6 }, { x: 53.4, y: PATCH.floor, w: 8 }],
    mist: 1.3,
  }),
  bounds: { left: -2, right: 73, bottom: POCKET.y - 1, top: 14 },
  solids: [
    yard([
      [-1, 0], ...dip(8, 0), [WELL.left, 0], [WELL.left, WELL.floor], ...dip(25.3, WELL.floor), [WELL.right, WELL.floor], [WELL.right, 0], [34.5, 0], [37, 0.6],
      [38.2, 2.2], [39.5, HILL], [43.6, HILL], [44.6, HILL - 0.2], [PATCH.left, PATCH.floor + 0.4], [HEAP - 0.7, PATCH.floor + 0.3], [HEAP - 0.3, PATCH.floor], [HEAP + 4.7, PATCH.floor], [HEAP + 5.1, PATCH.floor + 0.3], [HEAP + 5.8, PATCH.floor], [POCKET.left, PATCH.floor], [POCKET.left + 0.4, POCKET.y], [POCKET.right, POCKET.y], [POCKET.right, PATCH.floor + 1.6], [72, PATCH.floor + 1.6],
    ], 24),
    tray(ATTIC.left, ATTIC.y - 0.6, ATTIC.right, ATTIC.y, 17.4),
    wall(ATTIC.left - 0.4, ATTIC.y + 2.5, ATTIC.right + 0.4, ATTIC.y + 3.1),
    wall(GATE - 0.6, 3.4, GATE + 0.6, 24),
  ],
  gates: [{ x: GATE, y: 0, h: 3.4, lock: 'red' }],
  boulders: [{ x: 41.6, y: HILL + GIANT + 0.02, r: GIANT, color: PUMPKIN, costume: 'pumpkin' }],
  balls: [
    pumpkin(8, -0.12, 0.62, { lock: 'red' }),
    pumpkin(17.4, ATTIC.y - 0.12, 0.62, { lock: 'red' }),
    pumpkin(25.3, WELL.floor - 0.12, 0.62, { lock: 'red' }),
    // A heap in which each lies in the hollow between two others.
    ...[0, 1, 2, 3, 4].map((i) => pumpkin(HEAP + i * 1.1, PATCH.floor, 0.55, { smash: 4.5 })),
    ...[0, 1, 2, 3].map((i) => pumpkin(HEAP + 0.55 + i * 1.1, PATCH.floor + 0.94, 0.5, { smash: 4.5 })),
    ...[0, 1, 2].map((i) => pumpkin(HEAP + 1.1 + i * 1.1, PATCH.floor + 1.78, 0.5, { smash: 4.5 })),
  ],
};
