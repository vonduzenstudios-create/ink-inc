import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';

const PIVOT = 10.8;
const PIT = { left: 5.4, right: 9.6, y: -4 };
const NEAR = 11.8;
const FAR = 18.6;
const FLOOR = -7;

/** A plank hangs down into the gap, and its short end points up over a pit. A bucket of water on a rope pulls that end down. */
export const tippingPoint = {
  id: 'tipping-point',
  name: 'Tipping Point',
  hint: ['If something heavy hung from the high end of the plank, the other end would come up. There isn’t enough ink for a weight, but water is heavy too.', 'Tie a short rope to the high end of the plank and draw a big open bucket at the bottom of it. Then fill the bucket with water.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: 0.9 },
  ink: { black: 27, watercolor: 45 },
  par: 24,
  brushes: ['fineTip', 'pen'],
  time: 100,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 12 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [PIT.left, 0], [PIT.left, PIT.y], [PIT.right, PIT.y], [PIT.right, 0], [NEAR, 0], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0.9], [FAR + 11, 0.9]], { sky: 20, bottom: -14 }) },
    { color: STONE, superglue: true, points: box(FAR - 0.9, 1.25, 1.6, 0.6) },
  ],
  seesaws: [{ x: PIVOT, y: 0, height: 0.9, left: 3.6, right: 7.4, angle: -0.6 }],
  stains: [{ x: NEAR + 1.6, y: FLOOR, w: 3, h: 19 }],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: [{ x: 3, y: 7.5, scale: 1.2 }, { x: 18.5, y: 8.5, scale: 1.2 }, { x: 26, y: 7, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
