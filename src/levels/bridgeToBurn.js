import { STONE, WOOD } from '../art/palette.js';
import { clouds, yard } from './shapes.js';

const GAP = { left: 16, right: 22, floor: -5 };
const TOP = 5;
const LOG = { x: 12.6, w: 1.5, h: 1.75, count: 3 };
const HIGH = LOG.h * LOG.count + 0.03; // where the beam lies on the logs
const BEAM = { left: 11.7, right: 24, h: 0.5 };
const CURB = 10.9; // keeps the foot of the beam from sliding away

/** A stone beam lies on logs and on a cliff. When the logs burn, its near end comes down and it is a ramp. */
export const bridgeToBurn = {
  id: 'bridge-to-burn',
  name: 'A Bridge to Burn',
  hint: ['The way up is already there. One end of it is just too high.', 'Draw a line from the fire to the logs. When they have burned, the end of the purple beam comes down, and you can run up it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: GAP.right + 7, y: TOP },
  ink: { black: 30 },
  par: 13,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: GAP.right + 12, bottom: GAP.floor - 1, top: 12 },
  fires: [{ x: 7.8, y: 0, w: 1.6 }],
  solids: [
    yard([
      [-1, 0], [CURB - 1.4, 0], [CURB - 0.4, 0.5], [CURB, 0.5], [CURB, 0], [GAP.left, 0], [GAP.left, GAP.floor], [GAP.right, GAP.floor], [GAP.right, TOP],
      [GAP.right + 11, TOP],
    ], 20),
  ],
  blocks: [
    ...Array.from({ length: LOG.count }, (_, i) => ({
      x: LOG.x, y: LOG.h * (i + 0.5) + 0.01 * (i + 1), w: LOG.w, h: LOG.h, density: 90, color: WOOD, burns: true,
    })),
    { x: (BEAM.left + BEAM.right) / 2, y: HIGH + BEAM.h / 2 + 0.01, w: BEAM.right - BEAM.left, h: BEAM.h, density: 60, color: STONE },
  ],
  thorns: [{ points: [{ x: GAP.left + 0.1, y: GAP.floor }, { x: GAP.right - 0.1, y: GAP.floor }], height: 1 }],
  clouds: clouds([[5, 7, 1.3], [18, 9, 1.3], [30, 9.4, 1.1]]),
};
