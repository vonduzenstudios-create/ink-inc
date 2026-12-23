import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const SEESAW = { x: 13, y: 0, height: 1, left: 3, right: 3.4 };
const SHELF = { left: 7.6, right: 12.6, y: 8, h: 0.5 };
const ROCK = { x: 10.6, r: 1.05 };
const WALL = 19;
const TOP = 6.5;
const SKY = 34;

/** A rock lies on a shelf over one end of a seesaw. Whoever stands on the other end goes up when it comes down. */
export const springboard = {
  id: 'springboard',
  name: 'Springboard',
  hint: ['What goes down on one side of a seesaw goes up on the other.', 'Stand on the right end of the seesaw, and erase the shelf under the rock. Then steer to the right in the air.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 6, y: TOP },
  ink: { black: 12, whiteout: 12 },
  par: 8,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: WALL + 11, bottom: -2, top: 20 },
  solids: [
    yard([[-1, 0], [WALL, 0], [WALL, TOP], [WALL + 10, TOP]], SKY),
    {
      color: STONE,
      superglue: true,
      points: box(SHELF.left, SHELF.y - SHELF.h, SHELF.right, SHELF.y),
    },
  ],
  seesaws: [SEESAW],
  boulders: [{ x: ROCK.x, y: SHELF.y + ROCK.r + 0.01, r: ROCK.r, color: STONE }],
  clouds: clouds([[3, 10, 1.2], [16, 14, 1.4], [25, 12, 1.2]]),
};
