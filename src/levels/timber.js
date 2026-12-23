import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { bed, box, land } from './land.js';

const NEAR = 10;
const FAR = 21;
const FLOOR = -6;
const LOG = { w: 1.1, h: 14 };
const PEG = { x: 21, y: 17.5, size: 1.2 };

/** Coffee keeps every line out of the gap. The tall plank would reach across, if something pulled its top over. */
export const timber = {
  id: 'timber',
  name: 'Timber!',
  hint: ['Coffee washes away anything you draw across. But that tall plank is long enough for a bridge.', 'Draw a rope from the top of the plank over the purple block, and hang something heavy on its end.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 10, y: 0 },
  ink: { black: 120 },
  par: 45,
  brushes: ['fineTip', 'pen'],
  time: 150,
  bounds: { left: -2, right: FAR + 16, bottom: FLOOR - 1, top: 22 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [NEAR - 0.3, 0], [NEAR - 0.3, 0.5], [NEAR, 0.5], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 15, 0]], { sky: 30, bottom: -13 }) },
    { color: STONE, superglue: true, points: box(PEG.x, PEG.y, PEG.size, PEG.size) },
  ],
  blocks: [{ x: NEAR - 0.87, y: LOG.h / 2, w: LOG.w, h: LOG.h, density: 14, color: WOOD }],
  stains: [{ x: NEAR + 1, y: FLOOR, w: FAR - NEAR - 2, h: 18 }],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: [{ x: 3, y: 9, scale: 1.3 }, { x: 15, y: 15.5, scale: 1.2 }, { x: 30, y: 10, scale: 1.3 }].map((c) => ({ ...c, color: CLOUD })),
};
