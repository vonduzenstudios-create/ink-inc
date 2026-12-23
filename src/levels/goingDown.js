import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const SHAFT = { left: 13, right: 16.2, floor: -5.1 };
const WAY = { right: 29, top: -2 };
const LOG = { w: 2.6, h: 1.9, count: 3 };
const LID = { w: 3, h: 1.5 }; // so tall that it can't tip over in the shaft;
const COLLAR = 2.4;
const PILE = SHAFT.floor + LOG.h * LOG.count + 0.01 * LOG.count; // the top of the logs, which is above the ground

/**
 * A stone slab on a tall pile of logs closes a shaft. When the logs burn the slab goes down like an elevator, and it
 * keeps the flames off whoever stands on it.
 */
export const goingDown = {
  id: 'going-down',
  name: 'Going Down',
  hint: ['An elevator! It only goes down, and somebody has to light it.', 'Draw a line from the fire to the logs, through the slit. Then stand on the purple slab and ride it down while the logs burn below you.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WAY.right - 3, y: SHAFT.floor },
  ink: { black: 36 },
  par: 14,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: WAY.right + 1, bottom: SHAFT.floor - 1, top: 8 },
  fires: [{ x: 9.4, y: 0, w: 1.6 }],
  solids: [
    yard([[-1, 0], [SHAFT.left, 0], [SHAFT.left, SHAFT.floor], [WAY.right, SHAFT.floor], [WAY.right, WAY.top], [SHAFT.right, WAY.top], [SHAFT.right, 0], [WAY.right, 0]], 16),
    // They keep the slab from tipping over on its way into the shaft. A line fits under the left one.
    { color: STONE, superglue: true, points: box(SHAFT.left - 0.7, 0.8, SHAFT.left, COLLAR) },
    { color: STONE, superglue: true, points: box(SHAFT.right, 0, SHAFT.right + 0.7, COLLAR) },
  ],
  blocks: [
    ...Array.from({ length: LOG.count }, (_, i) => ({
      x: (SHAFT.left + SHAFT.right) / 2, y: SHAFT.floor + LOG.h * (i + 0.5) + 0.01 * (i + 1), w: LOG.w, h: LOG.h, density: 60, color: WOOD, burns: true,
    })),
    { x: (SHAFT.left + SHAFT.right) / 2, y: PILE + LID.h / 2 + 0.01, w: LID.w, h: LID.h, density: 40, color: STONE },
  ],
  clouds: clouds([[4, 5.4, 1.2], [14.5, 6, 1.2], [24, 4.6, 1.3]]),
};
