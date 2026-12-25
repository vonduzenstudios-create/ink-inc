import { yard } from '../shapes.js';
import { BRICK, PLASTER, SLATE, eve, present, wall, windows } from './houses.js';

const NEXT_DOOR = { right: 2.7, roof: 5.8 };
const HOUSE = { left: 8, right: 33.5, floor: 4.7, attic: 8.5, roof: 9.1 };
const FLUE = { x: 28, w: 2.2, bottom: 2.3 };
const STAIRS = { left: 17.5, right: 22.4, step: 19.3 }; // the hole in the floor, and how far the cupboard under it reaches
const SACK = { left: 19.8, right: 22.8, floor: -1.5 };
const BEDROOM = 14; // its door
const SLAB = 0.5;

/** A whole house to get into. The front door is locked, so there is only one way in on Christmas Eve. */
export const bigHouse = {
  id: 'full-house',
  name: 'Full House',
  hint: ['Two presents, one sack, and a front door that is locked. So how do you get in?', 'Hop over to the neighbors, and draw a line to the roof. Put out the fire before you go down, and look for the two keys inside.'],
  spawn: { x: 3.2, y: 0.85 },
  exit: { x: 4.8, y: 0 },
  ink: { black: 40, watercolor: 12 },
  par: 20,
  brushes: ['pen'],
  time: 170,
  holiday: eve([18, 14.5], [[[2, 8.4], [HOUSE.left, 8.6]]]),
  bounds: { left: -2, right: 36, bottom: SACK.floor - 1, top: 18 },
  bookmarks: [{ x: 25.6, y: 0 }],
  fires: [{ x: FLUE.x + FLUE.w / 2, y: 0.02, w: 1.4 }],
  gates: [
    { x: HOUSE.left + 0.3, y: 0, h: 2.5, lock: 'blue' },
    { x: BEDROOM + 0.3, y: HOUSE.floor, h: 2.4, lock: 'red' },
  ],
  keys: [
    { x: FLUE.x + FLUE.w + 1.7, y: 6.3, lock: 'blue' },
    { x: 25.4, y: HOUSE.floor + 1, lock: 'red' },
  ],
  solids: [
    { ...yard([[-1, 0], [SACK.left, 0], [SACK.left, SACK.floor], [SACK.right, SACK.floor], [SACK.right, 0], [35, 0]], 26), color: BRICK },
    wall(-1, 0, NEXT_DOOR.right, NEXT_DOOR.roof - SLAB, PLASTER),
    wall(-1, NEXT_DOOR.roof - SLAB, NEXT_DOOR.right + 0.3, NEXT_DOOR.roof, SLATE),
    // The front, with a balcony over the door.
    wall(HOUSE.left - 1.9, 2.5, HOUSE.left, 3, SLATE),
    wall(HOUSE.left, 2.5, HOUSE.left + 0.6, HOUSE.attic),
    // Upstairs, and the cupboard to climb up on.
    wall(HOUSE.left + 0.6, HOUSE.floor - SLAB, STAIRS.left, HOUSE.floor, PLASTER),
    wall(STAIRS.right, HOUSE.floor - SLAB, FLUE.x - 0.5, HOUSE.floor, PLASTER),
    wall(STAIRS.left, 0, STAIRS.step, 1.9, 0xb98a55),
    wall(BEDROOM, HOUSE.floor + 2.4, BEDROOM + 0.6, HOUSE.attic, PLASTER),
    // The chimney goes down through all of it.
    wall(FLUE.x - 0.5, FLUE.bottom, FLUE.x, HOUSE.attic),
    wall(FLUE.x + FLUE.w, FLUE.bottom, FLUE.x + FLUE.w + 0.5, HOUSE.roof + 1.5),
    wall(HOUSE.right - 0.5, 0, HOUSE.right, HOUSE.attic),
    // The roof.
    wall(HOUSE.left - 0.6, HOUSE.attic, FLUE.x, HOUSE.roof, SLATE),
    wall(FLUE.x + FLUE.w + 0.5, HOUSE.attic, HOUSE.right + 0.6, HOUSE.roof, SLATE),
  ],
  apples: [present(14, HOUSE.roof, 1, { r: 0.45 }), present(11.4, HOUSE.floor, 0, { r: 0.45 })],
  basket: { x: (SACK.left + SACK.right) / 2, y: SACK.floor, w: 2.6, h: 1.3, sack: true },
  rooms: [{ x: HOUSE.left, y: 0, w: HOUSE.right - HOUSE.left, h: HOUSE.attic }],
  windows: windows([10.4, 13.6], [2.2], { h: 1.2 }).concat(windows([10], [6.9], { h: 1.2 })),
  trees: [{ x: 24.6, y: 0, h: 3.9 }],
};
