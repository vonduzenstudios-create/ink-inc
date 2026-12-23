import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, glued, yard } from './shapes.js';

const WIDE = 15;
const RED = 8; // the ledge with the red key
const ROOM = { left: 11.4, right: 22, floor: 13, h: 3 };
const LAMP = 21;
const SKY = 34;

/** Three storeys up a tower with nothing to stand on in between. The key on one side opens the room on the other, and that has the key for the top. */
export const lighthouse = {
  id: 'lighthouse',
  name: 'Lighthouse',
  hint: ['All the way up, with a stop on every floor. Shelves in glue will get you from one to the next.', 'The red key is on the left ledge. It opens the room on the right with the blue key, and that opens the top. Two thick dabs hold a shelf while you climb on.'],
  spawn: { x: 1, y: 0.85 },
  exit: { x: 0.8, y: LAMP },
  ink: { black: 120, glue: 210 },
  par: 110,
  brushes: ['pen', 'marker'],
  time: 170,
  bounds: { left: -2, right: ROOM.right + 1, bottom: -1.5, top: LAMP + 7 },
  solids: [
    yard([[-1, 0], [WIDE, 0]], ROOM.floor),
    { color: STONE, points: box(ROOM.right, ROOM.floor, ROOM.right + 8, SKY) },
    { color: STONE, points: box(-9, ROOM.floor, -1, SKY) },
    glued(ROOM.left, ROOM.floor - 1.6, ROOM.right, ROOM.floor),
    glued(WIDE, ROOM.floor + ROOM.h, ROOM.right, SKY),
    glued(ROOM.left + 0.6, ROOM.floor + ROOM.h, WIDE, ROOM.floor + ROOM.h + 0.8),
    { ...glued(-1, RED - 0.6, 3.4, RED), color: WOOD },
    glued(-1, LAMP - 3.2, 4.6, LAMP),
    glued(2.6, LAMP + 2.8, 4.6, SKY),
  ],
  gates: [
    { x: 14.2, y: ROOM.floor, h: ROOM.h, lock: 'red' },
    { x: 3.6, y: LAMP, h: 2.8, lock: 'blue' },
  ],
  keys: [{ x: 0.6, y: RED + 1, lock: 'red' }, { x: 20, y: ROOM.floor + 1, lock: 'blue' }],
  stains: [{ x: 3.4, y: -0.5, w: WIDE - 3.4, h: 2.4 }],
  clouds: clouds([[6, 6.4, 1], [8.5, 12.4, 1.1], [9.5, 25, 1.3]]),
};
