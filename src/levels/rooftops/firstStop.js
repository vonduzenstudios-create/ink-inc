import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { BRICK, SLATE, chimney, eve, present, wall, windows } from './houses.js';

const HIGH = 6.7;
const ALLEY = { left: 8, right: 11.8, floor: -4 };
const GUTTER = 7; // a step down at the edge, where the end of a line lies flush with the roof
const FLUE = { x: 14.2, w: 2.2, top: 4 };
const ROOF = 3.4;
const EAVE = 4.6; // of the next house. Its roof leads down to the chimney
const ROOM = { floor: -2.6, top: 2.4 };
const RIGHT = 28;

/** The first chimney of the night. A present slides, so all it needs is a slope from one roof to the next. */
export const firstStop = {
  id: 'first-stop',
  name: 'First Stop',
  hint: ['The sack by the fireplace is still empty. Presents are slippery, and that chimney is lower than this roof.', 'Draw a line from the gutter of this roof down to the roof next door. Then push the present onto it, and go down the chimney after it.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: 25.4, y: ROOM.floor },
  ink: { black: 45 },
  par: 16,
  brushes: ['pen'],
  time: 60,
  holiday: eve([22.5, 9.5], [[[-1, 11.5], [6, 12.5], [14, 11.6], [21, 12.8], [28, 11.8]]]),
  bounds: { left: -2, right: RIGHT + 1, bottom: ALLEY.floor - 1, top: 17 },
  solids: [
    { ...yard([[-1, HIGH], [GUTTER, HIGH], [GUTTER, HIGH - 0.25], [ALLEY.left, HIGH - 0.25], [ALLEY.left, ALLEY.floor], [ALLEY.right, ALLEY.floor], [ALLEY.right, ROOM.floor], [RIGHT, ROOM.floor]], 26), color: BRICK },
    // The house next door, cut open: its roof, with a hole for the chimney, and its walls.
    wall(ALLEY.right, ROOM.floor, ALLEY.right + 0.7, ROOF, SLATE),
    { color: SLATE, superglue: true, points: [{ x: ALLEY.right, y: ROOM.top }, { x: FLUE.x, y: ROOM.top }, { x: FLUE.x, y: FLUE.top }, { x: ALLEY.right, y: EAVE }] },
    wall(FLUE.x + FLUE.w, ROOM.top, RIGHT, ROOF, SLATE),
    ...chimney(FLUE.x, FLUE.w, 0.6, FLUE.top, { back: 2 }),
  ],
  apples: [present(5.5, HIGH)],
  basket: { x: FLUE.x + FLUE.w / 2, y: ROOM.floor, w: 2.4, h: 1.5, sack: true },
  windows: windows([1.5, 5], [4, 0.6]),
  rooms: [{ x: ALLEY.right, y: ROOM.floor, w: RIGHT - ALLEY.right, h: ROOM.top - ROOM.floor }],
  trees: [{ x: 21, y: ROOM.floor, h: 4.6 }],
  thorns: [bed(ALLEY.left, ALLEY.right, ALLEY.floor)],
};
