import { GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';
import { clouds } from './parts.js';
import { bricks } from './toys.js';

const HIGH = 5;
const NEAR = 7.9; // as close as the ball gets past
const FAR = 17;
const FLOOR = -5;
const NAIL = { x: 14.4, y: 12.4 };
const BALL = { r: 0.8, length: 9 };
const REST = -0.995; // the angle at which the ball lies on the ice
const ICE = { x: 6.85, w: 0.9, h: 1.7 };
const WALL = { x: 18.2, columns: 3, rows: 8, h: 0.62 };

/** A wrecking ball rests on a block of ice at the edge of a cliff. One push, and it goes right through the brick wall on the other side. */
export const demolitionDay = {
  id: 'demolition-day',
  name: 'Demolition Day',
  hint: ['That wall has to go. How lucky that someone parked a wrecking ball on a block of ice.', 'Push the ice out from under the ball and watch. When it has calmed down, draw a marker bridge across.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: FAR + 17, y: 0 },
  ink: { black: 90 },
  par: 26,
  brushes: ['pen', 'marker'],
  time: 75,
  bounds: { left: -2, right: FAR + 22, bottom: FLOOR - 1, top: 15 },
  solids: [
    { color: GRASS, points: land([[-1, HIGH], [NEAR, HIGH], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 21, 0]], { sky: 24, bottom: -12 }) },
    { color: STONE, superglue: true, points: box(WALL.x - 0.6, WALL.rows * WALL.h + 0.25, 4.8, 20) },
  ],
  blocks: [...bricks(WALL.x, 0, WALL.columns, WALL.rows, { h: WALL.h, density: 13 }), { ...ICE, y: HIGH + ICE.h / 2, density: 12, color: 0xbfe6fb, ice: true }],
  swings: [{ ...NAIL, length: BALL.length, r: BALL.r, angle: REST }],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: clouds([4, 10.5, 1.2], [11, 13.4, 1], [32, 8.5, 1.3]),
};
