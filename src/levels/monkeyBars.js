import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';

const NEAR = 8;
const FAR = 25;
const FLOOR = -5;
const ROOF = 3.4;

/**
 * Only the fine tip, and a gap with a roof over it. A line can be tied to both sides, however far apart
 * they are, and crossed hand over hand or on top.
 */
export const monkeyBars = {
  id: 'monkey-bars',
  name: 'Monkey Bars',
  hint: ['Only the fine tip today. It is floppy, but it can be as long as you like.', 'Draw one line from the edge on this side to the edge over there. Hang from it and move along.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 45 },
  par: 20,
  brushes: ['fineTip'],
  time: 60,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 9 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [NEAR, 0], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 10, 0]], { sky: 18, bottom: -12 }) },
    { color: STONE, superglue: true, points: box(NEAR + 1, ROOF, FAR - NEAR - 2, 1.6) },
  ],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: [{ x: 3, y: 6, scale: 1.1 }, { x: 16, y: 7, scale: 1.2 }, { x: 30, y: 6.4, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
