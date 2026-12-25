import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, glued, yard } from './shapes.js';

const CHURCH = { left: -1, right: 10.2, door: 2.8 };
const HOUSE = { left: 19, right: 27, floor: 5.2, thick: 0.7 };
const SHED = { left: 40, right: 45.4, roof: 3, wall: 0.7 };
const WELL = { left: 52, right: 54.25, floor: -4.8 };
const RIGHT = 61;

/** A village at night, to explore. Its church is locked three times, and there is a key in the attic, in the shed and in the well. */
export const silentNight = {
  id: 'silent-night',
  name: 'Silent Night',
  hint: [
    'The whole village is asleep, and the church is locked three times. Somebody must have the keys.',
    'Draw a slope up to the attic for the red key. Tie a rope from the bonfire to the shed door for the blue one. Erase the lid of the well for the green one, and jump from wall to wall to get out.',
  ],
  spawn: { x: 13, y: 0.85 },
  exit: { x: 2.4, y: 0 },
  ink: { black: 150, whiteout: 12 },
  par: 52,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 160,
  bounds: { left: -2, right: RIGHT + 1, bottom: WELL.floor - 1, top: 13 },
  holiday: { snow: 0.25, night: true, moon: { x: 39.6, y: 10.8, r: 1.3 }, lights: [[[10.4, 5], [HOUSE.left - 0.8, 7.9]], [[HOUSE.right + 0.6, 8.3], [33.5, 6], [SHED.left, 3.4]]] },
  trees: [{ x: 31.2, y: 0, h: 5.4 }, { x: 49, y: 0, h: 4.4 }, { x: 58.6, y: 0, h: 6 }],
  fires: [{ x: 35.6, y: 0, w: 1.4 }],
  solids: [
    yard([[-1, 0], [WELL.left, 0], [WELL.left, WELL.floor], [WELL.right, WELL.floor], [WELL.right, 0], [RIGHT, 0]], 22),
    // The church, with a steeple.
    {
      color: STONE, superglue: true, permanent: true,
      points: [[CHURCH.left, CHURCH.door], [CHURCH.right, CHURCH.door], [CHURCH.right, 5], [6.4, 6.6], [6.4, 7.6], [4.7, 11.4], [3, 7.6], [3, 6.4], [CHURCH.left, 5.6]].map(([x, y]) => ({ x, y })),
    },
    // The attic, open on both sides, so that nobody gets locked in by their own slope.
    glued(HOUSE.left, HOUSE.floor - HOUSE.thick, HOUSE.right, HOUSE.floor),
    {
      color: STONE, superglue: true,
      points: [[HOUSE.left - 0.8, 7.9], [HOUSE.left, 7.9], [HOUSE.left, 8.2], [23, 10], [HOUSE.right, 8.2], [HOUSE.right + 0.6, 8.5], [23, 10.9], [HOUSE.left - 0.8, 8.6]].map(([x, y]) => ({ x, y })),
    },
    // The shed.
    { color: STONE, permanent: true, points: box(SHED.right - SHED.wall, 0, SHED.right, SHED.roof - SHED.wall) },
    { color: STONE, superglue: true, permanent: true, points: box(SHED.left, SHED.roof - SHED.wall, SHED.right, SHED.roof) },
    // The lid of the well.
    glued(WELL.left - 0.6, 0, WELL.right + 0.6, 0.6),
  ],
  blocks: [{ x: SHED.left + 0.7, y: 1.12, w: 1.1, h: 2.2, density: 150, color: WOOD, burns: true }],
  gates: [[8.9, 'red'], [7.5, 'blue'], [6.1, 'green']].map(([x, lock]) => ({ x, y: 0, h: CHURCH.door, lock })),
  keys: [
    { x: HOUSE.left + 2.6, y: HOUSE.floor + 1, lock: 'red' },
    { x: SHED.right - 1.5, y: 1, lock: 'blue' },
    { x: (WELL.left + WELL.right) / 2, y: WELL.floor + 1, lock: 'green' },
  ],
  clouds: clouds([[14.6, 9.4, 1.1], [33, 9.8, 1.3], [46, 8.6, 1.1], [54, 10.2, 1.2]]),
};
