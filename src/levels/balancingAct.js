import { GRASS, STONE } from '../art/palette.js';
import { box, clouds, thornsBetween } from './parts.js';

const NEAR = 8;
const POST = 12.6;
const LEFT = 5.4;
const RIGHT = 7;
const FAR = POST + RIGHT + 4.2;
const TOP = 2.2;
const FLOOR = -8;
const HEIGHT = 2.4; // of the pivot over the top of its post

/**
 * A plank on a post in the middle of the gap. It lies level when its short end rests on the near bank, but
 * whoever walks out on the long end tips it, and from down there the far bank is out of reach. A
 * weight on the short end holds it.
 */
export const balancingAct = {
  id: 'balancing-act',
  name: 'Balancing Act',
  hint: ['Walk out on the plank and it tips. Something heavy could hold down the other end.', 'Draw a shape over the near end of the plank and fill it with the paint bucket. Then walk to the far end and jump.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5, y: TOP },
  ink: { black: 120 },
  par: 40,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -15 },
        { x: FAR + 17, y: -15 },
        { x: FAR + 17, y: 18 },
        { x: FAR + 9, y: 18 },
        { x: FAR + 9, y: TOP },
        { x: FAR, y: TOP },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 18 },
        { x: -8, y: 18 },
      ],
    },
    { color: STONE, points: box(POST - 1.5, FLOOR, POST + 1.5, 0.15 - HEIGHT) },
    // What the long end comes to rest on.
    { color: STONE, superglue: true, points: box(POST + RIGHT - 1.2, -HEIGHT - 0.45, POST + RIGHT - 0.4, 0.15 - HEIGHT) },
  ],
  seesaws: [{ x: POST, y: 0.15 - HEIGHT, height: HEIGHT, left: LEFT, right: RIGHT }],
  thorns: [thornsBetween(NEAR, POST - 1.5, FLOOR), thornsBetween(POST + 1.5, FAR, FLOOR)],
  clouds: clouds([3.5, 6.8, 1.2], [13, 8.2, 1.4], [22, 7, 1], [31, 8.6, 1.2]),
};
