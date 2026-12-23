import { STONE } from '../art/palette.js';
import { seamed } from '../core/clip.js';
import { box, clouds, yard } from './shapes.js';

const EARTH = { left: 6, right: 31, top: 0, bottom: -9 };
const FLOOR = -12;
const PIT = { left: 7.5, right: 11.5, bottom: -13.4 }; // with the basket in it
const RIDGE = { x: 18, y: -10.9 }; // keeps the water on the right side of the cave
const DRAIN = { left: 26, right: 27.4, bottom: -17 };
const FIRES = [19.7, 21.6, 23.5];
// Rooms in the earth, from left to right. The one with water lies over the fires.
const ROOMS = [
  { left: 8, right: 10.8, floor: -4, top: -2 },
  { left: 13.3, right: 16.6, floor: -6.2, top: -4.4 },
  { left: 19.8, right: 24, floor: -7.4, top: -5.6, water: -6.1 },
  { left: 23, right: 26.4, floor: -3.6, top: -1.6 },
];
const APPLES = [{ x: 9.4, y: -4 }, { x: 13.75, y: -6.2 }, { x: 24.7, y: -3.6 }];
const RINGS = [box(EARTH.left, EARTH.bottom, EARTH.right, EARTH.top), ...ROOMS.map(({ left, right, floor, top }) => box(left, floor, right, top).reverse())];

/**
 * An ant farm: earth with rooms in it, behind glass. The three apples have to come down into the cave under it, the
 * water has to come down on the fires, and so does the player, by ways of their own making.
 */
export const antFarm = {
  id: 'ant-farm',
  name: 'Ant Farm',
  hint: [
    'An ant farm without ants, so you do the digging. Three apples belong in the basket at the bottom, and there is a pond in the middle.',
    'Dig straight down under the two apples on the left. Give the one on the right a sloping tunnel to the left, over the pond. Open the bottom of the pond to put out the fires, and dig your own way down on the left, two strokes wide.',
  ],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 30, y: FLOOR },
  ink: { black: 45, whiteout: 75 },
  par: 48,
  brushes: ['pen'],
  time: 180,
  bounds: { left: -2, right: 36, bottom: DRAIN.bottom - 0.5, top: 5 },
  water: ROOMS.filter(({ water }) => water).map(({ left, right, water }) => ({ x: left, y: water, w: right - left })),
  fires: FIRES.map((x) => ({ x, y: FLOOR, w: 1.8 })),
  permanent: [{ x: -1, y: DRAIN.bottom - 1, w: 37, h: FLOOR - DRAIN.bottom + 1.05 }],
  solids: [
    yard([
      [-1, 0], [EARTH.left, 0], [EARTH.left, FLOOR], [PIT.left, FLOOR], [PIT.left, PIT.bottom], [PIT.right, PIT.bottom], [PIT.right, FLOOR],
      [RIDGE.x, RIDGE.y], [RIDGE.x + 0.6, FLOOR], [DRAIN.left, FLOOR], [DRAIN.left, DRAIN.bottom], [DRAIN.right, DRAIN.bottom], [DRAIN.right, FLOOR],
      [EARTH.right, FLOOR], [EARTH.right, 0], [35, 0],
    ], 14),
    { color: STONE, superglue: true, rings: RINGS, points: seamed(RINGS) },
  ],
  apples: APPLES.map(({ x, y }) => ({ x, y: y + 0.33, r: 0.32 })),
  basket: { x: (PIT.left + PIT.right) / 2, y: PIT.bottom, w: PIT.right - PIT.left - 0.2, h: 1.4 },
  clouds: clouds([[5, 3.4, 1], [17, 3.8, 1.2], [30, 3.4, 1]]),
};
