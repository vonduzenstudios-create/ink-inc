import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const NEAR = 8.5;
const FAR = 24.5;
const FLOOR = -5;
const NAIL = { x: 16.5, y: 8.4 };
const LENGTH = 9.6;

/** A playground swing hangs over a wide gap. Tipping the page brings it over to one side, and swings it to the other. */
export const swingShift = {
  id: 'swing-shift',
  name: 'Swing Shift',
  hint: ['Nobody is there to push that swing. You have the whole page to do it.', 'Rock the page with Q and E until the swing comes close, and hop on. Go on rocking it, and hop off at the highest point on the right.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 6, y: 0 },
  ink: { black: 6 },
  par: 3,
  brushes: ['pen'],
  time: 75,
  tilt: true,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 13 },
  solids: [
    yard([[-1, 0], [NEAR, 0], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [FAR + 10, 0]], 21),
    { color: STONE, superglue: true, points: box(NAIL.x - 1.4, NAIL.y - 0.4, NAIL.x + 1.4, NAIL.y + 0.6) },
  ],
  swings: [{ x: NAIL.x, y: NAIL.y, length: LENGTH, seat: 2.4 }],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: clouds([[4, 7, 1.2], [23, 8.6, 1.2], [31, 7, 1.1]]),
};
