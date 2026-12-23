import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const CHUTE = { left: 13, right: 14.6, top: 6.4, thick: 0.7, floor: 0.9 };
const SLIT = 0.5; // under the left wall, enough for a line but not for the player or the apple
const WAY = 1.2; // under the right wall, for the apple
const LOG = { w: 1.4, h: 1.25, count: 3 };
const DIP = { left: 17, right: 20.6, bottom: -1.3 };

/** An apple sits on top of logs in a chute. When they burn it comes down, and rolls out into the basket. */
export const bakedApple = {
  id: 'baked-apple',
  name: 'Baked Apple',
  hint: ['The basket is empty, and the apple sits up there on its logs. Bring the fire to the logs.', 'Draw a line from the fire through the slit at the bottom of the left purple wall, until it touches the logs.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 5.2, y: 0 },
  ink: { black: 36 },
  par: 15,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: DIP.right + 4, bottom: -3, top: 11 },
  fires: [{ x: 9, y: 0, w: 1.6 }],
  solids: [
    yard([
      [-1, 0], [CHUTE.left - 2.8, 0], [CHUTE.left - 1.2, CHUTE.floor], [CHUTE.left, CHUTE.floor], [DIP.left, 0.1], [DIP.left, DIP.bottom],
      [DIP.right, DIP.bottom], [DIP.right, 0], [DIP.right + 3, 0],
    ], 19),
    { color: STONE, superglue: true, points: box(CHUTE.left - CHUTE.thick, CHUTE.floor + SLIT, CHUTE.left, CHUTE.top) },
    { color: STONE, superglue: true, points: box(CHUTE.right, CHUTE.floor - 0.35 + WAY, CHUTE.right + CHUTE.thick, CHUTE.top) },
  ],
  blocks: Array.from({ length: LOG.count }, (_, i) => ({
    x: (CHUTE.left + CHUTE.right) / 2, y: CHUTE.floor + LOG.h * (i + 0.5) + 0.01 * (i + 1), w: LOG.w, h: LOG.h, density: 90, color: WOOD, burns: true,
  })),
  apples: [{ x: CHUTE.right - 0.48, y: CHUTE.floor + LOG.h * LOG.count + 0.37, r: 0.42 }], // the logs lean a little, so it rests on the right
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.bottom, w: DIP.right - DIP.left - 0.2, h: 1.3 },
  clouds: clouds([[4, 7, 1.2], [9, 8.6, 1], [20, 7.4, 1.2]]),
};
