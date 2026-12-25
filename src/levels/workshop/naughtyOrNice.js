import { thornsOn, glued, yard } from '../shapes.js';
import { indoors, lightsAcross } from './look.js';

const LOFT = { edge: 9, y: 5.5 };
const TUNNEL = { from: 23, to: 39, h: 1.9 };
const STAIRS = { from: 48, to: 62, y: 5.6 };
const COAL = 0x3b3b45;
const rise = Math.atan2(STAIRS.y, STAIRS.to - STAIRS.from);

/**
 * A belt in a low tunnel that is too fast to run against, until its scale is weighed down. Behind that a second one like it, and the
 * key for the door, which is back where it all began.
 */
export const naughtyOrNice = {
  id: 'naughty-or-nice',
  name: 'Naughty or Nice',
  hint: ['The key to the green gate is somewhere on the right, but that belt is much too fast to run against. Weight on a scale stops the belt of its color.', 'Push the lump of coal off the loft and onto the blue scale. For the red scale, draw a box and fill it with ink. Then bring the key back.'],
  spawn: { x: 21.6, y: 0.85 },
  exit: { x: 0.8, y: LOFT.y },
  ink: { black: 180 },
  par: 60,
  brushes: ['pen', 'marker'],
  time: 150,
  bounds: { left: -2, right: 71, bottom: -3, top: 14 },
  solids: [
    yard([
      [-1, LOFT.y], [LOFT.edge, LOFT.y], [LOFT.edge + 6.5, 0], [TUNNEL.from, 0], [TUNNEL.from, -0.75], [TUNNEL.to, -0.75], [TUNNEL.to, 0],
      [STAIRS.to + 0.2, 0], [STAIRS.to + 0.2, STAIRS.y], [70, STAIRS.y],
    ], 24),
    glued(TUNNEL.from - 0.4, TUNNEL.h, TUNNEL.to + 0.4, 24),
    glued(1.7, LOFT.y + 3, 3.3, 24),
  ],
  gates: [{ x: 2.5, y: LOFT.y, h: 3, lock: 'green' }],
  keys: [{ x: 68, y: STAIRS.y + 1, lock: 'green' }],
  scales: [
    { x: 18.4, y: 0, w: 3.4, needs: 110, lock: 'blue', wire: [[20.5, -0.65], [TUNNEL.from - 0.3, -0.65]] },
    { x: 44, y: 0, w: 3, needs: 90, lock: 'red', wire: [[46, -0.65], [STAIRS.from + 1, -0.65]] },
  ],
  belts: [
    { x: (TUNNEL.from + TUNNEL.to) / 2, y: 0, w: TUNNEL.to - TUNNEL.from - 0.1, speed: -10, lock: 'blue', stops: true },
    { x: (STAIRS.from + STAIRS.to) / 2, y: STAIRS.y / 2, w: Math.hypot(STAIRS.to - STAIRS.from, STAIRS.y), speed: -10, angle: rise, lock: 'red', stops: true },
  ],
  blocks: [{ x: 6, y: LOFT.y + 0.85, w: 1.7, h: 1.7, density: 45, color: COAL }],
  bookmarks: [{ x: 41, y: 0 }],
  ...indoors(lightsAcross(0, 22, 10.6), lightsAcross(40, 69, 11)),
};
