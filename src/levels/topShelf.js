import { clouds, glued, thornsOn, yard } from './shapes.js';

const LEFT = { edge: 8, top: 5 };
const ISLAND = { left: 17, right: 24 };
const RIGHT = { edge: 32, top: 5 };
const ROOM = 3.6;
const DOORSTEP = 0.7; // the ground rises to the door, and again behind it, so that the apple never lies against the wall
const ROOF = 12.6;
const FLOOR = -5;

/**
 * Two apples for one basket. The second is locked up on the far side, and the key to it is on the roof above. So it goes over with a slide,
 * up on shelves, down again, and back with the apple.
 */
export const topShelf = {
  id: 'top-shelf',
  name: 'Top Shelf',
  hint: ['One apple is right here. The other one is locked up over there, with the door, and the key is on the roof.', 'Glue a slide from each side that ends just above the coffee by the basket. The right one is also your way up. Shelves in glue lead to the roof.'],
  spawn: { x: 1.5, y: LEFT.top + 0.85 },
  exit: { x: 45.2, y: RIGHT.top + DOORSTEP },
  ink: { black: 200, glue: 300 },
  par: 165,
  brushes: ['pen', 'marker'],
  time: 220,
  bounds: { left: -2, right: 48, bottom: FLOOR - 1, top: ROOF + 7 },
  solids: [
    yard([
      [-1, LEFT.top], [LEFT.edge, LEFT.top], [LEFT.edge, FLOOR], [ISLAND.left, FLOOR], [ISLAND.left, 0],
      [ISLAND.right, 0], [ISLAND.right, FLOOR], [RIGHT.edge, FLOOR], [RIGHT.edge, RIGHT.top], [41.6, RIGHT.top], [43.6, RIGHT.top + DOORSTEP], [46.1, RIGHT.top + DOORSTEP], [47, RIGHT.top + 2 * DOORSTEP],
    ], 28),
    glued(38, RIGHT.top + ROOM, 47, ROOF),
  ],
  gates: [{ x: 38.6, y: RIGHT.top, h: ROOM, lock: 'red' }],
  keys: [{ x: 44, y: ROOF + 1, lock: 'red' }],
  apples: [{ x: 5, y: LEFT.top + 0.5, r: 0.5 }, { x: 40.6, y: RIGHT.top + 0.5, r: 0.5 }],
  basket: { x: (ISLAND.left + ISLAND.right) / 2, y: 0, w: 5.4, h: 1.6 },
  bookmarks: [{ x: 35, y: RIGHT.top }],
  stains: [{ x: ISLAND.left - 0.8, y: -0.5, w: ISLAND.right - ISLAND.left + 1.6, h: 2.7 }],
  thorns: [thornsOn(LEFT.edge, ISLAND.left, FLOOR), thornsOn(ISLAND.right, RIGHT.edge, FLOOR)],
  clouds: clouds([[3, 10.6, 1.2], [14, 9.4, 1.3], [26, 11, 1.1], [33.5, 15, 1.2]]),
};
