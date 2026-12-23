import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { bed, box, land, ramp } from './land.js';

const SHELF = { left: 5, right: 11.6, y: 5 };
const SHAFT = { left: 15.4, right: 17.7, y: -12.4 };
const DRAIN = { left: 12.6, right: 15, y: -17 }; // for the water that comes down with the apple
const NEAR = 24;
const WELL = { left: 27.8, right: 32.2, y: -6.4 };
const LOW = -1.2;
const FAR = 36;
const CHUTE = { left: 38, right: 42.4, y: -8.4 };
const END = 50;
const CRATE = 2.8;

/**
 * The basket is deep underground. One apple is washed down the shaft from a shelf in the coffee. The other is
 * beyond a well that needs filling, and goes back through the tunnel. The player comes back that way as well.
 */
export const waterWorks = {
  id: 'water-works',
  name: 'Water Works',
  hint: ['The basket is deep down there, with a shaft on this side and a long tunnel from the other. Follow the tunnel back to where it starts.', 'Wash the high apple off its shelf and into the shaft. Fill the well, cross on the crate, and push the other apple into the hole behind it. Then take the tunnel home.'],
  spawn: { x: 13.4, y: 0.85 },
  exit: { x: 1.8, y: 0 },
  ink: { black: 27, watercolor: 108 },
  par: 45,
  brushes: ['pen'],
  time: 180,
  bounds: { left: -2, right: END + 1, bottom: DRAIN.y - 1, top: 12 },
  solids: [
    {
      color: GRASS,
      points: land([[-1, 0], [SHAFT.left, 0], [SHAFT.left, SHAFT.y + 2.2], [DRAIN.left, SHAFT.y + 2.2], [DRAIN.left, DRAIN.y], [DRAIN.right, DRAIN.y], [DRAIN.right, SHAFT.y], [SHAFT.right, SHAFT.y], [SHAFT.right, SHAFT.y + 2.4], [CHUTE.right, CHUTE.y], [CHUTE.right, 0], [END, 0]], { sky: 19, bottom: -25 }),
    },
    {
      // The hill over the tunnel, with the well in it.
      color: GRASS,
      superglue: true,
      points: [
        [SHAFT.right, 0], [SHAFT.right, SHAFT.y + 5], [CHUTE.left, CHUTE.y + 2.4], [CHUTE.left, 0], [FAR, 0], [FAR, LOW], [WELL.right, LOW],
        [WELL.right, WELL.y + 1.6], [WELL.left, WELL.y + 1.6], [WELL.left, LOW], [NEAR, LOW], [NEAR, 0],
      ].map(([x, y]) => ({ x, y })),
    },
    { color: STONE, superglue: true, points: [[SHELF.left, SHELF.y - 0.7], [SHELF.right, SHELF.y - 1.1], [SHELF.right, SHELF.y - 0.4], [SHELF.left + 0.7, SHELF.y], [SHELF.left + 0.7, SHELF.y + 1.8], [SHELF.left, SHELF.y + 1.8]].map(([x, y]) => ({ x, y })) },
    { color: STONE, superglue: true, points: box(18.6, 1.9, 0.7, 5) },
    { color: STONE, superglue: true, points: ramp(END + 0.4, 0, -2.4, 1.3) },
    { color: STONE, superglue: true, points: box(29.5, WELL.y + 1.6, 1, 0.4) },
  ],
  crates: [{ x: 30, y: WELL.y + 2 + CRATE / 2, size: CRATE, density: 12, color: WOOD }],
  apples: [{ x: SHELF.left + 3, y: SHELF.y + 0.45, r: 0.6 }, { x: 46.4, y: 0.6, r: 0.6 }],
  basket: { x: (SHAFT.left + SHAFT.right) / 2, y: SHAFT.y, w: 1.6, h: 2.3 },
  stains: [{ x: SHELF.left - 0.6, y: SHELF.y - 1.5, w: 7.6, h: 6 }, { x: NEAR + 0.3, y: LOW, w: FAR - NEAR - 0.6, h: 9 }],
  thorns: [bed(NEAR, WELL.left, LOW, 0.8), bed(WELL.right, FAR, LOW, 0.8)],
  clouds: [{ x: 15.5, y: 8.6, scale: 1.2 }, { x: 43, y: 7.5, scale: 1.3 }].map((c) => ({ ...c, color: CLOUD })),
};
