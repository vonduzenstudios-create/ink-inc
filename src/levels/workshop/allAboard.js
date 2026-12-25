import { APPLE, DOOR, GRASS } from '../../art/palette.js';
import { bricks } from '../toys.js';
import { glued, thornsOn, yard } from '../shapes.js';
import { BLUE, indoors, lightsAcross } from './look.js';

const PIT = { left: 26, right: 31, floor: -5 };
const NAILS = { left: 36, right: 60 };
const WALL = 63;

/** A toy train that has to be wound up, a bridge for it, and a ride over the thorns that ends in a wall of toy bricks. */
export const allAboard = {
  id: 'all-aboard',
  name: 'All Aboard',
  hint: ['Nobody can walk or draw over all those thorns. The toy train goes that way, but somebody lost the key that winds it up.', 'Bridge the pit for the train with a marker line. Get the red key from the shelf, then climb into the green wagon and hold on.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 85, y: 0 },
  ink: { black: 180 },
  par: 60,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -2, right: 88, bottom: PIT.floor - 1, top: 13 },
  solids: [
    yard([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [87, 0]], 22),
    glued(8, 4.4, 12, 5),
  ],
  keys: [{ x: 10.6, y: 6, lock: 'red' }],
  trains: [{ x: 21, y: 0, wagons: 1, speed: 6.5, lock: 'red', to: 70 }],
  rails: [{ x: 12.5, y: 0, w: PIT.left - 12.5 }, { x: PIT.right, y: 0, w: 72 - PIT.right }],
  blocks: bricks(WALL, 0, 2, 7, { w: 1.2, h: 0.6, density: 9, colors: [APPLE, DOOR, BLUE, GRASS] }),
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor), { points: [{ x: NAILS.left, y: 0 }, { x: NAILS.right, y: 0 }], height: 0.6 }],
  stains: [{ x: NAILS.left - 0.5, y: -0.4, w: NAILS.right - NAILS.left + 1, h: 13 }],
  ...indoors(lightsAcross(0, 86, 10.6)),
};
