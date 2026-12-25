import { yard } from '../shapes.js';
import { bed } from '../land.js';
import { PLASTER, SLATE, eve, present, wall, windows } from './houses.js';

const FLUE = { w: 6.6, bottom: 2.8, top: 15.4 };
const SHELVES = [12.6, 10, 7.4, 4.8]; // the first starts at the left wall, the next at the right one, and so on
const LONG = 4.3;
const HOLE = { left: 9, right: 11.2, floor: -4 };
const LIP = 0.6; // on each side of the hole, a little lower, so that a line lies level with the floor
const SACK = { left: 14, right: 17, floor: -1.8 };
const BACK = 1; // the floor behind the sack is higher, so that nothing flies past it
const ROOM = { left: -6, right: 21.5, top: 8 };

/** Three presents in a zigzag chimney. Tipping the page brings them down, and past an open cellar. */
export const crookedChimney = {
  id: 'crooked-chimney',
  name: 'Crooked Chimney',
  hint: ['Whoever built this chimney had a bit too much eggnog. The presents are stuck, and somebody left the cellar open.', 'Draw a line over the hole in the floor first. Then tip the page to one side and the other with Q and E, all the way down.'],
  spawn: { x: 7.2, y: 0.85 },
  exit: { x: 19.6, y: BACK },
  ink: { black: 15 },
  par: 9,
  brushes: ['pen'],
  tilt: true,
  time: 80,
  holiday: eve([15, 13.5]),
  bounds: { left: ROOM.left - 1, right: ROOM.right + 1, bottom: HOLE.floor - 1, top: 18 },
  solids: [
    {
      ...yard([[ROOM.left, 0], [HOLE.left - LIP, 0], [HOLE.left - LIP, -0.24], [HOLE.left, -0.24], [HOLE.left, HOLE.floor], [HOLE.right, HOLE.floor], [HOLE.right, -0.24], [HOLE.right + LIP, -0.24], [HOLE.right + LIP, 0], [SACK.left, 0], [SACK.left, SACK.floor], [SACK.right, SACK.floor], [SACK.right, BACK], [ROOM.right, BACK]], 26),
      color: PLASTER,
    },
    wall(-0.6, FLUE.bottom, 0, FLUE.top),
    wall(FLUE.w, FLUE.bottom, FLUE.w + 0.6, FLUE.top),
    ...SHELVES.map((y, i) => (i % 2 ? wall(FLUE.w - LONG, y - 0.4, FLUE.w, y) : wall(0, y - 0.4, LONG, y))),
    wall(ROOM.left, ROOM.top, -0.6, ROOM.top + 0.8, SLATE),
    wall(FLUE.w + 0.6, ROOM.top, ROOM.right, ROOM.top + 0.8, SLATE),
  ],
  apples: [0, 1, 2].map((i) => present(0.8 + i * 1.25, SHELVES[0], i, { r: 0.45 })),
  basket: { x: (SACK.left + SACK.right) / 2, y: SACK.floor, w: 2.6, h: 1.6, sack: true },
  rooms: [{ x: ROOM.left, y: 0, w: ROOM.right - ROOM.left, h: ROOM.top }, { x: 0, y: ROOM.top, w: FLUE.w, h: FLUE.top - ROOM.top }],
  windows: windows([-3.2, 10, 13], [4.2]),
  trees: [{ x: -3.4, y: 0, h: 5.6 }],
  thorns: [bed(HOLE.left, HOLE.right, HOLE.floor)],
};
