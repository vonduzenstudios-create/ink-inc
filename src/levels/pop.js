import { GRASS, STONE } from '../art/palette.js';
import { box, land } from './land.js';
import { clouds } from './parts.js';
import { bricks } from './toys.js';

const NAIL = { x: 14, y: 10 };
const BALL = { r: 0.9, length: 7.2 };
const WALL = { x: 18.2, columns: 3, rows: 9, h: 0.62 };

/** A wrecking ball that hangs still. A balloon can lift it, and once it bursts, the ball comes down hard. */
export const pop = {
  id: 'pop',
  name: 'Pop!',
  hint: ['A wrecking ball is no use if it just hangs there. Something has to lift it, and then let go.', 'Tie a rope from the ball to a big circle, on the left. Fill it with helium until it carries the ball up, and don’t stop until it bursts.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 34, y: 0 },
  ink: { black: 60, helium: 60 },
  par: 30,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: 39, bottom: -2, top: 20 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [38, 0]], { sky: 30, bottom: -9 }) },
    { color: STONE, superglue: true, points: box(WALL.x - 0.4, WALL.rows * WALL.h + 0.25, 4.4, 30) },
  ],
  blocks: bricks(WALL.x, 0, WALL.columns, WALL.rows, { h: WALL.h, density: 36 }),
  swings: [{ ...NAIL, length: BALL.length, r: BALL.r, angle: -0.04 }],
  winds: [{ x: 1, y: 3, w: 16, h: 17, vx: -5, gust: 0.1, shelter: 0.5 }],
  clouds: clouds([3, 8, 1.2], [28, 9, 1.4]),
};
