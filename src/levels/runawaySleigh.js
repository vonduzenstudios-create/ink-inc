import { APPLE } from '../art/palette.js';
import { clouds, glued, smooth, thornsOn, yard } from './shapes.js';
import { bricks } from './toys.js';

const HIGH = 17;
const STOP = { x: 9.4, w: 0.5 };
const CANYON = { left: 41, right: 47.6, floor: -4 };
const LIP = 6.2;
const LAND = 3.2;
const LOW = -2;
const RIGHT = 104;

const HILL = [[-1, HIGH], [STOP.x, HIGH - 0.6], ...smooth([[STOP.x, HIGH - 0.6], [13, HIGH - 1.6], [18, 12.6], [24, 8.6], [29, 6], [34, 4.6], [38, 5], [CANYON.left, LIP]])];
const FAR = [[CANYON.right, LAND], ...smooth([[CANYON.right, LAND], [55, -1], [61, LOW]]), [RIGHT, LOW]];
const WALLS = [64, 70];

/** A sleigh on top of a long hill. It breaks through walls and flies over a canyon, with the player in it. */
export const runawaySleigh = {
  id: 'runaway-sleigh',
  name: 'Runaway Sleigh',
  hint: ['One sleigh, one very long hill, a canyon, and a purple block that holds it all back. What could go wrong?', 'Get into the sleigh and erase the purple block in front of it. Then hold on, and don’t jump.'],
  spawn: { x: 1, y: HIGH + 0.85 },
  exit: { x: 98, y: LOW },
  ink: { black: 45, whiteout: 9 },
  par: 6,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: RIGHT + 1, bottom: CANYON.floor - 1, top: HIGH + 8 },
  holiday: { snow: 0.6, night: 0.5, moon: { x: 36, y: 17.6, r: 1.6 } },
  trees: [[4, 16.8, 5], [17, 13, 4.6], [27, 6.4, 5.4], [38.6, 4.8, 4.4], [54, -0.6, 5], [67, LOW, 5.6], [80, LOW, 6.4], [90, LOW, 5]].map(([x, y, h]) => ({ x, y, h })),
  solids: [
    { ...yard([
      ...HILL, [CANYON.left, CANYON.floor], [CANYON.right, CANYON.floor], ...FAR,
    ], HIGH + 14), permanent: true },
    glued(STOP.x, HIGH - 0.7, STOP.x + STOP.w, HIGH + 1),
  ],
  blocks: [
    { x: 6.6, y: HIGH + 0.52, w: 4.6, h: 1.7, density: 24, sleigh: true, color: APPLE, angle: -0.058 },
    ...WALLS.flatMap((x) => bricks(x, LOW, 1, 7, { w: 0.8, h: 0.55, density: 8, colors: [0xffffff, 0xd9eaf7] })),
  ],
  thorns: [thornsOn(CANYON.left, CANYON.right, CANYON.floor, 1.2)],
  clouds: clouds([[14, 21, 1.3], [30, 14, 1.4], [48, 13, 1.2], [62, 9.6, 1.3], [82, 8.4, 1.4]]),
};
