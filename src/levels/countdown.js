import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const SEESAW = { x: 14, y: 0, height: 1, left: 3, right: 3.4 };
const SHELF = { left: 8.6, right: 14.6, y: 8, h: 0.5 };
const ROCK = { x: 11.6, r: 1.05 };
const HOLE = 1.35; // half of its width
const WALL = 20;
const TOP = 6.5;

/** The rock over the seesaw lies on a plank. Someone has to light it, and still be on the other end when the rock comes down. */
export const countdown = {
  id: 'countdown',
  name: 'Countdown',
  hint: ['When that plank is gone, the rock lands on the seesaw. Where would you like to be by then?', 'Stand on the right end of the seesaw. From there, draw a rope from the fire to the plank under the rock with the fine tip. When you fly, steer to the right.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 6, y: TOP },
  ink: { black: 18, glue: 12 },
  par: 9,
  brushes: ['fineTip', 'pen'],
  time: 75,
  bounds: { left: -2, right: WALL + 11, bottom: -2, top: 20 },
  fires: [{ x: 6, y: 0, w: 1.6 }],
  solids: [
    yard([[-1, 0], [WALL, 0], [WALL, TOP], [WALL + 10, TOP]], 34),
    { color: STONE, superglue: true, points: box(SHELF.left, SHELF.y - SHELF.h, ROCK.x - HOLE, SHELF.y) },
    { color: STONE, superglue: true, points: box(ROCK.x + HOLE, SHELF.y - SHELF.h, SHELF.right, SHELF.y) },
  ],
  blocks: [{ x: ROCK.x, y: SHELF.y + 0.21, w: 2 * HOLE + 1, h: 0.4, density: 50, color: WOOD, burns: true }],
  seesaws: [SEESAW],
  boulders: [{ x: ROCK.x, y: SHELF.y + 0.42 + ROCK.r, r: ROCK.r, color: STONE }],
  clouds: clouds([[3, 10, 1.2], [17, 14, 1.4], [26, 12, 1.2]]),
};
