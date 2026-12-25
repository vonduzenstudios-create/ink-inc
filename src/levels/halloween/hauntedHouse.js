import { STONE } from '../../art/palette.js';
import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { TIMBER, haunted, pumpkin, tray, wall } from './parts.js';

const FRONT = 12;
const BACK = 45;
const HATCH = { left: 15.8, right: 18.4 }; // from the hall into the cellar
const CELLAR = -6;
const DEN = 6; // where the monster sleeps
const ATTIC = 5.6;
const ROOF = 10.8;
const DROP = { left: 13.2, right: 15.4 }; // from the attic into the hall
const STAIRS = 38.6;
const PIT = { left: 28, right: 34 };
const POST = 7;

const floor = (left, right, top, thick = 0.8) => ({ color: TIMBER, points: wall(left, top - thick, right, top).points });
const lamp = (x, y, more) => ({ x, y, w: 0.9, lamp: 'pumpkin', ...more });

/** Front yard, hall, attic and cellar, and something lives in each of them. */
export const hauntedHouse = {
  id: 'the-haunted-house',
  name: 'The Haunted House',
  hint: [
    'Nobody who went in has come out again by the front door. Smash the pumpkin on the shelf to get in. The way out is at the back, through the cellar.',
    'Light both green lanterns to get to the stairs. The blue key is at the far end of the attic, past the spiders, and right above the hatch to the cellar. Down there, run.',
  ],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 54, y: 0 },
  ink: { black: 180 },
  par: 32,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 160,
  theme: haunted({
    dark: 0.9, own: 4.2, bats: 6,
    moon: { x: 4, y: 10.4, r: 2.2 },
    lamps: [{ x: 3, y: 5, r: 14 }, { x: 53, y: 5, r: 12 }, { x: 34, y: ROOF - 1, r: 3.2 }, { x: 24, y: ROOF - 1, r: 3.2 }],
    webs: [{ x: FRONT + 0.8, y: ROOF, r: 2.4 }, { x: BACK, y: ROOF, r: 2.8, way: -1 }, { x: HATCH.right, y: -0.8, r: 1.8 }, { x: STAIRS - 4.6, y: ATTIC - 0.8, r: 1.8, way: -1 }],
    eyes: [{ x: 24, y: 3.6 }, { x: 33, y: 3.8 }, { x: 21.6, y: ROOF - 0.8 }, { x: 37, y: 2.2 }, { x: 24, y: -2.4 }, { x: 31, y: -7.6 }, { x: 41, y: -2 }],
    trees: [{ x: 3.6, y: 0, h: 6.4 }, { x: 50, y: 0, h: 6.6, way: -1 }],
    fences: [{ x: 8.4, y: 0, w: 3 }, { x: 47, y: 0, w: 6 }],
    graves: [{ x: 5.2, y: 0 }, { x: 56, y: 0, h: 1.5 }],
  }),
  bounds: { left: -2, right: 58, bottom: CELLAR - 4, top: ROOF + 3 },
  fires: [lamp(21.6, 0), lamp(27.4, 0, { out: true, lock: 'green' }), lamp(31.4, 2.6, { out: true, lock: 'green' })],
  solids: [
    yard([
      [-1, 0], [HATCH.left, 0], [HATCH.left, -1.2], [DEN, -1.2], [DEN, CELLAR], [PIT.left, CELLAR], [PIT.left, CELLAR - 3], [PIT.right, CELLAR - 3], [PIT.right, CELLAR], [42, CELLAR],
      [42, CELLAR + 2.4], [BACK, CELLAR + 2.4], [BACK, CELLAR + 4.4], [BACK + 2.4, 0], [57, 0],
    ], 26),
    floor(HATCH.right, BACK - 1.4, 0),
    { color: STONE, points: wall(FRONT, 3.2, FRONT + 0.8, 26).points },
    { color: STONE, points: wall(BACK - 0.8, 0, BACK, 26).points },
    floor(FRONT + 0.8, DROP.left, ATTIC),
    floor(DROP.right, STAIRS, ATTIC),
    floor(FRONT + 0.8, BACK - 0.8, ROOF + 0.8),
    { ...floor(30, 33, 2.6, 0.5), superglue: true },
    { color: STONE, points: wall(35, 2.6, 35.8, ATTIC - 0.8).points },
    { color: STONE, points: wall(41.4, 0, BACK - 0.8, 2.8).points },
    wall(16.4, -3.4, 17.5, -3, STONE), // a step back up, for whoever falls through the hatch without the key
    tray(POST - 1, 3.3, POST + 1, 3.9, POST, STONE),
  ],
  gates: [{ x: FRONT + 0.4, y: 0, h: 3.2, lock: 'red' }, { x: 35.4, y: 0, h: 2.6, lock: 'green' }, { x: HATCH.right + 0.7, y: CELLAR, h: 5.2, lock: 'blue' }],
  keys: [{ x: 17, y: ATTIC + 1, lock: 'blue' }],
  balls: [pumpkin(POST, 3.78, 0.6, { lock: 'red' })],
  spooks: [
    { kind: 'ghost', x: 24.4, y: 3.8, hunts: true, speed: 2.8, wakes: 7, room: [FRONT, 0, STAIRS, ATTIC - 1] },
    { kind: 'spider', x: 33.4, y: ROOF - 0.7, path: [[33.4, ATTIC + 0.7]], speed: 2.8, hang: ROOF },
    { kind: 'spider', x: 27.4, y: ROOF - 0.7, path: [[27.4, ATTIC + 0.7]], speed: 3.2, phase: 0.4, hang: ROOF },
    { kind: 'spider', x: 21.2, y: ROOF - 0.7, path: [[21.2, ATTIC + 0.7]], speed: 3.6, phase: 0.7, hang: ROOF },
    { kind: 'monster', x: 8.6, y: CELLAR + 2.1, r: 2.2, from: 21.4, speed: 4.8, path: [[42, CELLAR + 2.1], [48, 2]] },
  ],
  bookmarks: [{ x: 19.4, y: 0 }, { x: 40.6, y: 0 }, { x: 14.4, y: 0 }],
  thorns: [bed(PIT.left, PIT.right, CELLAR - 3)],
};
