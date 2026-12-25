import { WOOD } from '../art/palette.js';
import { bed } from './land.js';
import { clouds } from './parts.js';
import { cracker, heap } from './toys.js';
import { hillside, snowfield } from './winter.js';

const CLIFF = { x: 16, y: 13 }; // the edge above the campfire
const LOGS = { x: 13.4, w: 1.8, h: 4 };
const FOOT = 5; // the ground below it
const SHED = { left: 23, right: 30, y: 4.4, high: 3.2 };
const VALLEY = { left: 46, right: 57, floor: -4 };
const FAR = 1.2; // the other side is a bit higher, so that the snow stays in the valley
const SNOWY = [0xffffff, 0xeaf3fb, 0xd9eaf7];

/** Loud noises set off avalanches. A firecracker stands by the big log that holds back a whole winter of snow. */
export const avalanche = {
  id: 'avalanche',
  name: 'Avalanche',
  hint: ['In the mountains you have to be very quiet. But then you will never get across that valley.', 'Draw a rope as a fuse, from the firecracker on the cliff down into the campfire. Then stay in the shed until the snow has come to rest.'],
  spawn: { x: 27.5, y: SHED.y + 0.85 },
  exit: { x: VALLEY.right + 11, y: FAR },
  ink: { black: 36 },
  par: 12,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: VALLEY.right + 16, bottom: VALLEY.floor - 1, top: CLIFF.y + 9 },
  fires: [{ x: 17.3, y: FOOT, w: 1.8 }],
  solids: [
    snowfield([
      [-1, CLIFF.y + 3], [LOGS.x - LOGS.w / 2, CLIFF.y], [CLIFF.x, CLIFF.y], [CLIFF.x, FOOT], [21, FOOT], [SHED.left, SHED.y], [SHED.right, SHED.y],
      ...hillside(SHED.right, SHED.y, VALLEY.left, 0, 9), [VALLEY.left, VALLEY.floor], [VALLEY.right, VALLEY.floor], [VALLEY.right, FAR], [VALLEY.right + 15, FAR],
    ], { sky: CLIFF.y + 19, bottom: -14 }),
    { color: WOOD, superglue: true, points: [{ x: SHED.left - 0.5, y: SHED.y - 0.2 }, { x: SHED.left, y: SHED.y - 0.2 }, { x: SHED.left, y: SHED.y + SHED.high }, { x: SHED.right, y: SHED.y + SHED.high - 0.8 }, { x: SHED.right, y: SHED.y + SHED.high - 0.3 }, { x: SHED.left - 0.5, y: SHED.y + SHED.high + 0.6 }] },
  ],
  blocks: [
    { x: LOGS.x, y: CLIFF.y + LOGS.h / 2, w: LOGS.w, h: LOGS.h, density: 220, color: WOOD, burns: true },
    cracker(CLIFF.x - 0.6, CLIFF.y, { h: 1, bang: 2.2, density: 150 }),
  ],
  balls: heap(-0.9, CLIFF.y + 3.1, 12, 5, 0.5, SNOWY),
  thorns: [bed(VALLEY.left, VALLEY.right, VALLEY.floor)],
  clouds: clouds([7, 21, 1.1], [30, 15, 1.4], [44, 9.5, 1.2], [62, 10.5, 1.3]),
  holiday: { snow: 0.6, snowmen: [{ x: VALLEY.right + 14, y: FAR, h: 2.4, way: -1 }] },
};
