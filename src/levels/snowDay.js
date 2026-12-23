import { GRASS, STONE } from '../art/palette.js';
import { bed, land } from './land.js';
import { clouds } from './parts.js';
import { cans, heap } from './toys.js';

const ROOF = { left: 2.6, right: 13, high: 7.6, low: 6.2, thick: 0.6 };
const DAM = { x: 13, w: 0.8, top: 11.4 };
const PIT = { left: 23, right: 30.5, floor: -3.4 };
const SLOPE = 13;
const SNOW = [0xffffff, 0xeaf3fb, 0xd9eaf7];

/** Snow lies on a roof behind a wall. Without that wall it all comes down, takes the cans with it and fills the pit. */
export const snowDay = {
  id: 'snow-day',
  name: 'Snow Day',
  hint: ['You have nothing to draw with today, only correction fluid. What is holding all that snow back?', 'Erase the purple wall at the end of the roof, near its foot. Then let the snow do the work.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: PIT.right + 7, y: 0 },
  ink: { whiteout: 12 },
  par: 5,
  brushes: [],
  time: 60,
  bounds: { left: -2, right: PIT.right + 12, bottom: PIT.floor - 1, top: 15 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [SLOPE, 0], [PIT.left - 2.4, -1.4], [PIT.left, -1.4], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [PIT.right + 11, 0]], { sky: 24, bottom: -11 }) },
    { color: STONE, superglue: true, permanent: true, points: [{ x: ROOF.left, y: ROOF.high - ROOF.thick }, { x: ROOF.right, y: ROOF.low - ROOF.thick }, { x: ROOF.right, y: ROOF.low }, { x: ROOF.left + 0.7, y: ROOF.high }, { x: ROOF.left + 0.7, y: DAM.top + 1 }, { x: ROOF.left, y: DAM.top + 1 }] },
    { color: STONE, superglue: true, points: [{ x: DAM.x, y: ROOF.low - ROOF.thick }, { x: DAM.x + DAM.w, y: ROOF.low - ROOF.thick }, { x: DAM.x + DAM.w, y: DAM.top }, { x: DAM.x, y: DAM.top }] },
  ],
  blocks: cans(PIT.left - 1.6, -1.4, 4),
  balls: heap(ROOF.left + 0.8, ROOF.high + 0.05, 10, 5, 0.48, SNOW),
  thorns: [bed(PIT.left, PIT.right, PIT.floor, 0.8)],
  clouds: clouds([19, 11.5, 1.4], [27, 8.5, 1.1], [36, 10.5, 1.3]),
};
