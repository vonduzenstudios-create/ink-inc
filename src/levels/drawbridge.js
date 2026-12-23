import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';

const PIVOT = 9.3;
const NEAR = 10.2;
const FAR = 20.6;
const FLOOR = -8;
const REACH = 10.9;

/** A plank hangs down into the gap. A balloon tied to its far end lifts it level, and the stone over there stops it. */
export const drawbridge = {
  id: 'drawbridge',
  name: 'Drawbridge',
  hint: ['The bridge is down in the gap, and coffee keeps you from drawing another. Its far end needs a lift.', 'Tie a rope to the low end of the plank, and a big balloon to the rope.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: 0.9 },
  ink: { black: 54, helium: 36 },
  par: 30,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 14 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [NEAR, 0], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0.9], [FAR + 11, 0.9]], { sky: 22, bottom: -15 }) },
    { color: STONE, superglue: true, points: box(FAR - 0.9, 1.25, 1.6, 0.6) },
  ],
  seesaws: [{ x: PIVOT, y: 0, height: 0.9, left: 1.6, right: REACH, angle: -0.66 }],
  stains: [{ x: 12.6, y: FLOOR, w: 3.4, h: 21 }],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: [{ x: 3, y: 7.5, scale: 1.2 }, { x: 19, y: 9.5, scale: 1.2 }, { x: 28, y: 8, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
