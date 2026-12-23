import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { box, land, ramp } from './land.js';

const LOW = 8;
const HIGH = 17;
const BASKET = { x: 15.4, y: -1.6, w: 2.8 };

/**
 * Two apples on islands in the sky, and the way out on a third one, higher up. A balloon goes up to the first
 * island, a rope across to the second. Both apples go down to the basket, and another balloon goes to the top.
 */
export const skyIslands = {
  id: 'sky-islands',
  name: 'Sky Islands',
  hint: ['Two apples up there, and the basket down here. The door is higher still. Plan the trip before you take off.', 'Ride a balloon up to the left island and push its apple off. Tie a long rope over to the right island, do the same there, and fly on from that one.'],
  spawn: { x: 11, y: 1.2 },
  exit: { x: 11.4, y: HIGH },
  ink: { black: 120, helium: 54 },
  par: 80,
  brushes: ['fineTip', 'pen'],
  time: 210,
  bounds: { left: -2, right: 33, bottom: -3, top: 25 },
  solids: [
    { color: GRASS, points: land([[-1, 1.6], [2, 1.3], [BASKET.x - 1.7, 0], [BASKET.x - 1.7, BASKET.y], [BASKET.x + 1.7, BASKET.y], [BASKET.x + 1.7, 0], [28, 1.3], [32, 1.6]], { sky: 34, bottom: -10 }) },
    { color: STONE, superglue: true, points: box(-2, LOW - 0.9, 8, 0.9) },
    { color: STONE, superglue: true, points: ramp(-1.4, LOW, 2.4, 1.3) },
    { color: STONE, superglue: true, points: box(19, LOW - 0.9, 8.4, 0.9) },
    { color: STONE, superglue: true, points: box(9.6, HIGH - 0.9, 8.6, 0.9) },
  ],
  apples: [{ x: 2.6, y: LOW + 0.6, r: 0.6 }, { x: 23.6, y: LOW + 0.6, r: 0.6 }],
  basket: { x: BASKET.x, y: BASKET.y, w: BASKET.w, h: 1.5 },
  clouds: [{ x: 3, y: 14, scale: 1.3 }, { x: 12, y: 11.5, scale: 1 }, { x: 28, y: 15, scale: 1.3 }, { x: 4, y: 20, scale: 1 }].map((c) => ({ ...c, color: CLOUD })),
};
