import { STONE, THORN } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const NAIL = { x: 14, y: 8.4 };
const BALL = { r: 1.1, length: 6.6 };
const BRICK = { w: 1.5, h: 0.75 };
const WALL = { left: 18, rows: 6, deep: 2 };
const ROOF = WALL.rows * BRICK.h + 0.5;
const LEFT = WALL.left - 0.3;
const RIGHT = WALL.left + WALL.deep * BRICK.w + 0.7;

/** A brick wall and a wrecking ball. Tipping the page to and fro in time makes it swing higher and higher. */
export const wreckingCrew = {
  id: 'wrecking-crew',
  name: 'Wrecking Crew',
  hint: ['A swing goes higher when you push it at the right moment. So does a wrecking ball.', 'Hold E while the ball swings to the right and Q while it swings back, until it smashes through the bricks. Stay out of its way!'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: RIGHT + 9, y: 0 },
  ink: { black: 9 },
  par: 4,
  brushes: ['pen'],
  time: 75,
  tilt: true,
  bounds: { left: -2, right: RIGHT + 14, bottom: -2, top: 11 },
  solids: [
    yard([[-1, 0], [RIGHT + 13, 0]], 19),
    { color: STONE, superglue: true, points: box(LEFT, ROOF, RIGHT, 19) },
  ],
  blocks: Array.from({ length: WALL.rows * WALL.deep }, (_, i) => {
    const row = Math.floor(i / WALL.deep);
    return {
      x: WALL.left + ((i % WALL.deep) + 0.5) * BRICK.w + (row % 2 ? 0.12 : -0.12), y: (row + 0.5) * BRICK.h + 0.005 * (row + 1),
      w: BRICK.w - 0.04, h: BRICK.h, density: 45, color: THORN,
    };
  }),
  swings: [{ x: NAIL.x, y: NAIL.y, length: BALL.length, r: BALL.r }],
  clouds: clouds([[4, 7, 1.2], [27, 7, 1.2], [9, 8.6, 1]]),
};
