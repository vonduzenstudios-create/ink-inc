import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';

const NEAR = 8;
const ISLAND = { left: 27, right: 30, y: 1 };
const FAR = 36;
const TOP = 6.4;
const FLOOR = -7;

/**
 * Everything so far, one after the other: a rope from the beam, one from glue on the other side of the
 * coffee, and from the island a trampoline or ramp up to the exit.
 */
export const jungleGym = {
  id: 'jungle-gym',
  name: 'Jungle Gym',
  hint: ['Coffee eats ropes and lines, so take this in steps. You know a few ways to get up and across.', 'Swing from the purple beam, and then from a rope on glue. A tight line from the island throws you up to the exit.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5, y: TOP },
  ink: { black: 60, glue: 27 },
  par: 34,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 150,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 17 },
  solids: [
    {
      color: GRASS,
      points: land([
        [-1, 0], [NEAR, 0], [NEAR, FLOOR], [ISLAND.left, FLOOR], [ISLAND.left, ISLAND.y], [ISLAND.right, ISLAND.y],
        [ISLAND.right, FLOOR], [FAR, FLOOR], [FAR, TOP], [FAR + 9, TOP],
      ], { sky: 26, bottom: -14 }),
    },
    { color: STONE, superglue: true, points: box(11.5, 9.5, 3, 1.2) },
  ],
  stains: [{ x: 16.6, y: FLOOR, w: 2.6, h: 21 }],
  thorns: [bed(NEAR, ISLAND.left, FLOOR), bed(ISLAND.right, FAR, FLOOR)],
  clouds: [{ x: 4, y: 7, scale: 1.2 }, { x: 23, y: 12.5, scale: 1.3 }, { x: 32, y: 10.5, scale: 1.1 }, { x: 41, y: 13, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
