import { CLOUD, GRASS } from '../art/palette.js';
import { bed, land } from './land.js';

const TOP = 13;
const EDGE = 7;
const FAR = 30;
const FLOOR = -3;

/** Too little helium to fly, but enough to fall slowly while the wind blows the player across. */
export const softLanding = {
  id: 'soft-landing',
  name: 'Soft Landing',
  hint: ['There is not enough helium to lift you. But who said you have to go up?', 'Draw a balloon with a rope under it and fill it. Jump off the edge, hold on to the rope, and let the wind do the rest.'],
  spawn: { x: 1.5, y: TOP + 0.85 },
  exit: { x: FAR + 8, y: 0 },
  ink: { black: 36, helium: 2.6 },
  par: 14,
  brushes: ['fineTip', 'pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 13, bottom: FLOOR - 1, top: 24 },
  winds: [{ x: 6, y: FLOOR, w: 26, h: 27, vx: 8, gust: 0.15, shelter: 0 }],
  solids: [{ color: GRASS, points: land([[-1, TOP], [EDGE, TOP], [EDGE, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 12, 0]], { sky: 33, bottom: -10 }) }],
  stains: [{ x: FAR - 1, y: FLOOR, w: 4, h: 5 }],
  thorns: [bed(EDGE, FAR, FLOOR)],
  clouds: [{ x: 3, y: 19, scale: 1.1 }, { x: 15, y: 17, scale: 1.4 }, { x: 24, y: 11, scale: 1.2 }, { x: 36, y: 9, scale: 1.3 }].map((c) => ({ ...c, color: CLOUD })),
};
