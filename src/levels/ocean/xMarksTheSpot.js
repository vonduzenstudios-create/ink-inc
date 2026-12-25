import { box, clouds } from '../shapes.js';
import { bricks, heap } from '../toys.js';
import { PLANK, SAND, coast, gem, gun, plank } from './shore.js';

const HIGH = 6;
const FORT = 45;
const { cannon, ball } = gun(34, HIGH, 0.12, { power: 20 });
const SPOT = { left: 86.4, right: 89.6 };
const CAVE = { left: 81, right: 103, top: 2, y: -4 };

/** The whole treasure hunt: a whale, a fort, a lagoon with a key, and a cross in the sand. */
export const xMarksTheSpot = {
  id: 'x-marks-the-spot',
  name: 'X Marks the Spot',
  hint: ['The map says: over the whale, through the fort, into the lagoon, and then dig.', 'Ride the spout, fire the cannon at the fort, take the helmet and fetch the blue key from its box in the lagoon. Then erase the sand under the X.'],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 99, y: CAVE.y },
  ink: { black: 45, whiteout: 24 },
  par: 15,
  brushes: ['fineTip', 'pen'],
  time: 180,
  theme: { name: 'ocean', sun: { x: 50, y: 16.6 }, gulls: 5, palms: [{ x: 11.6, y: 0, h: 5 }, { x: 41.6, y: HIGH, h: 5 }, { x: 79.6, y: HIGH, h: 5.2 }, { x: 93, y: HIGH, h: 5.6 }, { x: 104, y: HIGH, h: 4.8, lean: -0.8 }], cross: { x: (SPOT.left + SPOT.right) / 2, y: HIGH - 0.3 }, trail: [[2, 2.4], [14, 3], [24, 8.6], [44, 14], [60, 9], [66, 3], [74, 8.4], [83, 10], [88, 7.6]] },
  bounds: { left: -2, right: 109, bottom: -10, top: 19 },
  bookmarks: [{ x: 30.4, y: HIGH }, { x: 53, y: HIGH }, { x: 78, y: HIGH }],
  water: [{ x: 14, y: -2.6, w: 15 }, { x: 56, y: 4.8, w: 21 }],
  whales: [{ x: 20.6, y: -0.7, w: 9.6, deep: 5, up: 5, down: 2, spout: 28 }],
  fires: [{ x: 32.2, y: HIGH, w: 0.9 }],
  cannons: [cannon],
  balls: [ball, ...heap(SPOT.left + 0.35, 3.85, 5, 3, 0.28, [0xf2b632]).map((coin) => ({ ...coin, kind: 'coin' }))],
  helmets: [{ x: 55, y: HIGH + 1.2 }],
  blocks: [...bricks(FORT, HIGH, 2, 7, { w: 1.15, h: 0.78, density: 12, colors: PLANK, costume: 'boards' })],
  solids: [
    { ...coast([
      [-1, 0], [15.4, 0], [15.4, -9], [28, -9], [28, HIGH], [57, HIGH], [57, -3], [61, -5], [72, -5], [76, -2], [76, HIGH],
      [SPOT.left, HIGH], [SPOT.left, CAVE.top], [CAVE.left, CAVE.top], [CAVE.left, CAVE.y], [CAVE.right, CAVE.y], [CAVE.right, CAVE.top], [SPOT.right, CAVE.top], [SPOT.right, HIGH], [108, HIGH],
    ], 30), permanent: true },
    { color: SAND, superglue: true, points: box(SPOT.left, HIGH - 0.6, SPOT.right, HIGH) },
    { color: SAND, superglue: true, points: box(SPOT.left, CAVE.top, SPOT.right, CAVE.top + 0.6) },
    // The box around the blue key.
    plank(65, -4.6, 68, -4.1),
    plank(65, -4.1, 65.5, -1.9),
    plank(67.5, -4.1, 68, -1.9),
    plank(65, -1.9, 68, -1.4),
  ],
  keys: [{ x: 66.5, y: -3, lock: 'blue' }],
  gates: [{ x: 81.4, y: HIGH, h: 4, lock: 'blue' }],
  apples: [gem(88, CAVE.top + 0.6, 0, 0.55)],
  basket: { x: 88, y: CAVE.y, w: 4.6, h: 1.4, chest: true },
  clouds: clouds([[4, 11, 1.2], [18, 14, 1.4], [40, 15, 1.3], [64, 13, 1.3], [84, 14.5, 1.3], [101, 13, 1.2]]),
};
