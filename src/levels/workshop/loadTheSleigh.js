import { APPLE, STONE } from '../../art/palette.js';
import { glued, thornsOn, yard } from '../shapes.js';
import { gift, indoors, lightsAcross } from './look.js';

const LOFT = { left: 21, right: 25, y: 7 };
const LINE = { y: 5, low: 3.7, from: 31, gap: [46.5, 50.5], to: 61.5 };
const NAILS = { left: 41, right: 54 };
const SACK = 64.6;
const BACK = { from: 70.7, to: 82.9, low: 2.15, y: 4 };
const belt = (from, to, y, speed) => ({ x: (from + to) / 2, y, w: to - from, speed });
const rise = Math.atan2(LOFT.y, 16);

/** The last page of the workshop. Three presents for one sack, each stuck somewhere else along the line, and a train to catch. */
export const loadTheSleigh = {
  id: 'load-the-sleigh',
  name: 'Load the Sleigh',
  hint: ['Three presents for one sack. One is up in the loft, one is stuck in the purple stone over the long belt, and one waits at the far end.', 'The long belt has a hole, which a glued line can close. A slide leads from the loft to the belt. The red key winds up the train that crosses the thorns.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 92, y: BACK.y },
  ink: { black: 180, glue: 60, whiteout: 18 },
  par: 86,
  brushes: ['pen', 'marker', 'fineTip'],
  time: 200,
  bounds: { left: -2, right: 96, bottom: -2, top: 16 },
  solids: [
    yard([[-1, 0], [67.7, 0], [67.7, 1.5], [70.5, BACK.low], [70.5, BACK.low - 0.8], [83, BACK.y - 0.8], [83, BACK.y], [95, BACK.y]], 26),
    glued(LOFT.left, LOFT.y - 0.7, LOFT.right, LOFT.y),
    { color: STONE, superglue: true, points: [[36, 9], [39.4, 9], [39.4, 11.2], [36, 11.2]].map(([x, y]) => ({ x, y })) },
  ],
  keys: [{ x: 23, y: LOFT.y + 1, lock: 'red' }],
  trains: [{ x: 35, y: 0, wagons: 1, speed: 5, lock: 'red', to: 57.5 }],
  rails: [{ x: 27, y: 0, w: 32.5 }],
  belts: [
    { x: 12.5, y: LOFT.y / 2 + 0.1, w: Math.hypot(16.4, LOFT.y), speed: 2.4, angle: rise },
    belt(LINE.from, LINE.gap[0], LINE.y, 2.4), belt(LINE.gap[1], LINE.to, LINE.low, 2.4),
    { ...belt(BACK.from, BACK.to, (BACK.low + BACK.y) / 2 + 0.05, -2.2), angle: Math.atan2(BACK.y - BACK.low, BACK.to - BACK.from) },
  ],
  apples: [gift(24, LOFT.y, 0), gift(37.7, 11.2, 1), gift(87, BACK.y, 2)],
  basket: { x: SACK, y: 0, w: 5, h: 1.3, sack: true },
  blocks: [{ x: 90, y: BACK.y + 0.4, w: 0.8, h: 0.8, density: 6, gift: true, color: APPLE }],
  thorns: [thornsOn(NAILS.left, NAILS.right, 0, 0.6)],
  stains: [{ x: NAILS.left, y: -0.4, w: NAILS.right - NAILS.left, h: 2.8 }],
  bookmarks: [{ x: 60, y: 0 }],
  ...indoors(lightsAcross(0, 94, 13)),
};
